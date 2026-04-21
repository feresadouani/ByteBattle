import { Test, TestingModule } from '@nestjs/testing';
import { RankController } from './rank.controller';
import { RankService } from './rank.service';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';

describe('RankController', () => {
  let controller: RankController;
  let rankService: {
    findAll: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    rankService = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RankController],
      providers: [{ provide: RankService, useValue: rankService }],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AdminGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RankController>(RankController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns all ranks', async () => {
    const ranks = [{ name_rank: 'Bronze' }, { name_rank: 'Silver' }];
    rankService.findAll.mockResolvedValue(ranks);

    const result = await controller.getAllRanks();

    expect(rankService.findAll).toHaveBeenCalledTimes(1);
    expect(result).toEqual(ranks);
  });

  it('updates rank by id', async () => {
    const dto = { name_rank: 'Gold', rank_order: 3 };
    rankService.update.mockResolvedValue({ _id: 'r1', ...dto });

    const result = await controller.updateRank('r1', dto as any);

    expect(rankService.update).toHaveBeenCalledWith('r1', dto);
    expect(result).toMatchObject(dto);
  });

  it('deletes rank and returns success message', async () => {
    rankService.remove.mockResolvedValue(undefined);

    const result = await controller.deleteRank('r1');

    expect(rankService.remove).toHaveBeenCalledWith('r1');
    expect(result).toEqual({ message: 'Rank deleted successfully' });
  });
});
