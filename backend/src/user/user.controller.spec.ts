import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from './user.controller';
import { UserService } from './user.service';

describe('UserController', () => {
  let controller: UserController;
  let userService: {
    findAll: jest.Mock;
    findAllForLeaderboard: jest.Mock;
    findByEmail: jest.Mock;
    addRankToUser: jest.Mock;
    getUserRanks: jest.Mock;
    updatePassword: jest.Mock;
    disableUser: jest.Mock;
    enableUser: jest.Mock;
    deleteUser: jest.Mock;
    getRankForUserLanguage: jest.Mock;
    removeRankFromUser: jest.Mock;
    clearUserRanks: jest.Mock;
  };

  beforeEach(async () => {
    userService = {
      findAll: jest.fn(),
      findAllForLeaderboard: jest.fn(),
      findByEmail: jest.fn(),
      addRankToUser: jest.fn(),
      getUserRanks: jest.fn(),
      updatePassword: jest.fn(),
      disableUser: jest.fn(),
      enableUser: jest.fn(),
      deleteUser: jest.fn(),
      getRankForUserLanguage: jest.fn(),
      removeRankFromUser: jest.fn(),
      clearUserRanks: jest.fn(),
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

  it('returns public leaderboard users from service', async () => {
    const publicUsers = [{ email: 'a@loc.dev', firstname: 'A' }];
    userService.findAllForLeaderboard.mockResolvedValue(publicUsers);

    const result = await controller.getLeaderboardUsers();

    expect(userService.findAllForLeaderboard).toHaveBeenCalledTimes(1);
    expect(result).toEqual(publicUsers);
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

  it('updates password through service', async () => {
    userService.updatePassword.mockResolvedValue({ message: 'Password updated' });

    const result = await controller.updatePassword('u1', 'new-secret');

    expect(userService.updatePassword).toHaveBeenCalledWith('u1', 'new-secret');
    expect(result).toEqual({ message: 'Password updated' });
  });

  it('deleteMe returns unauthenticated message without req.user.sub', async () => {
    const result = await controller.deleteMe({ user: {} } as any);

    expect(userService.deleteUser).not.toHaveBeenCalled();
    expect(result).toEqual({ message: 'Non authentifié' });
  });

  it('deleteMe delegates delete when req.user.sub exists', async () => {
    userService.deleteUser.mockResolvedValue({ message: 'Deleted' });

    const result = await controller.deleteMe({ user: { sub: 'u9' } } as any);

    expect(userService.deleteUser).toHaveBeenCalledWith('u9');
    expect(result).toEqual({ message: 'Deleted' });
  });

  it('gets rank for specific user language', async () => {
    userService.getRankForUserLanguage.mockResolvedValue({ rankName: 'Silver' });

    const result = await controller.getRankForUserLanguage('u1', 'lang1');

    expect(userService.getRankForUserLanguage).toHaveBeenCalledWith('u1', 'lang1');
    expect(result).toEqual({ rankName: 'Silver' });
  });

  it('removes and clears ranks through service', async () => {
    userService.removeRankFromUser.mockResolvedValue({ ok: true });
    userService.clearUserRanks.mockResolvedValue({ ok: true });

    const removed = await controller.removeRankFromUser('u1', 'lang1');
    const cleared = await controller.clearUserRanks('u1');

    expect(userService.removeRankFromUser).toHaveBeenCalledWith('u1', 'lang1');
    expect(userService.clearUserRanks).toHaveBeenCalledWith('u1');
    expect(removed).toEqual({ ok: true });
    expect(cleared).toEqual({ ok: true });
  });
});
