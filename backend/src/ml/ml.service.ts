import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository } from 'typeorm';
import { ObjectId } from 'mongodb';
import { QuizResult } from '../quiz/quiz-result.entity';
import { SoloStageProgress } from '../solo-stage/solo-stage-progress.entity';
import { Competition, CompetitionStatus, Difficulty } from '../competition/competition.entity';
import { User } from '../user/User.entity';

const ML_SERVICE_URL = process.env.ML_SERVICE_URL ?? 'http://localhost:8000';
const NEW_USER_THRESHOLD = 5;

const DIFFICULTY_SCORE: Record<Difficulty, number> = {
  [Difficulty.EASY]: 1,
  [Difficulty.MEDIUM]: 2,
  [Difficulty.HARD]: 3,
};

interface UserStats {
  xp: number;
  level: number;
  winRate: number;
  rankPoints: number;
  streakDays: number;
  productivity: number;
  totalMatches: number;
}

@Injectable()
export class MlService {
  private readonly logger = new Logger(MlService.name);

  constructor(
    @InjectRepository(QuizResult)
    private readonly quizResultRepo: MongoRepository<QuizResult>,
    @InjectRepository(SoloStageProgress)
    private readonly soloProgressRepo: MongoRepository<SoloStageProgress>,
    @InjectRepository(Competition)
    private readonly competitionRepo: MongoRepository<Competition>,
    @InjectRepository(User)
    private readonly userRepo: MongoRepository<User>,
  ) {}

  // ── Native aggregate helpers (bypasses TypeORM query builder) ────

  private async countUserMatches(userId: string): Promise<number> {
    // Count ALL competitions (any status) where userId is in participants array.
    // Uses aggregate() so the $match filter is sent to MongoDB as-is.
    const rows = await this.competitionRepo.aggregate([
      { $match: { participants: userId } },
      { $count: 'n' },
    ]).toArray();

    const count = (rows[0] as any)?.n ?? 0;
    this.logger.debug(`countUserMatches(${userId}) → ${count}`);
    return count;
  }

  private async countUserWins(userId: string): Promise<number> {
    const rows = await this.competitionRepo.aggregate([
      { $match: { status: CompetitionStatus.FINISHED, winnerId: userId } },
      { $count: 'n' },
    ]).toArray();
    return (rows[0] as any)?.n ?? 0;
  }

  private async findFinishedCompetitionsForUser(userId: string): Promise<Competition[]> {
    return this.competitionRepo.aggregate([
      { $match: { status: CompetitionStatus.FINISHED, participants: userId } },
    ]).toArray() as Promise<Competition[]>;
  }

  // ── Shared stats computation ──────────────────────────────────────

  private async getUserStats(userId: string): Promise<UserStats> {
    const [user, quizResults, soloProgress, totalMatches, wins] = await Promise.all([
      this.userRepo.findOne({ where: { _id: new ObjectId(userId) } as any }),
      this.quizResultRepo.find({ where: { userId } as any }),
      this.soloProgressRepo.find({ where: { userId } as any }),
      this.countUserMatches(userId),
      this.countUserWins(userId),
    ]);

    const activeDaySet = new Set<string>();
    quizResults.forEach((r) => {
      if (r.createdAt) activeDaySet.add(new Date(r.createdAt).toDateString());
    });
    soloProgress.forEach((p) => {
      if (p.lastAttemptAt) activeDaySet.add(new Date(p.lastAttemptAt).toDateString());
    });
    const streakDays = Math.max(activeDaySet.size, 1);

    const totalQuizMinutes = quizResults.reduce((s, r) => s + (r.timeSpent ?? 0), 0) / 60;
    const dailyCodingTime = totalQuizMinutes / streakDays;

    const problemsSolved = soloProgress.filter((p) => p.completed).length;
    const productivity = dailyCodingTime > 0 ? problemsSolved / dailyCodingTime : 0;

    const ranks = user?.ranks ?? [];
    const rankPoints = ranks.length > 0
      ? Math.max(...ranks.map((r) => r.current_points ?? 0))
      : 0;

    return {
      xp: user?.xp ?? 0,
      level: user?.level ?? 1,
      winRate: totalMatches > 0 ? wins / totalMatches : 0,
      rankPoints,
      streakDays,
      productivity,
      totalMatches,
    };
  }

