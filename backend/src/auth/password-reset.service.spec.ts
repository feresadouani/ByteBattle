import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PasswordResetService } from './password-reset.service';
import { PasswordResetToken } from './password-reset-token.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ObjectId } from 'mongodb';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let mockRepository: any;

  beforeEach(async () => {
    mockRepository = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        {
          provide: getRepositoryToken(PasswordResetToken),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<PasswordResetService>(PasswordResetService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateVerificationCode', () => {
    it('should generate a 6-character code', () => {
      const code = service.generateVerificationCode();
      expect(code).toHaveLength(6);
      expect(/^[A-F0-9]{6}$/.test(code)).toBe(true);
    });

    it('should generate different codes each time', () => {
      const code1 = service.generateVerificationCode();
      const code2 = service.generateVerificationCode();
      expect(code1).not.toEqual(code2);
    });
  });

  describe('hashCode', () => {
    it('should hash the code consistently', () => {
      const code = 'ABC123';
      const hash1 = service.hashCode(code);
      const hash2 = service.hashCode(code);
      expect(hash1).toEqual(hash2);
    });

    it('should produce different hashes for different codes', () => {
      const hash1 = service.hashCode('ABC123');
      const hash2 = service.hashCode('DEF456');
      expect(hash1).not.toEqual(hash2);
    });
  });

  describe('createVerificationToken', () => {
    it('should create and store a verification token', async () => {
      const userId = '507f1f77bcf86cd799439011';
      const email = 'test@example.com';
      const mockToken = {
        _id: new ObjectId(),
        userId: new ObjectId(userId),
        email,
        verificationCode: '',
        isUsed: false,
        createdAt: new Date(),
        expiresAt: new Date(),
        attemptCount: 0,
      };

      mockRepository.updateMany.mockResolvedValue({});
      mockRepository.create.mockReturnValue(mockToken);
      mockRepository.save.mockResolvedValue(mockToken);

      const code = await service.createVerificationToken(userId, email);

      expect(code).toHaveLength(6);
      expect(mockRepository.updateMany).toHaveBeenCalled();
      expect(mockRepository.create).toHaveBeenCalled();
      expect(mockRepository.save).toHaveBeenCalled();
    });

    it('should invalidate existing tokens for the user', async () => {
      const userId = '507f1f77bcf86cd799439011';
      const email = 'test@example.com';

      mockRepository.updateMany.mockResolvedValue({});
      mockRepository.create.mockReturnValue({});
      mockRepository.save.mockResolvedValue({});

      await service.createVerificationToken(userId, email);

      expect(mockRepository.updateMany).toHaveBeenCalledWith(
        { userId: new ObjectId(userId), isUsed: false },
        expect.any(Object)
      );
    });
  });

  describe('verifyCode', () => {
    it('should verify valid code successfully', async () => {
      const userId = '507f1f77bcf86cd799439011';
      const email = 'test@example.com';
      const code = 'ABC123';
      const hashedCode = service.hashCode(code);

      const mockToken = {
        _id: new ObjectId(),
        userId: new ObjectId(userId),
        email,
        verificationCode: hashedCode,
        isUsed: false,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 600000), // 10 minutes from now
        attemptCount: 0,
        save: jest.fn(),
      };

      mockRepository.findOne.mockResolvedValue(mockToken);

      const result = await service.verifyCode(userId, email, code);
      expect(result).toBe(true);
      expect(mockToken.isUsed).toBe(true);
    });

    it('should reject invalid code', async () => {
      const userId = '507f1f77bcf86cd799439011';
      const email = 'test@example.com';
      const validCode = 'ABC123';
      const invalidCode = 'WRONG123';
      const hashedCode = service.hashCode(validCode);

      const mockToken = {
        _id: new ObjectId(),
        userId: new ObjectId(userId),
        email,
        verificationCode: hashedCode,
        isUsed: false,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 600000),
        attemptCount: 0,
        lastAttemptAt: null,
        save: jest.fn(),
      };

      mockRepository.findOne.mockResolvedValue(mockToken);

      const result = await service.verifyCode(userId, email, invalidCode);
      expect(result).toBe(false);
      expect(mockToken.attemptCount).toBe(1);
    });

    it('should reject expired code', async () => {
      const userId = '507f1f77bcf86cd799439011';
      const email = 'test@example.com';
      const code = 'ABC123';

      const mockToken = {
        userId: new ObjectId(userId),
        email,
        verificationCode: service.hashCode(code),
        isUsed: false,
        expiresAt: new Date(Date.now() - 1000), // Expired
        attemptCount: 0,
      };

      mockRepository.findOne.mockResolvedValue(mockToken);

      await expect(service.verifyCode(userId, email, code)).rejects.toThrow(
        BadRequestException
      );
    });

    it('should throw error if no token found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(
        service.verifyCode('507f1f77bcf86cd799439011', 'test@example.com', 'ABC123')
      ).rejects.toThrow(NotFoundException);
    });

    it('should rate limit after max attempts', async () => {
      const userId = '507f1f77bcf86cd799439011';
      const email = 'test@example.com';
      const validCode = 'ABC123';
      const invalidCode = 'WRONG123';

      const mockToken = {
        userId: new ObjectId(userId),
        email,
        verificationCode: service.hashCode(validCode),
        isUsed: false,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 600000),
        attemptCount: 5, // Already at max
        lastAttemptAt: new Date(Date.now() - 60000), // 1 minute ago
        save: jest.fn(),
      };

      mockRepository.findOne.mockResolvedValue(mockToken);

      await expect(service.verifyCode(userId, email, invalidCode)).rejects.toThrow(
        BadRequestException
      );
    });
  });

  describe('cleanupExpiredTokens', () => {
    it('should delete expired tokens', async () => {
      mockRepository.deleteMany.mockResolvedValue({ deletedCount: 5 });

      const result = await service.cleanupExpiredTokens();
      expect(result).toBe(5);
      expect(mockRepository.deleteMany).toHaveBeenCalled();
    });
  });

  describe('getTokenInfo', () => {
    it('should return token info', async () => {
      const userId = '507f1f77bcf86cd799439011';
      const email = 'test@example.com';

      const mockToken = {
        userId: new ObjectId(userId),
        email,
        createdAt: new Date(),
        expiresAt: new Date(),
        isUsed: false,
        attemptCount: 2,
        lastAttemptAt: new Date(),
      };

      mockRepository.findOne.mockResolvedValue(mockToken);

      const info = await service.getTokenInfo(userId, email);
      expect(info).toEqual({
        createdAt: mockToken.createdAt,
        expiresAt: mockToken.expiresAt,
        isUsed: mockToken.isUsed,
        attemptCount: mockToken.attemptCount,
        lastAttemptAt: mockToken.lastAttemptAt,
      });
    });

    it('should return null if token not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const info = await service.getTokenInfo('507f1f77bcf86cd799439011', 'test@example.com');
      expect(info).toBeNull();
    });
  });
});
