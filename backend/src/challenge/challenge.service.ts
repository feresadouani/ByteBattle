import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Challenge } from './challenge.entity';
import { ObjectId } from 'mongodb';
import { CreateChallengeDto } from './dto/create-challenge.dto';

@Injectable()
export class ChallengeService {
    constructor(
        @InjectRepository(Challenge)
        private challengeRepository: Repository<Challenge>,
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
        challenge.language = dto.language;
        challenge.aim = dto.aim;
        challenge.starterCode = dto.starterCode;
        challenge.createdAt = new Date();
        challenge.createdBy = userId;
        return this.challengeRepository.save(challenge);
    }
}
