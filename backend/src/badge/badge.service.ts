import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { readdir } from 'fs/promises';
import * as path from 'path';
import { MongoRepository } from 'typeorm';
import { Badge, BadgeRuleType } from './badge.entity';
import { UserBadge } from './user-badge.entity';
import { User } from '../user/User.entity';
import { Competition, CompetitionStatus } from '../competition/competition.entity';
import { QuizResult } from '../quiz/quiz-result.entity';
import { ProjectReview } from '../project-review/project-review.entity';
import { SoloStageProgress } from '../solo-stage/solo-stage-progress.entity';
import { CreateSmartBadgeDto } from './dto/create-smart-badge.dto';

export const BADGE_KEYS = {
  TWO_FACTOR_ENABLED: 'two_factor_enabled',
  FIRST_QUIZ_COMPLETED: 'first_quiz_completed',
  FIRST_COMPETITION_WIN: 'first_competition_win',
} as const;

@Injectable()
export class BadgeService {
  private readonly logger = new Logger(BadgeService.name);
  private readonly protectedBadgeKeys = new Set<string>(Object.values(BADGE_KEYS));

  constructor(
    @InjectRepository(Badge)
    private readonly badgeRepository: MongoRepository<Badge>,
    @InjectRepository(UserBadge)
    private readonly userBadgeRepository: MongoRepository<UserBadge>,
    @InjectRepository(User)
    private readonly userRepository: MongoRepository<User>,
    @InjectRepository(Competition)
    private readonly competitionRepository: MongoRepository<Competition>,
    @InjectRepository(QuizResult)
    private readonly quizResultRepository: MongoRepository<QuizResult>,
    @InjectRepository(ProjectReview)
    private readonly projectReviewRepository: MongoRepository<ProjectReview>,
    @InjectRepository(SoloStageProgress)
    private readonly soloStageProgressRepository: MongoRepository<SoloStageProgress>,
  ) {}

