import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { UserService } from '../user/user.service';
import { EmailService } from './email.service';
import { PasswordResetService } from './password-reset.service';
import { BadgeService } from '../badge/badge.service';
import { Response } from 'express';

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    findById: jest.Mock;
  };

  beforeEach(async () => {
    userService = {
      findById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: JwtService, useValue: { sign: jest.fn(), verify: jest.fn() } },
        { provide: EmailService, useValue: {} },
        { provide: PasswordResetService, useValue: {} },
        { provide: BadgeService, useValue: {} },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getProfile', () => {
    it('returns null when user does not exist', async () => {
      userService.findById.mockResolvedValue(null);

      const result = await service.getProfile('missing-user-id');

      expect(result).toBeNull();
    });

    it('returns profile without sensitive fields', async () => {
      userService.findById.mockResolvedValue({
        _id: 'user-id-1',
        email: 'dev@loc.dev',
        firstname: 'Dev',
        password: 'hashed-password',
        twoFactorBackupCodes: ['ABC1234'],
      });

      const result = await service.getProfile('user-id-1');

      expect(result).toEqual({
        _id: 'user-id-1',
        email: 'dev@loc.dev',
        firstname: 'Dev',
      });
    });
  });

  describe('logout', () => {
    it('clears access token cookie and sends success message', async () => {
      const send = jest.fn();
      const status = jest.fn().mockReturnValue({ send });
      const res = {
        clearCookie: jest.fn(),
        status,
      } as unknown as Response;

      await service.logout(res);

      expect((res as any).clearCookie).toHaveBeenCalledWith(
        'access_token',
        expect.objectContaining({
          httpOnly: true,
          path: '/',
        }),
      );
      expect(status).toHaveBeenCalledWith(200);
      expect(send).toHaveBeenCalledWith({ message: 'Logged out successfully' });
    });
  });
});
