import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
    Competition,
    CompetitionMode,
    CompetitionStatus,
    Difficulty,
    GradingType,
    PlayerScore,
    RankResult,
} from './competition.entity';
import { ObjectId } from 'mongodb';
import { CreateCompetitionDto } from './dto/create-competition.dto';

import { AiService } from '../ai/ai.service';
import { CodeRunnerService } from '../code-runner/code-runner.service';
import { User } from '../user/User.entity';
import { Game } from '../matchmaking/game.entity';
import { BadgeService, BADGE_KEYS } from '../badge/badge.service';
import { RankService } from '../rank/rank.service';
import { UserService } from '../user/user.service';
import { Language } from '../language/language.entity';

type ParticipantDisplayEntry = { firstname: string; lastname: string; email: string };

@Injectable()
export class CompetitionService {
    constructor(
        @InjectRepository(Competition)
        private competitionRepository: Repository<Competition>,
        @InjectRepository(User)
        private userRepository: Repository<User>,
        @InjectRepository(Game)
        private gameRepository: Repository<Game>,
        @InjectRepository(Language)
        private languageRepository: Repository<Language>,
        private aiService: AiService,
        private codeRunner: CodeRunnerService,
        private badgeService: BadgeService,
        private rankService: RankService,
        private userService: UserService,
    ) { }

    /** Stable string id for Mongo / JWT user ids */
    private normalizeUserId(id: unknown): string {
        if (id == null) return '';
        if (typeof id === 'object' && id !== null && '_id' in (id as object)) {
            return String((id as { _id: unknown })._id);
        }
        return String(id);
    }

    /**
     * BATTLE: finish when each duelist has submitted — for 2v2, one slot per team (latest submit wins for that team).
     * Without teams, one slot per participant.
     */
    private getBattleSubmissionMeta(competition: Competition): {
        requiredSlots: number;
        unitIdForUser: (rawUserId: string | unknown) => string;
    } {
        if (competition.teams && typeof competition.teams === 'object' && !Array.isArray(competition.teams)) {
            const entries = Object.entries(competition.teams).filter(
                ([, ids]) => Array.isArray(ids) && (ids as unknown[]).length > 0,
            );
            if (entries.length >= 2) {
                const unitIdForUser = (rawUserId: string | unknown) => {
                    const uid = this.normalizeUserId(rawUserId);
                    for (const [teamName, playerIds] of entries) {
                        if ((playerIds as unknown[]).some((p) => this.normalizeUserId(p) === uid)) {
                            return `team:${teamName}`;
                        }
                    }
                    return `user:${uid}`;
                };
                return { requiredSlots: entries.length, unitIdForUser };
            }
        }
        return {
            requiredSlots: competition.participants.length,
            unitIdForUser: (rawUserId: string | unknown) => `user:${this.normalizeUserId(rawUserId)}`,
        };
    }

    private async awardFirstCompetitionWinBadge(winnerId: string | undefined | null): Promise<void> {
        if (!winnerId) return;

        await this.badgeService.ensureBadgeDefinition({
            key: BADGE_KEYS.FIRST_COMPETITION_WIN,
            name: '1st Competition Win',
            description: 'Won your first competition',
            imagePath: '/public/Badges/1stcompwin.png',
        });

        await this.badgeService.awardBadgeToUser(winnerId, BADGE_KEYS.FIRST_COMPETITION_WIN);
    }

    private normalizeDifficulty(input: string | undefined | null): Difficulty {
        const v = String(input || '').toUpperCase();
        if (v === 'EASY') return Difficulty.EASY;
        if (v === 'HARD') return Difficulty.HARD;
        if (v === 'ALL' || !v) return Difficulty.MEDIUM;
        return Difficulty.MEDIUM;
    }

    private normalizeLanguage(input: string | undefined | null): string {
        const v = String(input || '').trim();
        if (!v || v.toUpperCase() === 'ALL') return 'javascript';
        return v;
    }

    /** For API responses only — not persisted. Loads users by id (email stored on User). */
    private async enrichCompetitionForClient(
        competition: Competition,
    ): Promise<
        Competition & {
            winnerName: string | null;
            participantDisplay: Record<string, ParticipantDisplayEntry>;
        }
    > {
        const ids = new Set<string>();
        for (const p of competition.participants ?? []) {
            const id = this.normalizeUserId(p);
            if (id) ids.add(id);
        }
        for (const s of competition.scores ?? []) {
            const id = this.normalizeUserId(s.userId);
            if (id) ids.add(id);
        }
        if (competition.winnerId) ids.add(this.normalizeUserId(competition.winnerId));
        if (competition.hostId) ids.add(this.normalizeUserId(competition.hostId));

        const participantDisplay: Record<string, ParticipantDisplayEntry> = {};

        await Promise.all(
            [...ids].map(async (uid) => {
                if (!ObjectId.isValid(uid)) return;
                try {
                    const u = await this.userRepository.findOne({ where: { _id: new ObjectId(uid) } as any });
                    if (u) {
                        participantDisplay[uid] = {
                            firstname: u.firstname ?? '',
                            lastname: u.lastname ?? '',
                            email: u.email ?? '',
                        };
                    }
                } catch {
                    /* ignore */
                }
            }),
        );

        const wid = competition.winnerId ? this.normalizeUserId(competition.winnerId) : '';
        const wp = wid ? participantDisplay[wid] : undefined;
        const winnerName = wp
            ? [wp.firstname, wp.lastname].filter(Boolean).join(' ').trim() || wp.email || null
            : null;

        return Object.assign({}, competition, { winnerName, participantDisplay });
    }

