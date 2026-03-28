import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository, Repository } from 'typeorm';
import { User } from '../user/User.entity';
import { Challenge } from '../challenge/challenge.entity';
import { Competition, CompetitionMode, CompetitionStatus, GradingType } from '../competition/competition.entity';
import { SupportTicket, SupportTicketStatus } from '../support/support-ticket.entity';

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
}
