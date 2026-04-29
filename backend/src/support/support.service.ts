import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository } from 'typeorm';
import { ObjectId } from 'mongodb';
import { UserRole } from '../user/User.entity';
import { UserService } from '../user/user.service';
import { CreateSupportTicketDto } from './dto/create-ticket.dto';
import { AddSupportMessageDto } from './dto/add-message.dto';
import { SupportTicket, SupportTicketMessage, SupportTicketStatus } from './support-ticket.entity';
import { SupportRealtimeService } from './support-realtime.service';
import { AiService } from '../ai/ai.service';

type Requester = {
  sub: string;
  email?: string;
  role?: UserRole | 'ADMIN' | 'USER';
};

@Injectable()
export class SupportService {
  constructor(
    @InjectRepository(SupportTicket)
    private readonly ticketRepo: MongoRepository<SupportTicket>,
    private readonly userService: UserService,
    private readonly realtime: SupportRealtimeService,
    private readonly aiService: AiService,
  ) { }

  private isAdmin(requester: Requester): boolean {
    return String(requester?.role) === UserRole.ADMIN;
  }

  private async loadUserSafe(userId: string) {
    try {
      return await this.userService.findById(userId);
    } catch {
      return null;
    }
  }

  private buildDisplayName(u?: { firstname?: string; lastname?: string; email?: string } | null): string {
    const full = `${u?.firstname || ''} ${u?.lastname || ''}`.trim();
    return full || u?.email || 'User';
  }

  async createTicket(dto: CreateSupportTicketDto, requester: Requester): Promise<SupportTicket> {
    const me = await this.loadUserSafe(requester.sub);
    const createdAt = new Date().toISOString();

    const ticket = new SupportTicket();
    ticket.subject = dto.subject.trim();
    ticket.contactEmail = (dto.contactEmail || me?.email || requester.email || '').trim();
    ticket.createdById = requester.sub;
    ticket.createdByName = this.buildDisplayName(me);
    ticket.createdByAvatarUrl = me?.profilePicture || undefined;
    ticket.status = SupportTicketStatus.OPEN;
    ticket.assignedAdminId = null;
    ticket.assignedAdminName = null;
    ticket.assignedAdminAvatarUrl = null;
    ticket.assignedAt = null;

    const firstMessage: SupportTicketMessage = {
      senderRole: 'USER',
      senderId: requester.sub,
      senderName: ticket.createdByName,
      senderAvatarUrl: ticket.createdByAvatarUrl || undefined,
      message: dto.message.trim(),
      createdAt,
    };

    ticket.messages = [firstMessage];
    ticket.createdAt = createdAt;
    ticket.updatedAt = createdAt;
    ticket.lastMessageAt = createdAt;

    const saved = await this.ticketRepo.save(ticket as any);
    this.realtime.emitTicketUpdated(saved);
    this.realtime.emitNewIncomingTicket(saved);

    // Fire-and-forget AI triage — never blocks the user response
    this.runTriageAsync(saved);

    return saved;
  }

private runTriageAsync(ticket: SupportTicket): void {
    if (!Array.isArray(ticket.messages) || ticket.messages.length === 0) {
      console.warn('[SupportService] No messages to triage');
      return;
    }

    const messageContext = ticket.messages.map((msg) => ({
      senderRole: msg.senderRole,
      senderName: msg.senderName,
      message: msg.message,
    }));

    this.aiService
      .triageTicket(ticket.subject, messageContext)
      .then(async (triage) => {
        const updated = await this.ticketRepo.findOne({ where: { _id: ticket._id } } as any);
        if (!updated) return;
        updated.triageCategory = triage.category;
        updated.triageSuggestedReply = triage.suggestedReply;
        await this.ticketRepo.save(updated as any);
        this.realtime.emitTicketUpdated(updated);
      })
      .catch((err: Error) => {
        console.warn('[SupportService] Triage async failed:', err?.message);
      });
  }

  async listMyTickets(requester: Requester): Promise<SupportTicket[]> {
    return this.ticketRepo.find({
      where: { createdById: requester.sub },
      order: { updatedAt: 'DESC' as any },
    } as any);
  }