    /**
     * GET by id: winnerName + participantDisplay (firstname, lastname, email) for UI labels.
     */
    async getCompetitionForClient(competitionId: string) {
        const c = await this.getCompetition(competitionId);
        return this.enrichCompetitionForClient(c);
    }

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
        competition.maxParticipants = createDto.maxParticipants ?? 2;
        competition.participantReady = { [hostId]: false };
        competition.status = CompetitionStatus.WAITING;
        competition.mode = createDto.mode || CompetitionMode.BATTLE;
        competition.gradingType = createDto.gradingType || GradingType.AUTOMATED;
        competition.gradingCriteria = createDto.gradingCriteria || [];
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

        const max = competition.maxParticipants ?? 2;
        if (max > 0 && competition.participants.length >= max) {
            throw new BadRequestException(`Competition is full (max ${max} players)`);
        }

        competition.participants.push(userId);
        if (!competition.participantReady) competition.participantReady = {};
        competition.participantReady[userId] = false;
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

        return this.enrichCompetitionForClient(competition);
    }

    /**
     * Get competition by ID
     */
    async getCompetition(competitionId: string): Promise<Competition> {
        if (!ObjectId.isValid(competitionId)) {
            throw new BadRequestException('Invalid competition ID');
        }

        const competition = await this.competitionRepository.findOne({
            where: { _id: new ObjectId(competitionId) } as any,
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
            throw new BadRequestException('Need at least 2 players to start');
        }

        const readyMap = competition.participantReady || {};
        const allReady = competition.participants.every((pid) => readyMap[pid] === true);
        if (!allReady) {
            throw new BadRequestException('Everyone in the lobby must be ready before starting');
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

        const userIdNorm = this.normalizeUserId(userId);
        const participantIds = competition.participants.map((p) => this.normalizeUserId(p));
        if (!participantIds.includes(userIdNorm)) {
            throw new ForbiddenException('You are not a participant in this competition');
        }

        if (competition.status !== CompetitionStatus.IN_PROGRESS) {
            throw new BadRequestException('Competition is not in progress');
        }

        let score: PlayerScore;

        if (competition.mode === CompetitionMode.HACKATHON) {
            // HACKATHON MODE logic
            const evaluation = await this.aiService.evaluateProject(
                competition.problemStatement,
                competition.gradingCriteria || [],
                solution,
                competition.language || 'javascript',
            );

            // Calculate initial weighted score from AI (if AUTOMATED or HYBRID)
            let initialScore = 0;
            if (competition.gradingType !== GradingType.MANUAL) {
                const totalWeight = (competition.gradingCriteria || []).reduce((acc, c) => acc + c.weight, 0);
                if (totalWeight > 0) {
                    initialScore = (competition.gradingCriteria || []).reduce((acc, c) => {
                        const s = evaluation.criteriaScores[c.name] || 0;
                        return acc + (s * (c.weight / totalWeight));
                    }, 0);
                }
            }

            score = {
                userId: userIdNorm,
                score: initialScore,
                submittedAt: new Date(),
                solution,
                aiScore: initialScore,
                aiFeedback: evaluation.technicalReport,
                criteriaScores: evaluation.criteriaScores,
                feedback: `AI Technical Audit: ${evaluation.technicalReport}`,
            };
        } else {
            // BATTLE MODE logic (Existing)
            const evaluation = await this.aiService.evaluateSolution(
                competition.problemStatement,
                competition.testCases,
                solution,
                competition.language || 'javascript',
            );

            score = {
                userId: userIdNorm,
                score: evaluation.accuracy,
                isCorrect: evaluation.isCorrect,
                submittedAt: new Date(),
                solution,
                feedback: evaluation.feedback,
            };
        }

        if (competition.mode === CompetitionMode.BATTLE) {
            const meta = this.getBattleSubmissionMeta(competition);
            const myUnit = meta.unitIdForUser(userIdNorm);
            competition.scores = competition.scores.filter((s) => meta.unitIdForUser(s.userId) !== myUnit);
            competition.scores.push(score);
        } else {
            const existingScoreIndex = competition.scores.findIndex(
                (s) => this.normalizeUserId(s.userId) === userIdNorm,
            );
            if (existingScoreIndex >= 0) {
                competition.scores[existingScoreIndex] = score;
            } else {
                competition.scores.push(score);
            }
        }

        let battleReady = false;
        let hackathonReady = false;
        if (competition.mode === CompetitionMode.BATTLE) {
            const meta = this.getBattleSubmissionMeta(competition);
            const units = new Set(competition.scores.map((s) => meta.unitIdForUser(s.userId)));
            battleReady = units.size >= meta.requiredSlots;
        } else {
            hackathonReady = competition.scores.length === competition.participants.length;
        }

        // ROUND END LOGIC
        if (battleReady || hackathonReady) {
            if (competition.mode === CompetitionMode.HACKATHON && competition.gradingType !== GradingType.AUTOMATED) {
                // If manual grading is needed, don't finish yet, but mark as "REVIEW_PENDING" or keep IN_PROGRESS
                // For now, let's keep it in progress but wait for admin
                // We could add a new status, but let's just let the admin end it
            } else {
                const sorted = [...competition.scores].sort((a, b) => b.score - a.score);
                competition.winnerId = sorted[0].userId;
                
                // Only call aiService.determineWinner for 1v1 BATTLE mode (exactly 2 participants, no teams)
                if (competition.mode === CompetitionMode.BATTLE && competition.participants.length === 2 && !competition.teams) {
                    const finalVerdict = await this.aiService.determineWinner(competition);
                    competition.winnerId = finalVerdict.winnerId || undefined;
                    competition.aiVerdict = finalVerdict.verdict;
                } else {
                    competition.aiVerdict = `🏆 Winner: <@${competition.winnerId}> with score ${sorted[0].score.toFixed(1)}%.`;
                }
                competition.status = CompetitionStatus.FINISHED;
                competition.endedAt = new Date();
                if (competition.winnerId) {
                    await this.awardXP(competition.winnerId, 100);
                    await this.awardFirstCompetitionWinBadge(competition.winnerId);
                    await this.badgeService.evaluateAndAwardSmartBadges(competition.winnerId, 'competition_win');

                    // Update ranks for 1v1 BATTLE mode (exactly 2 participants, no teams)
                    if (competition.mode === CompetitionMode.BATTLE && competition.participants.length === 2 && !competition.teams) {
                        const loser = competition.scores.find((s) => s.userId !== competition.winnerId);
                        if (loser) {
                            await this.updateRanksAfterCompetition(competition, competition.winnerId, loser.userId);
                        }
                    }
                    // Update ranks for 2v2 BATTLE mode (4 participants with teams)
                    else if (competition.mode === CompetitionMode.BATTLE && competition.participants.length === 4 && competition.teams) {
                        await this.updateRanksAfterCompetition2v2(competition);
                    }
                }
            }
        }

        const saved = await this.competitionRepository.save(competition);
        return this.enrichCompetitionForClient(saved);
    }

    /**
     * Admin manual grading for Hackathons
     */
    async gradeSubmission(
        competitionId: string,
        adminId: string,
        userId: string,
        adminScore: number,
        adminFeedback: string,
    ): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);
        
        // Ensure admin is the host (or we could check role)
        if (competition.hostId !== adminId) {
            const admin = await this.userRepository.findOne({ where: { _id: new ObjectId(adminId) } as any });
            if (admin?.role !== 'ADMIN') throw new ForbiddenException('Only admins can grade');
        }

        if (competition.mode !== CompetitionMode.HACKATHON) {
            throw new BadRequestException('Only Hackathons can be manually graded');
        }

        const scoreIndex = competition.scores.findIndex(s => s.userId === userId);
        if (scoreIndex < 0) throw new NotFoundException('User submission not found');

        const score = competition.scores[scoreIndex];
        score.adminScore = adminScore;
        score.adminFeedback = adminFeedback;

        // Final Score Calculation
        if (competition.gradingType === GradingType.HYBRID) {
            score.score = (score.aiScore || 0) * 0.5 + adminScore * 0.5;
            score.feedback = `Hybrid Result: (AI: ${score.aiScore?.toFixed(1)}% | Admin: ${adminScore}%). ${adminFeedback}`;
        } else if (competition.gradingType === GradingType.MANUAL) {
            score.score = adminScore;
            score.feedback = adminFeedback;
        }

        competition.scores[scoreIndex] = score;

        // If all are graded, we can potentially finish
        const allGraded = competition.scores.every(s => s.adminScore !== undefined || competition.gradingType === GradingType.AUTOMATED);
        if (allGraded && competition.scores.length === competition.participants.length) {
            const sorted = [...competition.scores].sort((a, b) => b.score - a.score);
            competition.winnerId = sorted[0].userId;
            competition.status = CompetitionStatus.FINISHED;
            competition.endedAt = new Date();
            competition.aiVerdict = `🏆 Final Verdict: <@${competition.winnerId}> wins the Hackathon with a combined score of ${sorted[0].score.toFixed(1)}%.`;
            if (competition.winnerId) {
                await this.awardXP(competition.winnerId, 250); // Hackathons give more XP
                await this.awardFirstCompetitionWinBadge(competition.winnerId);
                await this.badgeService.evaluateAndAwardSmartBadges(competition.winnerId, 'competition_win');

                // Update ranks for 1v1 Hackathon mode (exactly 2 participants, no teams)
                if (competition.participants.length === 2 && !competition.teams) {
                    const loser = competition.scores.find((s) => s.userId !== competition.winnerId);
                    if (loser) {
                        await this.updateRanksAfterCompetition(competition, competition.winnerId, loser.userId);
                    }
                }
            }
        }

        const saved = await this.competitionRepository.save(competition);
        return this.enrichCompetitionForClient(saved);
    }

    /**
     * Run/tests user code without submitting (stdout, stderr, exitCode).
     */
    async runSolution(competitionId: string, userId: string, solution: string, stdin?: string): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean; error?: string }> {
        const competition = await this.getCompetition(competitionId);
        if (!competition.participants.includes(userId)) {
            throw new ForbiddenException('You are not a participant in this competition');
        }
        const lang = competition.language || 'javascript';
        return this.codeRunner.run(lang, solution, stdin);
    }

    /**
     * Get an AI hint for the current challenge (during IN_PROGRESS only).
     */
    async getHint(competitionId: string, userId: string, solution?: string): Promise<{ hint: string }> {
        const competition = await this.getCompetition(competitionId);
        if (!competition.participants.includes(userId)) {
            throw new ForbiddenException('You are not a participant in this competition');
        }
        if (competition.status !== CompetitionStatus.IN_PROGRESS) {
            throw new BadRequestException('Hints are only available during an active competition');
        }
        const hint = await this.aiService.getHint(
            competition.problemStatement,
            competition.testCases || [],
            competition.language || 'javascript',
            solution,
        );
        return { hint };
    }

    private async awardXP(userId: string, amount: number) {
        try {
            const user = await this.userRepository.findOne({ where: { _id: new ObjectId(userId) } as any });
            if (user) {
                user.xp = (user.xp || 0) + amount;
                // Simple level up logic
                user.level = Math.floor(user.xp / 1000) + 1;
                await this.userRepository.save(user);
            }
        } catch (err) {
            console.error('[CompetitionService] Failed to award XP:', (err as any).message);
        }
    }

    /**
     * Update user ranks after competition
     * Rules:
     * 1. First time: assign lowest rank with 0 points
     * 2. Winner gains +25, loser loses -15
     * 3. Rank UP: if points >= rank_points, move to next rank, keep remaining
     * 4. Rank DOWN: if points < 0, move to previous rank, set points = 75
     * 5. Lowest rank: points cannot go below 0
     * 
     * Also tracks rank changes and stores them in competition.rankResults
     */
    private async updateRanksAfterCompetition(
        competition: Competition,
        winnerId: string,
        loserId: string,
    ) {
        try {
            const languageName = competition.language || 'javascript';
            const winner = await this.userRepository.findOne({ where: { _id: new ObjectId(winnerId) } as any });
            const loser = await this.userRepository.findOne({ where: { _id: new ObjectId(loserId) } as any });

            if (!winner || !loser) return;

            // Find the language document to get the correct ID
            const languageDoc = await this.languageRepository.findOne({
                where: { name: languageName } as any,
            });

            if (!languageDoc) return; // Language not found

            const languageId = languageDoc._id.toString();

            // Get all ranks sorted by order
            const allRanks = await this.rankService.findAll();
            const sortedRanks = allRanks.sort((a, b) => a.rank_order - b.rank_order);
            const lowestRank = sortedRanks[0];

            if (!lowestRank) return; // No ranks defined

            // Update winner and loser ranks, collecting results
            const winnerResult = await this.updateUserRankPoints(winner, languageId, languageName, lowestRank, sortedRanks, 25); // +25
            const loserResult = await this.updateUserRankPoints(loser, languageId, languageName, lowestRank, sortedRanks, -15); // -15

            await this.userRepository.save(winner);
            await this.userRepository.save(loser);

            // Store rank results in competition
            if (!competition.rankResults) {
                competition.rankResults = [];
            }
            if (winnerResult) competition.rankResults.push(winnerResult);
            if (loserResult) competition.rankResults.push(loserResult);

            await this.competitionRepository.save(competition);
        } catch (err) {
            console.error('[CompetitionService] Failed to update ranks:', (err as any).message);
        }
    }

    /**
     * Update ranks for all players in a 2v2 BATTLE competition.
     * Rules: Winning team all get +25 LP, losing team all get -15 LP.
     * The opponent in the loser calculation is the first player from the opposing team.
     */
    private async updateRanksAfterCompetition2v2(competition: Competition) {
        try {
            if (!competition.teams || !competition.winnerId) return;

            const languageName = competition.language || 'javascript';
            const languageDoc = await this.languageRepository.findOne({
                where: { name: languageName } as any,
            });
            if (!languageDoc) return;

            const languageId = languageDoc._id.toString();
            const allRanks = await this.rankService.findAll();
            const sortedRanks = allRanks.sort((a, b) => a.rank_order - b.rank_order);
            const lowestRank = sortedRanks[0];
            if (!lowestRank) return;

            // Find which team the winner belongs to
            let winningTeamName: string | null = null;
            for (const [teamName, playerIds] of Object.entries(competition.teams as Record<string, string[]>)) {
                if ((playerIds as string[]).includes(competition.winnerId)) {
                    winningTeamName = teamName;
                    break;
                }
            }

            if (!winningTeamName) return;

            // Get winning and losing team members
            const winningTeam = (competition.teams as Record<string, string[]>)[winningTeamName] || [];
            const losingTeam: string[] = [];
            for (const [teamName, playerIds] of Object.entries(competition.teams as Record<string, string[]>)) {
                if (teamName !== winningTeamName) {
                    losingTeam.push(...(playerIds as string[]));
                }
            }

            // Fetch all users
            const allUsers = await Promise.all(
                [...winningTeam, ...losingTeam].map(userId =>
                    this.userRepository.findOne({ where: { _id: new ObjectId(userId) } as any })
                )
            );

            const userMap = new Map<string, any>();
            let idx = 0;
            for (const userId of [...winningTeam, ...losingTeam]) {
                if (allUsers[idx]) {
                    userMap.set(userId, allUsers[idx]);
                }
                idx++;
            }

            // Update ranks for winning team: +25 LP
            for (const playerId of winningTeam) {
                const user = userMap.get(playerId);
                if (user) {
                    await this.updateUserRankPoints(user, languageId, languageName, lowestRank, sortedRanks, 25);
                    await this.userRepository.save(user);
                }
            }

            // Update ranks for losing team: -15 LP
            for (const playerId of losingTeam) {
                const user = userMap.get(playerId);
                if (user) {
                    await this.updateUserRankPoints(user, languageId, languageName, lowestRank, sortedRanks, -15);
                    await this.userRepository.save(user);
                }
            }

            // Store rank results
            if (!competition.rankResults) {
                competition.rankResults = [];
            }
            for (const playerId of winningTeam) {
                const user = userMap.get(playerId);
                if (user && user.ranks) {
                    const userRank = user.ranks.find((r: any) => r.languageId === languageId);
                    if (userRank) {
                        competition.rankResults.push({
                            userId: playerId,
                            language: languageName,
                            pointsChange: 25,
                            previousRank: { rankName: 'Team Victory', current_points: 0 }, // Placeholder
                            newRank: { rankName: userRank.rankName, current_points: userRank.current_points },
                            rankChanged: 'none',
                            message: '+25 points (Team Victory)',
                        });
                    }
                }
            }
            for (const playerId of losingTeam) {
                const user = userMap.get(playerId);
                if (user && user.ranks) {
                    const userRank = user.ranks.find((r: any) => r.languageId === languageId);
                    if (userRank) {
                        competition.rankResults.push({
                            userId: playerId,
                            language: languageName,
                            pointsChange: -15,
                            previousRank: { rankName: 'Team Loss', current_points: 0 }, // Placeholder
                            newRank: { rankName: userRank.rankName, current_points: userRank.current_points },
                            rankChanged: 'none',
                            message: '-15 points (Team Loss)',
                        });
                    }
                }
            }

            await this.competitionRepository.save(competition);
        } catch (err) {
            console.error('[CompetitionService] Failed to update ranks for 2v2:', (err as any).message);
        }
    }

    /**
     * Update a user's rank points for a specific language
     * Returns RankResult object for displaying rank changes to the user
     */
    private async updateUserRankPoints(
        user: User,
        languageId: string,
        languageName: string,
        lowestRank: any,
        allRanks: any[],
        pointsChange: number,
    ): Promise<RankResult | null> {
        if (!user.ranks) {
            user.ranks = [];
        }

        // Find or create user rank for this language (by languageId, not name)
        let userRank = user.ranks.find((r) => r.languageId === languageId);

        const previousRank = userRank ? { rankName: userRank.rankName, current_points: userRank.current_points || 0 } : null;

        if (!userRank) {
            // First time playing this language: assign lowest rank with 0 points
            userRank = {
                languageId, // Use the actual language ID from database
                languageName, // Use the correct language name
                rankId: lowestRank._id.toString(),
                rankName: lowestRank.name_rank,
                rank_order: lowestRank.rank_order,
                rank_points: lowestRank.rank_points,
                current_points: 0,
            };
            user.ranks.push(userRank);
        }

        // Ensure current_points exists and is a number (handle legacy entries without current_points)
        if (typeof userRank.current_points !== 'number' || isNaN(userRank.current_points)) {
            userRank.current_points = 0;
        }

        // Update points
        let newPoints = userRank.current_points + pointsChange;
        let currentRankOrder = userRank.rank_order;
        let currentRank = allRanks.find((r) => r.rank_order === currentRankOrder);

        if (!currentRank) return null;

        let rankChanged: 'up' | 'down' | 'none' = 'none';

        // RANK UP: if points >= rank's rank_points
        while (newPoints >= currentRank.rank_points && currentRankOrder < allRanks[allRanks.length - 1].rank_order) {
            const nextRank = allRanks.find((r) => r.rank_order === currentRankOrder + 1);
            if (!nextRank) break; // No higher rank exists

            // Keep remaining points
            newPoints = newPoints - currentRank.rank_points;
            currentRankOrder = nextRank.rank_order;
            currentRank = nextRank;
            rankChanged = 'up';
        }

        // RANK DOWN: if points < 0
        while (newPoints < 0 && currentRankOrder > 1) {
            const prevRank = allRanks.find((r) => r.rank_order === currentRankOrder - 1);
            if (!prevRank) break; // No lower rank exists

            currentRankOrder = prevRank.rank_order;
            currentRank = prevRank;
            newPoints = 75; // Set points after demotion
            rankChanged = 'down';
        }

        // Lowest rank rule: cannot go below 0
        if (currentRankOrder === 1 && newPoints < 0) {
            newPoints = 0;
        }

        // Update user rank
        userRank.rankId = currentRank._id.toString();
        userRank.rankName = currentRank.name_rank;
        userRank.rank_order = currentRank.rank_order;
        userRank.rank_points = currentRank.rank_points;
        userRank.current_points = newPoints;

        // Create rank result for UI display
        const isWinner = pointsChange > 0;
        let message = '';
        if (isWinner) {
            if (rankChanged === 'up') {
                message = `🎉 Ranked Up to ${currentRank.name_rank}! (+25 points)`;
            } else {
                message = `+25 points`;
            }
        } else {
            if (rankChanged === 'down') {
                message = `⬇️ Ranked Down to ${currentRank.name_rank} (-15 points)`;
            } else {
                message = `-15 points`;
            }
        }

        return {
            userId: user._id.toString(),
            language: languageName,
            pointsChange,
            previousRank: previousRank || { rankName: lowestRank.name_rank, current_points: 0 },
            newRank: {
                rankName: currentRank.name_rank,
                current_points: newPoints,
            },
            rankChanged,
            message,
        };
    }


    /**
     * Set ready status in lobby (WAITING only)
     */
    async setReady(competitionId: string, userId: string, ready: boolean): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);
        if (competition.status !== CompetitionStatus.WAITING) {
            throw new BadRequestException('Competition has already started or finished');
        }
        if (!competition.participants.includes(userId)) {
            throw new ForbiddenException('You are not a participant');
        }
        if (!competition.participantReady) competition.participantReady = {};
        competition.participantReady[userId] = ready;
        return this.competitionRepository.save(competition);
    }

    /**
     * Kick a participant from the lobby (host only, WAITING only)
     */
    async kickParticipant(competitionId: string, hostUserId: string, targetUserId: string): Promise<Competition> {
        const competition = await this.getCompetition(competitionId);
        if (competition.status !== CompetitionStatus.WAITING) {
            throw new BadRequestException('Cannot kick once competition has started');
        }
        if (competition.hostId !== hostUserId) {
            throw new ForbiddenException('Only the host can kick participants');
        }
        if (targetUserId === hostUserId) {
            throw new BadRequestException('Cannot kick yourself');
        }
        if (!competition.participants.includes(targetUserId)) {
            throw new BadRequestException('User is not in the lobby');
        }
        competition.participants = competition.participants.filter((id) => id !== targetUserId);
        if (competition.participantReady) {
            delete competition.participantReady[targetUserId];
        }
        return this.competitionRepository.save(competition);
    }

    /**
     * Leave lobby (remove self from participants, WAITING only)
     */
    async leaveLobby(competitionId: string, userId: string): Promise<{ left: boolean }> {
        const competition = await this.getCompetition(competitionId);
        if (competition.status !== CompetitionStatus.WAITING) {
            throw new BadRequestException('Cannot leave once competition has started');
        }
        if (!competition.participants.includes(userId)) {
            return { left: false };
        }
        competition.participants = competition.participants.filter((id) => id !== userId);
        if (competition.participantReady) {
            delete competition.participantReady[userId];
        }
        await this.competitionRepository.save(competition);
        return { left: true };
    }

    /**
     * Get lobby details with participant info (firstname, lastname, ready)
     */
    async getLobbyDetails(competitionId: string): Promise<{
        competition: Competition;
        participants: Array<{ userId: string; firstname: string; lastname: string; email: string; ready: boolean; isHost: boolean }>;
    }> {
        const competition = await this.getCompetition(competitionId);
        const readyMap = competition.participantReady || {};
        const participants = await Promise.all(
            competition.participants.map(async (userId) => {
                const user = await this.userRepository.findOne({ where: { _id: new ObjectId(userId) } as any });
                return {
                    userId,
                    firstname: user?.firstname ?? '',
                    lastname: user?.lastname ?? '',
                    email: user?.email ?? '',
                    ready: !!readyMap[userId],
                    isHost: competition.hostId === userId,
                };
            }),
        );
        return { competition, participants };
    }

    /**
     * Give up on a competition
     */
    async giveUp(competitionId: string, userId: string, isCheat?: boolean, cheatReason?: string): Promise<Competition> {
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
        competition.forfeitBy = userId;
        competition.forfeitReason = cheatReason;
        competition.isCheatForfeit = isCheat || false;

        if (isCheat) {
            // Cheating case: penalize cheater, no reward for opponent
            competition.aiVerdict = `⚠️ <@${userId}> has violated fair play rules. The arena darkens, and the match is invalidated. No victor, only consequences.`;
            
            // Apply rank penalty to cheater only
            await this.updateCheaterRanks(userId, competition.language);
            
            // No XP or badge awarded to opponent
        } else {
            // Normal forfeit: opponent gets XP, badge, and rank up
            competition.aiVerdict = `🏳️ <@${userId}> has laid down their sword. The arena clears, and <@${otherParticipantId}> stands victorious by forfeit. Honor remains, but the battle is over.`;
            
            // Award XP to the winner
            if (otherParticipantId) {
                await this.awardXP(otherParticipantId, 100);
                await this.awardFirstCompetitionWinBadge(otherParticipantId);
                await this.badgeService.evaluateAndAwardSmartBadges(otherParticipantId, 'competition_win');
                
                // Update ranks for 1v1 forfeit: opponent gets +25, forfeiter gets -15
                if (competition.participants.length === 2) {
                    await this.updateRanksAfterCompetition(competition, otherParticipantId, userId);
                }
            }
        }

        if (competition.matchId) {
            try {
                const matchObjectId = ObjectId.isValid(competition.matchId) ? new ObjectId(competition.matchId) : null;
                if (matchObjectId) {
                    const match = await this.gameRepository.findOne({ where: { _id: matchObjectId } as any } as any);
                    if (match) {
                        match.result = {
                            competitionId: String(competition._id),
                            winnerId: isCheat ? null : (competition.winnerId ?? null),
                            aiVerdict: competition.aiVerdict ?? null,
                            scores: competition.scores ?? [],
                            endedAt: competition.endedAt,
                            forfeitBy: userId,
                            isCheatForfeit: isCheat || false,
                        };
                        await this.gameRepository.save(match as any);
                    }
                }
            } catch {
                // Non-fatal
            }
        }

        const saved = await this.competitionRepository.save(competition);
        return this.enrichCompetitionForClient(saved);
    }

    /**
     * Penalize a cheater with rank point deduction (-25) without rewarding opponent
     * Used when a player is detected cheating during a competition
     */
    private async updateCheaterRanks(
        cheaterUserId: string,
        languageName: string,
    ): Promise<void> {
        try {
            const cheater = await this.userRepository.findOne({ where: { _id: new ObjectId(cheaterUserId) } as any });
            if (!cheater) return;

            // Find the language document
            const languageDoc = await this.languageRepository.findOne({
                where: { name: languageName } as any,
            });
            if (!languageDoc) return;

            const languageId = languageDoc._id.toString();

            // Get all ranks sorted by order
            const allRanks = await this.rankService.findAll();
            const sortedRanks = allRanks.sort((a, b) => a.rank_order - b.rank_order);
            const lowestRank = sortedRanks[0];
            if (!lowestRank) return;

            // Update cheater ranks with -25 penalty (same as losing)
            await this.updateUserRankPoints(cheater, languageId, languageName, lowestRank, sortedRanks, -25);
            await this.userRepository.save(cheater);
        } catch (err) {
            console.error('[CompetitionService] Failed to update cheater ranks:', (err as any).message);
        }
    }

    /**
     * Create and immediately start a competition from the queue flow.
     * Generates a fresh AI problem (or fallback) based on language/difficulty.
     */
    async createQueuedCompetition(params: {
        hostId: string;
        opponentId: string;
        language: string;
        difficulty: string;
        matchId: string;
        timeLimitMinutes?: number;
    }): Promise<Competition> {
        const joinCode = await this.generateUniqueCode();
        const difficulty = this.normalizeDifficulty(params.difficulty);
        const language = this.normalizeLanguage(params.language);

        const generated = await this.aiService.generateProblem(language, difficulty);

        const competition = new Competition();
        competition.joinCode = joinCode;
        competition.name = 'Queue Match';
        competition.hostId = params.hostId;
        competition.participants = [params.hostId, params.opponentId];
        competition.maxParticipants = 2;
        competition.participantReady = {
            [params.hostId]: true,
            [params.opponentId]: true,
        };
        competition.status = CompetitionStatus.IN_PROGRESS;
        competition.mode = CompetitionMode.BATTLE;
        competition.difficulty = difficulty;
        competition.timeLimit = params.timeLimitMinutes ?? 15;
        competition.problemStatement = generated.problemStatement;
        competition.testCases = generated.testCases || [];
        competition.language = language;
        competition.aim = generated.name;
        competition.starterCode = undefined;
        competition.scores = [];
        competition.createdAt = new Date();
        competition.startedAt = new Date();
        competition.matchId = params.matchId;

        return this.competitionRepository.save(competition);
    }

    async createQueued2v2Competition(params: {
        playerIds: string[];
        hostId: string;
        language: string;
        difficulty: string;
        matchId: string;
        teams?: any;
        timeLimitMinutes?: number;
    }): Promise<Competition> {
        const joinCode = await this.generateUniqueCode();
        const difficulty = this.normalizeDifficulty(params.difficulty);
        const language = this.normalizeLanguage(params.language);

        const generated = await this.aiService.generateProblem(language, difficulty);

        const competition = new Competition();
        competition.joinCode = joinCode;
        competition.name = '2v2 Queue Match';
        competition.hostId = params.hostId;
        competition.participants = params.playerIds;
        if (params.teams) {
            competition.teams = params.teams;
        }
        competition.maxParticipants = 4;
        competition.participantReady = {};
        for (const playerId of params.playerIds) {
            competition.participantReady[playerId] = true;
        }
        competition.status = CompetitionStatus.IN_PROGRESS;
        competition.mode = CompetitionMode.BATTLE;
        competition.difficulty = difficulty;
        competition.timeLimit = params.timeLimitMinutes ?? 15;
        competition.problemStatement = generated.problemStatement;
        competition.testCases = generated.testCases || [];
        competition.language = language;
        competition.aim = generated.name;
        competition.starterCode = undefined;
        competition.scores = [];
        competition.createdAt = new Date();
        competition.startedAt = new Date();
        competition.matchId = params.matchId;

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

        if (competition.scores.length > 0) {
            if (competition.mode === CompetitionMode.BATTLE && competition.scores.length === 2) {
                const finalVerdict = await this.aiService.determineWinner(competition);
                competition.winnerId = finalVerdict.winnerId || undefined;
                competition.aiVerdict = finalVerdict.verdict;
            } else {
                const sortedScores = [...competition.scores].sort((a, b) => b.score - a.score);
                competition.winnerId = sortedScores[0].userId;
            }
        }

        competition.status = CompetitionStatus.FINISHED;
        competition.endedAt = new Date();

        if (competition.winnerId) {
            await this.awardFirstCompetitionWinBadge(competition.winnerId);
            await this.badgeService.evaluateAndAwardSmartBadges(competition.winnerId, 'competition_win');
        }

        const saved = await this.competitionRepository.save(competition);
        return this.enrichCompetitionForClient(saved);
    }

    /**
     * Get user's competitions with opponent details
     */
    async getMyCompetitions(userId: string): Promise<(Competition & { opponents: Array<{ userId: string; firstname: string; lastname: string; profilePicture?: string }> })[]> {
        const competitions = await this.competitionRepository.find({
            where: {
                participants: { $in: [userId] } as any,
            },
        });

        // Fetch opponent details for each competition
        const competitionsWithOpponents = await Promise.all(
            competitions.map(async (competition) => {
                const opponentIds = competition.participants.filter((id) => id !== userId);
                const opponents = await Promise.all(
                    opponentIds.map(async (opponentId) => {
                        const user = await this.userRepository.findOne({
                            where: { _id: new ObjectId(opponentId) },
                        });
                        return {
                            userId: opponentId,
                            firstname: user?.firstname || 'Unknown',
                            lastname: user?.lastname || '',
                            profilePicture: user?.profilePicture,
                        };
                    }),
                );
                return {
                    ...competition,
                    opponents,
                };
            }),
        );

        return competitionsWithOpponents;
    }

    /**
     * Get the user's current active (IN_PROGRESS) competition, if any.
     */
    async getMyActiveCompetition(userId: string): Promise<Competition | null> {
        const competitions = await this.competitionRepository.find({
            where: {
                participants: { $in: [userId] } as any,
                status: CompetitionStatus.IN_PROGRESS,
            } as any,
            order: { startedAt: 'DESC' as any, createdAt: 'DESC' as any },
            take: 1,
        } as any);

        return competitions?.[0] || null;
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
