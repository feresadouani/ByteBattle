import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository, Repository } from 'typeorm';
import { User } from '../user/User.entity';
import { Challenge } from '../challenge/challenge.entity';
import { Competition, CompetitionMode, CompetitionStatus, GradingType } from '../competition/competition.entity';
import { SupportTicket, SupportTicketStatus } from '../support/support-ticket.entity';
import { Quiz } from '../quiz/quiz.entity';
import { QuizResult } from '../quiz/quiz-result.entity';
import { Game } from '../matchmaking/game.entity';

export interface AdminStats {
  users: number;
  challenges: number;
  competitions: number;
  supportTickets: number;
  supportOpen: number;
  supportClosed: number;
}

export interface RecentUser {
  _id: string;
  firstname?: string;
  lastname?: string;
  email: string;
  role?: string;
  active?: boolean;
  createdAt?: string;
}

export interface RecentTicket {
  _id: string;
  subject: string;
  status: string;
  createdByName: string;
  contactEmail?: string;
  createdAt: string;
  updatedAt?: string;
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: MongoRepository<User>,
    @InjectRepository(Challenge)
    private readonly challengeRepo: Repository<Challenge>,
    @InjectRepository(Competition)
    private readonly competitionRepo: Repository<Competition>,
    @InjectRepository(SupportTicket)
    private readonly ticketRepo: MongoRepository<SupportTicket>,
    @InjectRepository(Quiz)
    private readonly quizRepo: MongoRepository<Quiz>,
    @InjectRepository(QuizResult)
    private readonly quizResultRepo: MongoRepository<QuizResult>,
    @InjectRepository(Game)
    private readonly gameRepo: MongoRepository<Game>,
  ) {}

  async getStats(): Promise<AdminStats> {
    const [users, challenges, competitions, tickets, openTickets, closedTickets] = await Promise.all([
      this.userRepo.count(),
      this.challengeRepo.count(),
      this.competitionRepo.count(),
      this.ticketRepo.count(),
      this.ticketRepo.count({ where: { status: SupportTicketStatus.OPEN } as any }),
      this.ticketRepo.count({ where: { status: SupportTicketStatus.CLOSED } as any }),
    ]);
    return {
      users,
      challenges,
      competitions,
      supportTickets: tickets,
      supportOpen: openTickets,
      supportClosed: closedTickets,
    };
  }

  async getRecentUsers(limit = 8): Promise<RecentUser[]> {
    const list = await this.userRepo.find({
      order: { _id: 'DESC' as any },
      take: limit,
    } as any);
    return list.map((u) => ({
      _id: String(u._id),
      firstname: u.firstname,
      lastname: u.lastname,
      email: u.email,
      role: u.role,
      active: u.active,
    }));
  }

  async getRecentTickets(limit = 8): Promise<RecentTicket[]> {
    const list = await this.ticketRepo.find({
      order: { updatedAt: 'DESC' as any },
      take: limit,
    } as any);
    return list.map((t) => ({
      _id: String(t._id),
      subject: t.subject,
      status: t.status,
      createdByName: t.createdByName,
      contactEmail: t.contactEmail,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));
  }

  async getPendingReviews(): Promise<Competition[]> {
    return this.competitionRepo.find({
      where: {
        mode: CompetitionMode.HACKATHON,
        status: CompetitionStatus.IN_PROGRESS,
        gradingType: { $in: [GradingType.MANUAL, GradingType.HYBRID] } as any,
      } as any,
      order: { createdAt: 'DESC' as any },
    } as any);
  }

  async getLanguageStats() {
    // Matches wins per language
    const matchWins = await this.gameRepo.aggregate([
      { $match: { 'result.winnerId': { $exists: true, $ne: null } } },
      { $group: { _id: '$settings.language', wins: { $sum: 1 } } },
    ]).toArray();

    // Quiz scores per language
    // Since quiz results don't store language, we need a lookup to quizzes collection
    const quizStats = await this.quizResultRepo.aggregate([
      {
        $lookup: {
          from: 'quizzes',
          localField: 'quizId',
          foreignField: '_id', // assuming foreign string to string or objectid matching is handled or needs $toObjectId
          as: 'quizData',
        },
      },
      { $unwind: '$quizData' },
      {
        $group: {
          _id: '$quizData.language',
          averageScore: { $avg: '$score' },
          totalAttempts: { $sum: 1 },
        },
      },
    ]).toArray();
    
    // In case the lookup fails due to string vs objectid mismatch, let's also do it manually just in case
    // if the pipeline returns empty but there are quiz results.
    let finalQuizStats = quizStats;
    if (finalQuizStats.length === 0) {
      const allResults = await this.quizResultRepo.find();
      if (allResults.length > 0) {
        const quizzes = await this.quizRepo.find();
        const quizMap = {};
        quizzes.forEach(q => quizMap[String(q._id)] = q.language);
        
        const manualStats = {};
        allResults.forEach(r => {
          const lang = quizMap[String(r.quizId)];
          if (lang) {
            if (!manualStats[lang]) manualStats[lang] = { sum: 0, count: 0 };
            manualStats[lang].sum += r.score || 0;
            manualStats[lang].count += 1;
          }
        });
        
        finalQuizStats = Object.keys(manualStats).map(lang => ({
          _id: lang,
          averageScore: manualStats[lang].sum / manualStats[lang].count,
          totalAttempts: manualStats[lang].count
        }));
      }
    }

    return {
      matchWins: matchWins.map(m => ({ language: m._id || 'unknown', wins: m.wins })),
      quizScores: finalQuizStats.map(q => ({ language: q._id || 'unknown', averageScore: Math.round(q.averageScore || 0), attempts: q.totalAttempts })),
    };
  }
}