  private normalizeKey(input: string): string {
    return input
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 80);
  }

  private assertBadgeKeyCanBeModified(key: string): void {
    if (this.protectedBadgeKeys.has(key)) {
      throw new BadRequestException('This built-in badge cannot be edited or deleted.');
    }
  }

  private validateRule(ruleType: BadgeRuleType, ruleThreshold: number): void {
    if (!Number.isInteger(ruleThreshold) || ruleThreshold <= 0) {
      throw new BadRequestException('Rule threshold must be a positive integer.');
    }
    if (ruleType === BadgeRuleType.QUIZ_SCORE && ruleThreshold > 100) {
      throw new BadRequestException('Quiz score threshold must be between 1 and 100.');
    }
  }

  async ensureBadgeDefinition(def: {
    key: string;
    name: string;
    description?: string | null;
    imagePath?: string | null;
    ruleType?: BadgeRuleType | null;
    ruleThreshold?: number | null;
  }): Promise<Badge> {
    const existing = await this.badgeRepository.findOne({ where: { key: def.key } });
    if (existing) {
      // Keep the stored definition fresh (safe for future edits)
      const next: Partial<Badge> = {
        name: def.name,
        description: def.description ?? null,
        imagePath: def.imagePath ?? null,
        ruleType: def.ruleType ?? null,
        ruleThreshold: def.ruleThreshold ?? null,
      };
      Object.assign(existing, next);
      return this.badgeRepository.save(existing);
    }

    const created = this.badgeRepository.create({
      key: def.key,
      name: def.name,
      description: def.description ?? null,
      imagePath: def.imagePath ?? null,
      ruleType: def.ruleType ?? null,
      ruleThreshold: def.ruleThreshold ?? null,
      createdAt: new Date(),
    });
    return this.badgeRepository.save(created);
  }

  async createSmartBadgeDefinition(dto: CreateSmartBadgeDto): Promise<Badge> {
    const normalizedName = dto.name.trim();
    const normalizedKey = this.normalizeKey(dto.key?.trim() || normalizedName);
    if (!normalizedKey) {
      throw new BadRequestException('Badge key cannot be empty.');
    }

    this.validateRule(dto.ruleType, Number(dto.ruleThreshold));

    const existing = await this.badgeRepository.findOne({ where: { key: normalizedKey } });
    if (existing) {
      throw new BadRequestException(`Badge key "${normalizedKey}" already exists.`);
    }

    return this.ensureBadgeDefinition({
      key: normalizedKey,
      name: normalizedName,
      description: dto.description?.trim() || null,
      imagePath: dto.imagePath?.trim() || null,
      ruleType: dto.ruleType,
      ruleThreshold: Number(dto.ruleThreshold),
    });
  }

  async updateSmartBadgeDefinition(
    key: string,
    dto: Partial<CreateSmartBadgeDto>,
  ): Promise<Badge> {
    const normalizedKey = this.normalizeKey(key);
    if (!normalizedKey) {
      throw new BadRequestException('Badge key cannot be empty.');
    }

    this.assertBadgeKeyCanBeModified(normalizedKey);

    const existing = await this.badgeRepository.findOne({ where: { key: normalizedKey } });
    if (!existing) {
      throw new BadRequestException(`Badge "${normalizedKey}" does not exist.`);
    }

    const nextName = typeof dto.name === 'string' ? dto.name.trim() : existing.name;
    if (!nextName) {
      throw new BadRequestException('Badge name cannot be empty.');
    }

    const nextDescription =
      typeof dto.description === 'string'
        ? dto.description.trim() || null
        : (existing.description ?? null);

    const nextImagePath =
      typeof dto.imagePath === 'string'
        ? dto.imagePath.trim() || null
        : (existing.imagePath ?? null);

    const nextRuleType =
      typeof dto.ruleType !== 'undefined'
        ? dto.ruleType
        : (existing.ruleType ?? null);

    const nextRuleThreshold =
      typeof dto.ruleThreshold !== 'undefined'
        ? Number(dto.ruleThreshold)
        : (existing.ruleThreshold ?? null);

    if (nextRuleType) {
      this.validateRule(nextRuleType, Number(nextRuleThreshold));
    }

    existing.name = nextName;
    existing.description = nextDescription;
    existing.imagePath = nextImagePath;
    existing.ruleType = nextRuleType ?? null;
    existing.ruleThreshold = nextRuleType ? Number(nextRuleThreshold) : null;

    return this.badgeRepository.save(existing);
  }

  async deleteSmartBadgeDefinition(key: string): Promise<{ deleted: boolean; key: string }> {
    const normalizedKey = this.normalizeKey(key);
    if (!normalizedKey) {
      throw new BadRequestException('Badge key cannot be empty.');
    }

    this.assertBadgeKeyCanBeModified(normalizedKey);

    const existing = await this.badgeRepository.findOne({ where: { key: normalizedKey } });
    if (!existing) {
      throw new BadRequestException(`Badge "${normalizedKey}" does not exist.`);
    }

    await this.badgeRepository.delete({ key: normalizedKey } as any);
    await this.userBadgeRepository.delete({ badgeKey: normalizedKey } as any);

    return {
      deleted: true,
      key: normalizedKey,
    };
  }

  async listBadgeImageOptions(): Promise<string[]> {
    const folder = path.join(process.cwd(), 'public', 'Badges');
    try {
      const files = await readdir(folder, { withFileTypes: true });
      return files
        .filter((f) => f.isFile())
        .map((f) => f.name)
        .filter((name) => /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(name))
        .sort((a, b) => a.localeCompare(b))
        .map((name) => `/public/Badges/${name}`);
    } catch {
      return [];
    }
  }

  private async getUserCompetitionWins(userId: string): Promise<number> {
    return this.competitionRepository.count({
      where: {
        winnerId: userId,
        status: CompetitionStatus.FINISHED,
      } as any,
    } as any);
  }

  private async getUserHackathonSubmissions(userId: string): Promise<number> {
    return this.projectReviewRepository.count({
      where: {
        createdById: userId,
        hackathonId: { $ne: null } as any,
      } as any,
    } as any);
  }

  private async getUserPathLevelsFinished(userId: string): Promise<number> {
    const user = await this.userRepository.findOne({
      where: { _id: new (require('mongodb').ObjectId)(userId) } as any,
    });
    return user?.level || 1;
  }

  private async getUserSoloStagesFinished(userId: string): Promise<number> {
    return this.soloStageProgressRepository.count({
      where: {
        userId,
        completed: true,
      } as any,
    } as any);
  }

  private async shouldAwardRuleBadge(
    badge: Badge,
    userId: string,
    context?: { quizScorePercent?: number },
  ): Promise<boolean> {
    if (!badge.ruleType || !badge.ruleThreshold) return false;

    if (badge.ruleType === BadgeRuleType.COMPETITION_WINS) {
      const wins = await this.getUserCompetitionWins(userId);
      return wins >= badge.ruleThreshold;
    }

    if (badge.ruleType === BadgeRuleType.QUIZ_SCORE) {
      const scoreFromContext = Number(context?.quizScorePercent);
      if (Number.isFinite(scoreFromContext)) {
        return scoreFromContext >= badge.ruleThreshold;
      }

      const results = await this.quizResultRepository.find({ where: { userId } as any });
      return results.some((r) => {
        const total = Number(r.totalQuestions) || 0;
        const score = Number(r.score) || 0;
        if (total <= 0) return false;
        const percent = Math.round((score / total) * 100);
        return percent >= badge.ruleThreshold!;
      });
    }

    if (badge.ruleType === BadgeRuleType.HACKATHON_SUBMISSIONS) {
      const submissions = await this.getUserHackathonSubmissions(userId);
      return submissions >= badge.ruleThreshold;
    }

    if (badge.ruleType === BadgeRuleType.PATH_LEVELS_FINISHED) {
      const levels = await this.getUserPathLevelsFinished(userId);
      return levels >= badge.ruleThreshold;
    }

    if (badge.ruleType === BadgeRuleType.SOLO_STAGES_FINISHED) {
      const stages = await this.getUserSoloStagesFinished(userId);
      return stages >= badge.ruleThreshold;
    }

    if (badge.ruleType === BadgeRuleType.CHALLENGES_COMPLETED) {
      // Challenges aren't currently tracked in the database for completion, 
      // but if a system is added later this will prevent crashes and return false.
      return false;
    }

    return false;
  }

  async evaluateAndAwardSmartBadges(
    userId: string,
    trigger: 'competition_win' | 'quiz_submitted' | 'hackathon_submitted' | 'path_level_completed' | 'solo_stage_completed' | 'challenge_completed',
    context?: { quizScorePercent?: number },
  ): Promise<void> {
    const badges = await this.badgeRepository.find({
      where: {
        ruleType: {
          $in: [
            BadgeRuleType.COMPETITION_WINS,
            BadgeRuleType.QUIZ_SCORE,
            BadgeRuleType.HACKATHON_SUBMISSIONS,
            BadgeRuleType.PATH_LEVELS_FINISHED,
            BadgeRuleType.SOLO_STAGES_FINISHED,
            BadgeRuleType.CHALLENGES_COMPLETED,
          ],
        } as any,
      } as any,
    } as any);

    const relevant = badges.filter((b) => {
      if (trigger === 'competition_win') return b.ruleType === BadgeRuleType.COMPETITION_WINS;
      if (trigger === 'quiz_submitted') return b.ruleType === BadgeRuleType.QUIZ_SCORE;
      if (trigger === 'path_level_completed') return b.ruleType === BadgeRuleType.PATH_LEVELS_FINISHED;
      if (trigger === 'solo_stage_completed') return b.ruleType === BadgeRuleType.SOLO_STAGES_FINISHED;
      if (trigger === 'challenge_completed') return b.ruleType === BadgeRuleType.CHALLENGES_COMPLETED;
      return b.ruleType === BadgeRuleType.HACKATHON_SUBMISSIONS;
    });

    for (const badge of relevant) {
      try {
        const ok = await this.shouldAwardRuleBadge(badge, userId, context);
        if (!ok) continue;
        await this.awardBadgeToUser(userId, badge.key);
      } catch (error: any) {
        this.logger.warn(
          `Failed evaluating smart badge ${badge.key} for user ${userId}: ${error?.message || 'unknown error'}`,
        );
      }
    }
  }

  async getAllBadgeDefinitions(): Promise<Badge[]> {
    const badges = await this.badgeRepository.find();
    return badges.sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });
  }

  async awardBadgeToUser(userId: string, badgeKey: string): Promise<{ awarded: boolean; userBadge?: UserBadge }> {
    const existing = await this.userBadgeRepository.findOne({ where: { userId, badgeKey } });
    if (existing) return { awarded: false, userBadge: existing };

    const created = this.userBadgeRepository.create({
      userId,
      badgeKey,
      earnedAt: new Date(),
    });
    const saved = await this.userBadgeRepository.save(created);
    return { awarded: true, userBadge: saved };
  }

  async revokeBadgeFromUser(userId: string, badgeKey: string): Promise<{ revoked: boolean }> {
    const existing = await this.userBadgeRepository.findOne({ where: { userId, badgeKey } });
    if (!existing) return { revoked: false };

    await this.userBadgeRepository.delete({ userId, badgeKey } as any);
    return { revoked: true };
  }

  async getBadgesForUser(userId: string): Promise<
    Array<{
      key: string;
      name: string;
      description?: string | null;
      imagePath?: string | null;
      earnedAt: Date;
    }>
  > {
    const earned = await this.userBadgeRepository.find({ where: { userId } });
    if (!earned.length) return [];

    const keys = Array.from(new Set(earned.map((e) => e.badgeKey)));
    const defs = await this.badgeRepository.find({ where: { key: { $in: keys } as any } as any });
    const map = new Map(defs.map((d) => [d.key, d]));

    return earned
      .map((e) => {
        const def = map.get(e.badgeKey);
        return {
          key: e.badgeKey,
          name: def?.name ?? e.badgeKey,
          description: def?.description ?? null,
          imagePath: def?.imagePath ?? null,
          earnedAt: e.earnedAt,
        };
      })
      .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime());
  }

  async getUsersBadgeStats(): Promise<
    Array<{
      userId: string;
      firstname: string;
      lastname: string;
      email: string;
      badgesCount: number;
      badges: Array<{
        key: string;
        name: string;
        imagePath?: string | null;
        earnedAt: Date;
      }>;
    }>
  > {
    const [users, earned, defs] = await Promise.all([
      this.userRepository.find(),
      this.userBadgeRepository.find(),
      this.badgeRepository.find(),
    ]);

    const badgeDefMap = new Map(defs.map((d) => [d.key, d]));
    const earnedByUser = new Map<string, UserBadge[]>();

    for (const e of earned) {
      const list = earnedByUser.get(e.userId) ?? [];
      list.push(e);
      earnedByUser.set(e.userId, list);
    }

    return users
      .map((u) => {
        const userId = u?._id?.toString?.() ?? '';
        const userEarned = userId ? earnedByUser.get(userId) ?? [] : [];

        const badges = userEarned
          .map((entry) => {
            const def = badgeDefMap.get(entry.badgeKey);
            return {
              key: entry.badgeKey,
              name: def?.name ?? entry.badgeKey,
              imagePath: def?.imagePath ?? null,
              earnedAt: entry.earnedAt,
            };
          })
          .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime());

        return {
          userId,
          firstname: u.firstname ?? '',
          lastname: u.lastname ?? '',
          email: u.email ?? '',
          badgesCount: badges.length,
          badges,
        };
      })
      .sort((a, b) => {
        if (b.badgesCount !== a.badgesCount) return b.badgesCount - a.badgesCount;
        return a.email.localeCompare(b.email);
      });
  }
}