  // ── /ml/coder-type ───────────────────────────────────────────────

  async getCoderType(userId: string) {
    const totalMatches = await this.countUserMatches(userId);

    if (totalMatches < NEW_USER_THRESHOLD) {
      return { locked: true, matchesPlayed: totalMatches, matchesRequired: NEW_USER_THRESHOLD };
    }

    const [quizResults, soloProgress, competitions] = await Promise.all([
      this.quizResultRepo.find({ where: { userId } as any }),
      this.soloProgressRepo.find({ where: { userId } as any }),
      this.findFinishedCompetitionsForUser(userId),
    ]);

    const activeDaySet = new Set<string>();
    quizResults.forEach((r) => {
      if (r.createdAt) activeDaySet.add(new Date(r.createdAt).toDateString());
    });
    soloProgress.forEach((p) => {
      if (p.lastAttemptAt) activeDaySet.add(new Date(p.lastAttemptAt).toDateString());
    });
    const activeDays = Math.max(activeDaySet.size, 1);

    const totalQuizMinutes = quizResults.reduce((s, r) => s + (r.timeSpent ?? 0), 0) / 60;
    const dailyCodingTime = totalQuizMinutes / activeDays;
    const problemsSolved = soloProgress.filter((p) => p.completed).length;

    const diffs = competitions.map((c) => DIFFICULTY_SCORE[c.difficulty] ?? 2);
    const avgDifficulty = diffs.length > 0 ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 1;
    const productivity = dailyCodingTime > 0 ? problemsSolved / dailyCodingTime : 0;

    try {
      const response = await fetch(`${ML_SERVICE_URL}/cluster`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          daily_coding_time_minutes: dailyCodingTime,
          difficulty_level: avgDifficulty,
          streak_days: activeDays,
          productivity,
        }),
      });
      if (!response.ok) throw new Error(`ML service error: ${response.status}`);
      const result = await response.json() as {
        cluster: number; label: string; description: string;
        tip: string; color: string; icon: string;
      };
      return {
        ...result,
        stats: { activeDays, problemsSolved, avgDifficultyLevel: Math.round(avgDifficulty) },
      };
    } catch {
      throw new ServiceUnavailableException('ML service is unavailable. Make sure it is running on port 8000.');
    }
  }

  // ── /ml/predict-winner ───────────────────────────────────────────

  async predictWinner(player1Id: string, player2Id: string) {
    const [s1, s2] = await Promise.all([
      this.getUserStats(player1Id),
      this.getUserStats(player2Id),
    ]);

    const p1IsNew = s1.totalMatches < NEW_USER_THRESHOLD;
    const p2IsNew = s2.totalMatches < NEW_USER_THRESHOLD;

    if (p1IsNew || p2IsNew) {
      return {
        player1WinProbability: null,
        player2WinProbability: null,
        favorite: null,
        player1IsNew: p1IsNew,
        player2IsNew: p2IsNew,
        player1MatchesPlayed: s1.totalMatches,
        player2MatchesPlayed: s2.totalMatches,
        matchesRequired: NEW_USER_THRESHOLD,
      };
    }

    const body = {
      xp_diff:           s1.xp           - s2.xp,
      level_diff:        s1.level        - s2.level,
      win_rate_diff:     s1.winRate      - s2.winRate,
      rank_points_diff:  s1.rankPoints   - s2.rankPoints,
      streak_diff:       s1.streakDays   - s2.streakDays,
      productivity_diff: s1.productivity - s2.productivity,
    };

    try {
      const response = await fetch(`${ML_SERVICE_URL}/predict-winner`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`ML service error: ${response.status}`);
      const result = await response.json() as {
        player1WinProbability: number;
        player2WinProbability: number;
        favorite: string;
      };
      return {
        ...result,
        player1IsNew: false,
        player2IsNew: false,
        player1Stats: { xp: s1.xp, level: s1.level, winRate: s1.winRate },
        player2Stats: { xp: s2.xp, level: s2.level, winRate: s2.winRate },
      };
    } catch {
      throw new ServiceUnavailableException('ML service is unavailable. Make sure it is running on port 8000.');
    }
  }
}
