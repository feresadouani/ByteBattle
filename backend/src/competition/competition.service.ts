import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Competition, CompetitionStatus, PlayerScore } from './competition.entity';
import { ObjectId } from 'mongodb';
import { CreateCompetitionDto } from './dto/create-competition.dto';

import { AiService } from '../ai/ai.service';

import { User } from '../user/User.entity';

@Injectable()
export class CompetitionService {
    constructor(
        @InjectRepository(Competition)
        private competitionRepository: Repository<Competition>,
        @InjectRepository(User)
        private userRepository: Repository<User>,
        private aiService: AiService,
    ) { }



    /**
     * Generate a unique 4-digit code
     */
    private async generateUniqueCode(): Promise<string> {
        let code: string = '';
        let exists = true;
        let attempts = 0;
        const maxAttempts = 10;

        while (exists && attempts < maxAttempts) {
            code = Math.floor(1000 + Math.random() * 9000).toString();
            const existing = await this.competitionRepository.findOne({
                where: { joinCode: code, status: CompetitionStatus.WAITING },
            });
            exists = !!existing;
            attempts++;
        }

        if (exists) {
            throw new BadRequestException('Unable to generate unique code. Please try again.');
        }

        return code;
    }

    /**
     * Create a new competition with full details
     */
    async createCompetition(hostId: string, createDto: CreateCompetitionDto): Promise<Competition> {
        const joinCode = await this.generateUniqueCode();

        const competition = new Competition();
        competition.joinCode = joinCode;
        competition.name = createDto.name;
        competition.hostId = hostId;
        competition.participants = [hostId];
        competition.status = CompetitionStatus.WAITING;
        competition.difficulty = createDto.difficulty;
        competition.timeLimit = createDto.timeLimit;
        competition.problemStatement = createDto.problemStatement;
        competition.testCases = createDto.testCases || [];
        competition.language = createDto.language;
        competition.aim = createDto.aim;
        competition.starterCode = createDto.starterCode;
        competition.scores = [];
        competition.createdAt = new Date();

        return this.competitionRepository.save(competition);
    }

    /**
     * Join a competition by 4-digit code
     */
    async joinByCode(userId: string, joinCode: string): Promise<Competition> {
        const competition = await this.competitionRepository.findOne({
            where: { joinCode },
        });

        if (!competition) {
            throw new NotFoundException('Competition not found with this code');
        }

        if (competition.status !== CompetitionStatus.WAITING) {
            throw new BadRequestException('Competition has already started or finished');
        }

        if (competition.participants.includes(userId)) {
            return competition; // Already joined
        }

        if (competition.participants.length >= 2) {
            throw new BadRequestException('Competition is full (max 2 players for 1v1)');
        }

        competition.participants.push(userId);
        return this.competitionRepository.save(competition);
    }

    /**
     * Get competition by join code
     */
    async getCompetitionByCode(joinCode: string): Promise<Competition> {
        const competition = await this.competitionRepository.findOne({
            where: { joinCode },
        });

        if (!competition) {
            throw new NotFoundException('Competition not found');
        }

        return competition;
    }

    /**
     * Get competition by ID
     */
    async getCompetition(competitionId: string): Promise<Competition> {
        if (!ObjectId.isValid(competitionId)) {
            throw new BadRequestException('Invalid competition ID');
        }

        const competition = await this.competitionRepository.findOne({
            where: { _id: new ObjectId(competitionId) },
        });

        if (!competition) {
            throw new NotFoundException('Competition not found');
        }

        return competition;
    }

