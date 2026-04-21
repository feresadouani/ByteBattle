import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { CompetitionService } from './competition.service';
import { Competition, CompetitionStatus } from './competition.entity';
import { User } from '../user/User.entity';
import { Game } from '../matchmaking/game.entity';
import { Language } from '../language/language.entity';
import { AiService } from '../ai/ai.service';
import { CodeRunnerService } from '../code-runner/code-runner.service';
import { BadgeService } from '../badge/badge.service';
import { RankService } from '../rank/rank.service';
import { UserService } from '../user/user.service';

describe('CompetitionService', () => {
  let service: CompetitionService;

  let competitionRepository: {
    findOne: jest.Mock;
    save: jest.Mock;
  };

  beforeEach(async () => {
    competitionRepository = {
      findOne: jest.fn(),
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompetitionService,
        { provide: getRepositoryToken(Competition), useValue: competitionRepository },
        { provide: getRepositoryToken(User), useValue: { findOne: jest.fn(), save: jest.fn() } },
        { provide: getRepositoryToken(Game), useValue: { findOne: jest.fn(), save: jest.fn() } },
        { provide: getRepositoryToken(Language), useValue: { findOne: jest.fn() } },
        { provide: AiService, useValue: {} },
        { provide: CodeRunnerService, useValue: {} },
        {
          provide: BadgeService,
          useValue: {
            ensureBadgeDefinition: jest.fn(),
            awardBadgeToUser: jest.fn(),
            evaluateAndAwardSmartBadges: jest.fn(),
          },
        },
        { provide: RankService, useValue: { findAll: jest.fn() } },
        { provide: UserService, useValue: {} },
      ],
    }).compile();

    service = module.get<CompetitionService>(CompetitionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('joinByCode', () => {
    it('throws NotFoundException when join code does not exist', async () => {
      competitionRepository.findOne.mockResolvedValue(null);

      await expect(service.joinByCode('user-1', '1234')).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when lobby is full', async () => {
      competitionRepository.findOne.mockResolvedValue({
        joinCode: '1234',
        status: CompetitionStatus.WAITING,
        participants: ['u1', 'u2'],
        maxParticipants: 2,
      });

      await expect(service.joinByCode('u3', '1234')).rejects.toThrow(BadRequestException);
    });

    it('adds participant and initializes readiness to false', async () => {
      const competition = {
        joinCode: '1234',
        status: CompetitionStatus.WAITING,
        participants: ['host'],
        maxParticipants: 2,
        participantReady: { host: false },
      };

      competitionRepository.findOne.mockResolvedValue(competition);
      competitionRepository.save.mockImplementation(async (c) => c);

      const result = await service.joinByCode('u2', '1234');

      expect(result.participants).toEqual(['host', 'u2']);
      expect(result.participantReady!.u2).toBe(false);
      expect(competitionRepository.save).toHaveBeenCalledWith(competition);
    });
  });

  describe('getCompetition', () => {
    it('throws BadRequestException for invalid competition id', async () => {
      await expect(service.getCompetition('not-an-object-id')).rejects.toThrow(BadRequestException);
    });

    it('loads competition by ObjectId', async () => {
      const id = new ObjectId().toString();
      const competition = { _id: new ObjectId(id), participants: [] };
      competitionRepository.findOne.mockResolvedValue(competition);

      const result = await service.getCompetition(id);

      expect(result).toEqual(competition);
      expect(competitionRepository.findOne).toHaveBeenCalled();
    });
  });

  describe('startCompetition', () => {
    it('throws ForbiddenException when non-host tries to start', async () => {
      jest.spyOn(service, 'getCompetition').mockResolvedValue({
        hostId: 'host-id',
        status: CompetitionStatus.WAITING,
        participants: ['host-id', 'user-2'],
        participantReady: { 'host-id': true, 'user-2': true },
      } as any);

      await expect(service.startCompetition('comp-id', 'user-2')).rejects.toThrow(ForbiddenException);
    });
  });
});

