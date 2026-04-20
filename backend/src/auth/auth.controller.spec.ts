import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    login: jest.Mock;
    getProfile: jest.Mock;
    logout: jest.Mock;
    initiatePasswordChange: jest.Mock;
  };

  beforeEach(async () => {
    authService = {
      login: jest.fn(),
      getProfile: jest.fn(),
      logout: jest.fn(),
      initiatePasswordChange: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates login to authService', async () => {
    const dto = { email: 'test@loc.dev', password: '123456' } as any;
    const res = {} as any;
    authService.login.mockResolvedValue({ ok: true });

    const result = await controller.login(dto, res);

    expect(authService.login).toHaveBeenCalledWith(dto, res);
    expect(result).toEqual({ ok: true });
  });

  it('me returns 401 response when user is not authenticated', async () => {
    const req = {} as any;
    const send = jest.fn();
    const res = {
      status: jest.fn().mockReturnValue({ send }),
    } as any;

    await controller.me(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(send).toHaveBeenCalledWith({ message: 'Not authenticated' });
  });

  it('me returns profile when authService resolves user profile', async () => {
    const req = { user: { sub: 'user-id-1' } } as any;
    const json = jest.fn();
    const res = { json } as any;
    const profile = { email: 'test@loc.dev', firstname: 'Test' };
    authService.getProfile.mockResolvedValue(profile);

    await controller.me(req, res);

    expect(authService.getProfile).toHaveBeenCalledWith('user-id-1');
    expect(json).toHaveBeenCalledWith(profile);
  });
});