    /**
     * Start the competition (host only)
     */
    async startCompetition(competitionId: string, userId: string): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);

        if (competition.hostId !== userId) {
            throw new ForbiddenException('Only the host can start the competition');
        }

        if (competition.status !== CompetitionStatus.WAITING) {
            throw new BadRequestException('Competition has already started or finished');
        }

        if (competition.participants.length < 2) {
            throw new BadRequestException('Need 2 players to start the competition');
        }

        competition.status = CompetitionStatus.IN_PROGRESS;
        competition.startedAt = new Date();

        return this.competitionRepository.save(competition);
    }

    /**
     * Submit a solution
     */
    async submitSolution(competitionId: string, userId: string, solution: string): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);

        if (!competition.participants.includes(userId)) {
            throw new ForbiddenException('You are not a participant in this competition');
        }

        if (competition.status !== CompetitionStatus.IN_PROGRESS) {
            throw new BadRequestException('Competition is not in progress');
        }

        // Invoke AI evaluation
        const evaluation = await this.aiService.evaluateSolution(
            competition.problemStatement,
            competition.testCases,
            solution
        );

        const score: PlayerScore = {
            userId,
            score: evaluation.accuracy,
            submittedAt: new Date(),
            solution,
        };

        // Update score
        const existingScoreIndex = competition.scores.findIndex(s => s.userId === userId);
        if (existingScoreIndex >= 0) {
            competition.scores[existingScoreIndex] = score;
        } else {
            competition.scores.push(score);
        }

        // ROUND END LOGIC: Check if both participants have submitted
        if (competition.scores.length === competition.participants.length) {
            const finalVerdict = await this.aiService.determineWinner(competition);
            competition.winnerId = finalVerdict.winnerId || undefined;
            competition.aiVerdict = finalVerdict.verdict;

            competition.status = CompetitionStatus.FINISHED;
            competition.endedAt = new Date();

            if (competition.winnerId) {
                await this.awardXP(competition.winnerId, 100);
            }
        }

        return this.competitionRepository.save(competition);
    }


    private async awardXP(userId: string, amount: number) {
        const user = await this.userRepository.findOne({ where: { _id: new ObjectId(userId) } });
        if (user) {
            user.xp = (user.xp || 0) + amount;
            // Simple level up logic
            user.level = Math.floor(user.xp / 1000) + 1;
            await this.userRepository.save(user);
        }
    }


    /**
     * Give up on a competition
     */
    async giveUp(competitionId: string, userId: string): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);

        if (!competition.participants.includes(userId)) {
            throw new ForbiddenException('You are not a participant in this competition');
        }

        if (competition.status !== CompetitionStatus.IN_PROGRESS) {
            throw new BadRequestException('Competition is not in progress');
        }

        // The other participant wins
        const otherParticipantId = competition.participants.find(p => p !== userId);
        competition.winnerId = otherParticipantId;
        competition.status = CompetitionStatus.FINISHED;
        competition.endedAt = new Date();
        competition.aiVerdict = `🏳️ <@${userId}> has laid down their sword. The arena clears, and <@${otherParticipantId}> stands victorious by forfeit. Honor remains, but the battle is over.`;

        // Award XP to the winner
        if (otherParticipantId) {
            await this.awardXP(otherParticipantId, 100);
        }

        return this.competitionRepository.save(competition);
    }


    /**
     * Generate an AI problem
     */
    async generateAIProblem(language: string, difficulty: any) {
        return this.aiService.generateProblem(language, difficulty);
    }

    /**
     * End the competition and determine winner
     */

    async endCompetition(competitionId: string, userId: string): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);

        if (competition.hostId !== userId) {
            throw new ForbiddenException('Only the host can end the competition');
        }

        if (competition.status !== CompetitionStatus.IN_PROGRESS) {
            throw new BadRequestException('Competition is not in progress');
        }

        // Determine winner based on highest score
        if (competition.scores.length > 0) {
            const sortedScores = [...competition.scores].sort((a, b) => b.score - a.score);
            competition.winnerId = sortedScores[0].userId;
        }

        competition.status = CompetitionStatus.FINISHED;
        competition.endedAt = new Date();

        return this.competitionRepository.save(competition);
    }

    /**
     * Get user's competitions
     */
    async getMyCompetitions(userId: string): Promise<Competition[]> {
        return this.competitionRepository.find({
            where: {
                participants: { $in: [userId] } as any,
            },
        });
    }

    /**
     * Get all competitions - Admin only
     */
    async getAllCompetitions(): Promise<Competition[]> {
        return this.competitionRepository.find({
            order: { createdAt: 'DESC' },
        });
    }

    // Legacy methods for backward compatibility
    async createLobby(hostId: string): Promise<Competition> {
        return this.createCompetition(hostId, {
            name: 'Quick Match',
            difficulty: 'MEDIUM' as any,
            timeLimit: 30,
            problemStatement: 'Default problem',
            testCases: [],
            language: 'javascript',
            aim: 'Quick Match',
        });
    }

    async joinLobby(competitionId: string, userId: string): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);
        return this.joinByCode(userId, competition.joinCode);
    }

    async getLobby(competitionId: string): Promise<Competition> {
        return this.getCompetition(competitionId);
    }
}
