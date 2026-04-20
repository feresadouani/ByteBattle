import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from './user.controller';
import { UserService } from './user.service';

describe('UserController', () => {
  let controller: UserController;
  let userService: {
    findAll: jest.Mock;
    findByEmail: jest.Mock;
    addRankToUser: jest.Mock;
    getUserRanks: jest.Mock;
  };

  beforeEach(async () => {
    userService = {
      findAll: jest.fn(),
      findByEmail: jest.fn(),
      addRankToUser: jest.fn(),
      getUserRanks: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [{ provide: UserService, useValue: userService }],
    }).compile();

    controller = module.get<UserController>(UserController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns all users from service', async () => {
    const users = [{ email: 'a@loc.dev' }, { email: 'b@loc.dev' }];
    userService.findAll.mockResolvedValue(users);

    const result = await controller.getAllUsers();

    expect(userService.findAll).toHaveBeenCalledTimes(1);
    expect(result).toEqual(users);
  });

  it('getUserByEmail strips password field', async () => {
    userService.findByEmail.mockResolvedValue({
      email: 'x@loc.dev',
      password: 'hashed',
      firstname: 'X',
    });

    const result = await controller.getUserByEmail('x@loc.dev');

    expect(userService.findByEmail).toHaveBeenCalledWith('x@loc.dev');
    expect(result).toEqual({
      email: 'x@loc.dev',
      firstname: 'X',
    });
  });

  it('delegates addRankToUser with request payload', async () => {
    userService.addRankToUser.mockResolvedValue({ ok: true });

    const result = await controller.addRankToUser('u1', 'l1', 'r1', 150);

    expect(userService.addRankToUser).toHaveBeenCalledWith('u1', 'l1', 'r1', 150);
    expect(result).toEqual({ ok: true });
  });
});
