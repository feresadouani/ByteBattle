import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserService } from './user.service';
import { User } from './User.entity';
import { Language } from '../language/language.entity';
import { Rank } from '../rank/rank.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ObjectId } from 'mongodb';

describe('UserService', () => {
  let service: UserService;
  let userRepository: {
    save: jest.Mock;
    findOne: jest.Mock;
    updateMany: jest.Mock;
  };
  let languageRepository: {
    findOne: jest.Mock;
  };
  let rankRepository: {
    findOne: jest.Mock;
  };

  beforeEach(async () => {
    userRepository = {
      save: jest.fn(),
      findOne: jest.fn(),
      updateMany: jest.fn(),
    };
    languageRepository = {
      findOne: jest.fn(),
    };
    rankRepository = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: getRepositoryToken(User), useValue: userRepository },
        { provide: getRepositoryToken(Language), useValue: languageRepository },
        { provide: getRepositoryToken(Rank), useValue: rankRepository },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('addRankToUser', () => {
    it('adds a rank and removes existing rank in same language', async () => {
      const userId = new ObjectId().toString();
      const languageId = new ObjectId().toString();
      const rankId = new ObjectId().toString();

      const existingUser = {
        _id: new ObjectId(userId),
        email: 'dev@test.com',
        ranks: [
          {
            languageId,
            languageName: 'TypeScript',
            rankId: new ObjectId().toString(),
            rankName: 'Bronze',
            rank_order: 1,
            current_points: 10,
          },
        ],
      };

      const language = {
        _id: new ObjectId(languageId),
        name: 'ts',
        displayName: 'TypeScript',
      };
      const rank = {
        _id: new ObjectId(rankId),
        name_rank: 'Silver',
        rank_order: 2,
      };

      jest.spyOn(service, 'findById').mockResolvedValue(existingUser as any);
      languageRepository.findOne.mockResolvedValue(language);
      rankRepository.findOne.mockResolvedValue(rank);
      userRepository.save.mockImplementation(async (u) => u);

      const result = await service.addRankToUser(userId, languageId, rankId, 120);

      expect(userRepository.save).toHaveBeenCalledTimes(1);
      expect(result.ranks).toHaveLength(1);
      expect(result.ranks![0]).toMatchObject({
        languageId,
        languageName: 'TypeScript',
        rankId,
        rankName: 'Silver',
        rank_order: 2,
        rank_points: 120,
        current_points: 0,
      });
    });

    it('throws BadRequestException when userId is invalid', async () => {
      await expect(
        service.addRankToUser('invalid-id', new ObjectId().toString(), new ObjectId().toString()),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when language does not exist', async () => {
      const userId = new ObjectId().toString();
      const languageId = new ObjectId().toString();
      const rankId = new ObjectId().toString();

      jest.spyOn(service, 'findById').mockResolvedValue({ _id: new ObjectId(userId), ranks: [] } as any);
      languageRepository.findOne.mockResolvedValue(null);

      await expect(service.addRankToUser(userId, languageId, rankId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('removeRankFromUser', () => {
    it('removes only requested language rank and persists user', async () => {
      const userId = new ObjectId().toString();
      const languageId1 = new ObjectId().toString();
      const languageId2 = new ObjectId().toString();

      const user = {
        _id: new ObjectId(userId),
        ranks: [
          { languageId: languageId1, rankId: new ObjectId().toString() },
          { languageId: languageId2, rankId: new ObjectId().toString() },
        ],
      };

      jest.spyOn(service, 'findById').mockResolvedValue(user as any);
      userRepository.save.mockImplementation(async (u) => u);

      const result = await service.removeRankFromUser(userId, languageId1);

      expect(result.ranks).toHaveLength(1);
      expect(result.ranks![0].languageId).toBe(languageId2);
      expect(userRepository.save).toHaveBeenCalledWith(user);
    });
  });

  describe('syncRankPropertiesAcrossUsers', () => {
    it('calls updateMany with correct arrayFilters for denormalized rank fields', async () => {
      const rankId = new ObjectId().toString();

      await service.syncRankPropertiesAcrossUsers(rankId, {
        name_rank: 'Platinum',
        rank_order: 4,
        rank_points: 300,
      });

      expect(userRepository.updateMany).toHaveBeenCalledWith(
        { 'ranks.rankId': rankId },
        {
          $set: {
            'ranks.$[elem].rankName': 'Platinum',
            'ranks.$[elem].rank_order': 4,
            'ranks.$[elem].rank_points': 300,
          },
        },
        { arrayFilters: [{ 'elem.rankId': rankId }] },
      );
    });

    it('returns early when no rank fields are provided', async () => {
      const rankId = new ObjectId().toString();

      await service.syncRankPropertiesAcrossUsers(rankId, {});

      expect(userRepository.updateMany).not.toHaveBeenCalled();
    });
  });
});
