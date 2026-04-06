import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ObjectId } from 'mongodb';
import { SoloStage } from './solo-stage.entity';
import { SoloStageProgress } from './solo-stage-progress.entity';
import { CreateSoloStageDto } from './dto/create-solo-stage.dto';
import { CodeRunnerService } from '../code-runner/code-runner.service';
import { SoloStageAiService } from './solo-stage-ai.service';

export type SoloStageStatus = 'LOCKED' | 'UNLOCKED' | 'COMPLETED';

@Injectable()
export class SoloStageService {
  constructor(
    @InjectRepository(SoloStage)
    private stageRepo: Repository<SoloStage>,
    @InjectRepository(SoloStageProgress)
    private progressRepo: Repository<SoloStageProgress>,
    private codeRunner: CodeRunnerService,
    private soloAi: SoloStageAiService,
  ) {}

  async createStage(dto: CreateSoloStageDto) {
    const existing = await this.stageRepo.findOne({
      where: { orderIndex: dto.orderIndex, language: dto.language } as any,
    });
    if (existing) {
      throw new BadRequestException(
        `A ${dto.language} stage with orderIndex ${dto.orderIndex} already exists`,
      );
    }
    const stage = new SoloStage();
    stage.title = dto.title;
    stage.description = dto.description;
    stage.difficulty = dto.difficulty;
    stage.language = dto.language;
    stage.timeLimit = Number(dto.timeLimit) || 30;
    stage.orderIndex = dto.orderIndex;
    stage.problemStatement = dto.problemStatement;
    stage.testCases = Array.isArray(dto.testCases) ? dto.testCases : [];
    stage.starterCode = dto.starterCode;
    stage.createdAt = new Date();
    return this.stageRepo.save(stage);
  }

  async listStagesForUser(userId: string, language?: string) {
    const where: any = {};
    if (language && language !== 'ALL') where.language = language;
    const stages = await this.stageRepo.find({ where, order: { orderIndex: 'ASC' as any } });

    const progress = await this.progressRepo.find({ where: { userId } });
    const progressByStageId = new Map(progress.map((p) => [p.stageId, p]));

    // Progression is per-language track: Java stages unlock from Java stages only, etc.
    const stagesByLanguage = new Map<string, SoloStage[]>();
    for (const stage of stages) {
      const lang = String(stage.language || '').toLowerCase();
      const arr = stagesByLanguage.get(lang) || [];
      arr.push(stage);
      stagesByLanguage.set(lang, arr);
    }

    const results = stages.map((stage) => {
      const p = progressByStageId.get(String(stage._id));
      const completed = !!p?.completed;
      const lang = String(stage.language || '').toLowerCase();
      const track = (stagesByLanguage.get(lang) || []).sort((a, b) => a.orderIndex - b.orderIndex);
      const idx = track.findIndex((s) => String(s._id) === String(stage._id));
      const prevStage = idx > 0 ? track[idx - 1] : null;
      const prevProg = prevStage ? progressByStageId.get(String(prevStage._id)) : null;

      let status: SoloStageStatus = 'LOCKED';
      if (completed) status = 'COMPLETED';
      else if (!prevStage) status = 'UNLOCKED';
      else if (prevProg?.completed) status = 'UNLOCKED';

      return {
        ...stage,
        _id: String(stage._id),
        status,
        progress: p
          ? {
              completed: p.completed,
              bestScore: p.bestScore,
              bestStars: p.bestStars,
              attempts: p.attempts,
              completedAt: p.completedAt,
              lastAttemptAt: p.lastAttemptAt,
            }
          : {
              completed: false,
              bestScore: 0,
              bestStars: 0,
              attempts: 0,
              completedAt: null,
              lastAttemptAt: null,
            },
      };
    });

    return results;
  }

  async getStage(stageId: string) {
    if (!ObjectId.isValid(stageId)) throw new NotFoundException('Invalid stage id');
    const stage = await this.stageRepo.findOne({ where: { _id: new ObjectId(stageId) } as any });
    if (!stage) throw new NotFoundException('Stage not found');
    return stage;
  }

  private async ensureUnlocked(userId: string, stageId: string) {
    const stage = await this.getStage(stageId);
    const stages = await this.stageRepo.find({
      where: { language: stage.language } as any,
      order: { orderIndex: 'ASC' as any },
    });
    const idx = stages.findIndex((s) => String(s._id) === String(stage._id));
    if (idx < 0) throw new NotFoundException('Stage not found');
    if (idx === 0) return stage;
    const prev = stages[idx - 1];
    const prevProg = await this.progressRepo.findOne({ where: { userId, stageId: String(prev._id) } as any });
    if (!prevProg?.completed) throw new ForbiddenException('Stage is locked. Complete the previous stage first.');
    return stage;
  }

  private starsFromAccuracy(acc: number) {
    if (acc >= 95) return 3;
    if (acc >= 85) return 2;
    if (acc >= 70) return 1;
    return 0;
  }

  async runStage(userId: string, stageId: string, solution: string, stdin?: string) {
    await this.ensureUnlocked(userId, stageId);
    const stage = await this.getStage(stageId);
    return this.codeRunner.run(stage.language || 'javascript', solution, stdin);
  }

  async submitStage(userId: string, stageId: string, solution: string) {
    const stage = await this.ensureUnlocked(userId, stageId);

    const evaluation = await this.soloAi.evaluateAndCoach({
      title: stage.title,
      problemStatement: stage.problemStatement,
      testCases: stage.testCases || [],
      language: stage.language || 'javascript',
      solution,
    });

    const stars = this.starsFromAccuracy(evaluation.accuracy);
    const completedNow = evaluation.isCorrect || evaluation.accuracy >= 80;

    let progress = await this.progressRepo.findOne({ where: { userId, stageId } as any });
    if (!progress) {
      progress = new SoloStageProgress();
      progress.userId = userId;
      progress.stageId = stageId;
      progress.bestScore = 0;
      progress.bestStars = 0;
      progress.completed = false;
      progress.attempts = 0;
    }

    progress.attempts = (progress.attempts || 0) + 1;
    progress.lastAttemptAt = new Date();
    progress.bestScore = Math.max(progress.bestScore || 0, evaluation.accuracy || 0);
    progress.bestStars = Math.max(progress.bestStars || 0, stars);

    if (completedNow && !progress.completed) {
      progress.completed = true;
      progress.completedAt = new Date();
    }

    await this.progressRepo.save(progress);

    return {
      ...evaluation,
      stars,
      completed: progress.completed,
      bestScore: progress.bestScore,
      bestStars: progress.bestStars,
      attempts: progress.attempts,
      completedAt: progress.completedAt ?? null,
    };
  }
}

