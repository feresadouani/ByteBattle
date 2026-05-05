import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { SupportService } from './support.service';
import { SupportTicket, SupportTicketStatus } from './support-ticket.entity';
import { UserService } from '../user/user.service';
import { SupportRealtimeService } from './support-realtime.service';
import { UserRole } from '../user/User.entity';
import { AiService } from '../ai/ai.service';

describe('SupportService', () => {
  let service: SupportService;
  let ticketRepo: {
    save: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
  };
  let userService: {
    findById: jest.Mock;
  };
  let realtime: {
    emitTicketUpdated: jest.Mock;
    emitNewIncomingTicket: jest.Mock;
  };
  let aiService: {
    triageTicket: jest.Mock;
  };

  beforeEach(async () => {
    ticketRepo = {
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
    };
    userService = {
      findById: jest.fn(),
    };
    realtime = {
      emitTicketUpdated: jest.fn(),
      emitNewIncomingTicket: jest.fn(),
    };
    aiService = {
      triageTicket: jest.fn().mockResolvedValue({ category: 'general', suggestedReply: '' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupportService,
        { provide: getRepositoryToken(SupportTicket), useValue: ticketRepo },
        { provide: UserService, useValue: userService },
        { provide: SupportRealtimeService, useValue: realtime },
        { provide: AiService, useValue: aiService },
      ],
    }).compile();

    service = module.get<SupportService>(SupportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createTicket', () => {
    it('creates ticket and emits realtime updates', async () => {
      userService.findById.mockResolvedValue({
        firstname: 'Ada',
        lastname: 'Lovelace',
        email: 'ada@loc.dev',
        profilePicture: '/public/img/ada.png',
      });
      ticketRepo.save.mockImplementation(async (t) => t);

      const result = await service.createTicket(
        { subject: ' Login issue ', message: ' Cannot sign in ', contactEmail: '' } as any,
        { sub: 'user-1', role: UserRole.USER, email: 'fallback@loc.dev' },
      );

      expect(result.subject).toBe('Login issue');
      expect(result.messages).toHaveLength(1);
      expect(result.messages[0].message).toBe('Cannot sign in');
      expect(realtime.emitTicketUpdated).toHaveBeenCalledTimes(1);
      expect(realtime.emitNewIncomingTicket).toHaveBeenCalledTimes(1);
    });
  });

  describe('listIncomingTickets', () => {
    it('throws ForbiddenException for non-admin requester', async () => {
      await expect(
        service.listIncomingTickets({ sub: 'u1', role: UserRole.USER }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getTicket', () => {
    it('throws NotFoundException for invalid id', async () => {
      await expect(service.getTicket('invalid-id', { sub: 'u1', role: UserRole.USER })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws ForbiddenException when user accesses another user ticket', async () => {
      const id = new ObjectId().toString();
      ticketRepo.findOne.mockResolvedValue({ createdById: 'owner-1' });

      await expect(service.getTicket(id, { sub: 'other-user', role: UserRole.USER })).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('addMessage', () => {
    it('auto-claims unassigned ticket when admin sends message', async () => {
      const id = new ObjectId().toString();
      const ticket = {
        _id: id,
        createdById: 'user-1',
        status: SupportTicketStatus.OPEN,
        assignedAdminId: null,
        messages: [],
      };

      ticketRepo.findOne.mockResolvedValue(ticket);
      userService.findById.mockResolvedValue({
        firstname: 'Admin',
        lastname: 'One',
        profilePicture: '/public/img/admin.png',
      });
      ticketRepo.save.mockImplementation(async (t) => t);

      const result = await service.addMessage(
        id,
        { message: ' We are checking this. ' } as any,
        { sub: 'admin-1', role: UserRole.ADMIN },
      );

      expect(result.assignedAdminId).toBe('admin-1');
      expect(result.status).toBe(SupportTicketStatus.IN_PROGRESS);
      expect(result.messages).toHaveLength(1);
      expect(result.messages[0].senderRole).toBe('ADMIN');
    });

    it('throws ConflictException when ticket is closed', async () => {
      const id = new ObjectId().toString();
      ticketRepo.findOne.mockResolvedValue({
        _id: id,
        createdById: 'user-1',
        status: SupportTicketStatus.CLOSED,
      });

      await expect(
        service.addMessage(id, { message: 'still here' } as any, { sub: 'user-1', role: UserRole.USER }),
      ).rejects.toThrow(ConflictException);
    });
  });
});

