import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { UserService } from '../user/user.service';
import { EmailService } from './email.service';
import { PasswordResetService } from './password-reset.service';
import { BadgeService } from '../badge/badge.service';
import { Response } from 'express';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    findById: jest.Mock;
    findByEmail: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(async () => {
    userService = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
    };
    jwtService = { signAsync: jest.fn().mockResolvedValue('token') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: JwtService, useValue: jwtService },
        { provide: EmailService, useValue: {} },
        { provide: PasswordResetService, useValue: {} },
        { provide: BadgeService, useValue: {} },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    (bcrypt.compare as jest.Mock).mockReset();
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

  describe('login / validateUser with disabled accounts', () => {
    it('rejects login when account is disabled', async () => {
      userService.findByEmail.mockResolvedValue({
        _id: 'user-disabled',
        email: 'disabled@loc.dev',
        password: 'hashed',
        active: false,
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const send = jest.fn();
      const status = jest.fn().mockReturnValue({ send });
      const res = { status, send, cookie: jest.fn() } as unknown as Response;

      await service.login({ email: 'disabled@loc.dev', password: 'secret' }, res);

      expect(status).toHaveBeenCalledWith(401);
      expect(send).toHaveBeenCalledWith('Account is disabled. Please contact support.');
      expect((res as any).cookie).not.toHaveBeenCalled();
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('allows login when account is active and password is valid', async () => {
      userService.findByEmail.mockResolvedValue({
        _id: 'user-active',
        email: 'active@loc.dev',
        password: 'hashed',
        active: true,
        role: 'USER',
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const send = jest.fn();
      const status = jest.fn().mockReturnValue({ send });
      const res = { status, send, cookie: jest.fn() } as unknown as Response;

      await service.login({ email: 'active@loc.dev', password: 'secret' }, res);

      expect((res as any).cookie).toHaveBeenCalledWith(
        'access_token',
        'token',
        expect.objectContaining({ httpOnly: true }),
      );
      expect(status).toHaveBeenCalledWith(200);
      expect(send).toHaveBeenCalledWith({ message: 'Login successful!' });
    });
  });
});
