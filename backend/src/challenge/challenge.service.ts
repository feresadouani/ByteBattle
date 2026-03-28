import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Challenge } from './challenge.entity';
import { ObjectId } from 'mongodb';
import { CreateChallengeDto } from './dto/create-challenge.dto';
import { AiService } from '../ai/ai.service';
import { CodeRunnerService } from '../code-runner/code-runner.service';

@Injectable()
export class ChallengeService {
    constructor(
        @InjectRepository(Challenge)
        private challengeRepository: Repository<Challenge>,
        private aiService: AiService,
        private codeRunner: CodeRunnerService,
    ) { }

    async findAll(): Promise<Challenge[]> {
        return this.challengeRepository.find({
            order: { createdAt: 'DESC' },
        });
    }

    async findOne(id: string): Promise<Challenge> {
        if (!ObjectId.isValid(id)) {
            throw new NotFoundException('Invalid challenge ID');
        }
        const challenge = await this.challengeRepository.findOne({
            where: { _id: new ObjectId(id) } as any,
        });
        if (!challenge) {
            throw new NotFoundException('Challenge not found');
        }
        return challenge;
    }

    async create(dto: CreateChallengeDto, userId?: string): Promise<Challenge> {
        const challenge = new Challenge();
        challenge.name = dto.name;
        challenge.difficulty = dto.difficulty;
        challenge.timeLimit = dto.timeLimit;
        challenge.problemStatement = dto.problemStatement;
        challenge.testCases = Array.isArray(dto.testCases) ? dto.testCases : [];
        challenge.language = dto.language;
        challenge.aim = dto.aim;
        challenge.starterCode = dto.starterCode;
        challenge.createdAt = new Date();
        challenge.createdBy = userId;
        return this.challengeRepository.save(challenge);
    }

    async runSolution(challengeId: string, solution: string, stdin?: string) {
        const challenge = await this.findOne(challengeId);
        if (!solution || !solution.trim()) {
            throw new BadRequestException('Solution is required');
        }
        return this.codeRunner.run(challenge.language || 'javascript', solution, stdin);
    }

    async submitSolution(challengeId: string, solution: string) {
        const challenge = await this.findOne(challengeId);
        if (!solution || !solution.trim()) {
            throw new BadRequestException('Solution is required');
        }
        const evaluation = await this.aiService.evaluateSolution(
            challenge.problemStatement,
            challenge.testCases || [],
            solution,
            challenge.language || 'javascript',
        );
        return evaluation;
    }

    async getHint(challengeId: string, currentSolution?: string) {
        const challenge = await this.findOne(challengeId);
        const hint = await this.aiService.getHint(
            challenge.problemStatement,
            challenge.testCases || [],
            challenge.language || 'javascript',
            currentSolution,
        );
        return { hint };
    }
}