  async listIncomingTickets(requester: Requester): Promise<SupportTicket[]> {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }
    // Incoming = tickets created by others. Includes unassigned or assigned.
    const all = await this.ticketRepo.find({
      where: {},
      order: { updatedAt: 'DESC' as any },
    } as any);
    return all.filter((t) => String(t.createdById) !== String(requester.sub));
  }

  async getTicket(id: string, requester: Requester): Promise<SupportTicket> {
    if (!ObjectId.isValid(id)) {
      throw new NotFoundException('Invalid ticket ID');
    }
    const ticket = await this.ticketRepo.findOne({ where: { _id: new ObjectId(id) } } as any);
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    if (this.isAdmin(requester)) return ticket;
    if (String(ticket.createdById) !== String(requester.sub)) {
      throw new ForbiddenException('Access denied');
    }
    return ticket;
  }

  async addMessage(id: string, dto: AddSupportMessageDto, requester: Requester): Promise<SupportTicket> {
    const ticket = await this.getTicket(id, requester);
    if (ticket.status === SupportTicketStatus.CLOSED) {
      throw new ConflictException('Ticket is closed');
    }

    const now = new Date().toISOString();
    const isAdmin = this.isAdmin(requester);
    const me = await this.loadUserSafe(requester.sub);

    // For admins: prevent stepping on another admin's claimed ticket.
    if (isAdmin && ticket.assignedAdminId && String(ticket.assignedAdminId) !== String(requester.sub)) {
      throw new ForbiddenException('Ticket is claimed by another admin');
    }

    // Smooth behavior: if admin replies on unclaimed ticket, auto-claim.
    if (isAdmin && !ticket.assignedAdminId) {
      ticket.assignedAdminId = requester.sub;
      ticket.assignedAdminName = this.buildDisplayName(me);
      ticket.assignedAdminAvatarUrl = me?.profilePicture || null;
      ticket.assignedAt = now;
      ticket.status = SupportTicketStatus.IN_PROGRESS;
    }

    const message: SupportTicketMessage = {
      senderRole: isAdmin ? 'ADMIN' : 'USER',
      senderId: requester.sub,
      senderName: this.buildDisplayName(me),
      senderAvatarUrl: me?.profilePicture || undefined,
      message: dto.message.trim(),
      createdAt: now,
    };

    ticket.messages = Array.isArray(ticket.messages) ? ticket.messages : [];
    ticket.messages.push(message);
    ticket.updatedAt = now;
    ticket.lastMessageAt = now;

    const saved = await this.ticketRepo.save(ticket as any);
    this.realtime.emitTicketUpdated(saved);

    // Re-triage with updated conversation context
    this.runTriageAsync(saved);

    return saved;
  }

  async claimTicket(id: string, requester: Requester): Promise<SupportTicket> {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }
    const ticket = await this.getTicket(id, requester);
    const now = new Date().toISOString();
    const me = await this.loadUserSafe(requester.sub);

    if (ticket.assignedAdminId && String(ticket.assignedAdminId) !== String(requester.sub)) {
      throw new ConflictException('Ticket already claimed');
    }

    ticket.assignedAdminId = requester.sub;
    ticket.assignedAdminName = this.buildDisplayName(me);
    ticket.assignedAdminAvatarUrl = me?.profilePicture || null;
    ticket.assignedAt = ticket.assignedAt || now;
    if (ticket.status === SupportTicketStatus.OPEN) ticket.status = SupportTicketStatus.IN_PROGRESS;
    ticket.updatedAt = now;
    const saved = await this.ticketRepo.save(ticket as any);
    this.realtime.emitTicketUpdated(saved);
    return saved;
  }

  async releaseTicket(id: string, requester: Requester): Promise<SupportTicket> {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }
    const ticket = await this.getTicket(id, requester);
    const now = new Date().toISOString();

    if (!ticket.assignedAdminId) return ticket;
    if (String(ticket.assignedAdminId) !== String(requester.sub)) {
      throw new ForbiddenException('Only the claiming admin can release this ticket');
    }

    ticket.assignedAdminId = null;
    ticket.assignedAdminName = null;
    ticket.assignedAdminAvatarUrl = null;
    ticket.assignedAt = null;
    if (ticket.status === SupportTicketStatus.IN_PROGRESS) ticket.status = SupportTicketStatus.OPEN;
    ticket.updatedAt = now;
    const saved = await this.ticketRepo.save(ticket as any);
    this.realtime.emitTicketUpdated(saved);
    return saved;
  }

  async closeTicket(id: string, requester: Requester): Promise<SupportTicket> {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }
    const ticket = await this.getTicket(id, requester);
    const now = new Date().toISOString();

    const isAdmin = this.isAdmin(requester);

    // For admins: don't allow closing someone else's claimed ticket.
    if (isAdmin && ticket.assignedAdminId && String(ticket.assignedAdminId) !== String(requester.sub)) {
      throw new ForbiddenException('Ticket is claimed by another admin');
    }

    if (ticket.status === SupportTicketStatus.CLOSED) return ticket;

    ticket.status = SupportTicketStatus.CLOSED;
    ticket.updatedAt = now;
    const saved = await this.ticketRepo.save(ticket as any);
    this.realtime.emitTicketUpdated(saved);
    return saved;
  }

  async reopenTicket(id: string, requester: Requester): Promise<SupportTicket> {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }
    const ticket = await this.getTicket(id, requester);
    const now = new Date().toISOString();

    const isAdmin = this.isAdmin(requester);

    // For admins: don't allow reopening someone else's claimed ticket.
    if (isAdmin && ticket.assignedAdminId && String(ticket.assignedAdminId) !== String(requester.sub)) {
      throw new ForbiddenException('Ticket is claimed by another admin');
    }

    if (ticket.status !== SupportTicketStatus.CLOSED) return ticket;

    // If the ticket is claimed, it goes back to IN_PROGRESS, otherwise OPEN.
    ticket.status = ticket.assignedAdminId ? SupportTicketStatus.IN_PROGRESS : SupportTicketStatus.OPEN;
    ticket.updatedAt = now;
    const saved = await this.ticketRepo.save(ticket as any);
    this.realtime.emitTicketUpdated(saved);
    return saved;
  }

  async retriageTicket(id: string, requester: Requester): Promise<SupportTicket> {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }
    const ticket = await this.getTicket(id, requester);

    if (!Array.isArray(ticket.messages) || ticket.messages.length === 0) {
      throw new ConflictException('Ticket has no messages to triage');
    }

    const messageContext = ticket.messages.map((msg) => ({
      senderRole: msg.senderRole,
      senderName: msg.senderName,
      message: msg.message,
    }));

    const triage = await this.aiService.triageTicket(ticket.subject, messageContext);
    ticket.triageCategory = triage.category;
    ticket.triageSuggestedReply = triage.suggestedReply;
    ticket.updatedAt = new Date().toISOString();
    const saved = await this.ticketRepo.save(ticket as any);
    this.realtime.emitTicketUpdated(saved);
    return saved;
  }
}
