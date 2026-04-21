import { Test, TestingModule } from '@nestjs/testing';
import { LanguageController } from './language.controller';
import { LanguageService } from './language.service';
import { AuthGuard } from '../auth/auth.guard';

describe('LanguageController', () => {
  let controller: LanguageController;
  let languageService: {
    findAll: jest.Mock;
    findAllActive: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    toggleActive: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    languageService = {
      findAll: jest.fn(),
      findAllActive: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      toggleActive: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [LanguageController],
      providers: [{ provide: LanguageService, useValue: languageService }],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LanguageController>(LanguageController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns all languages', async () => {
    const langs = [{ name: 'js' }, { name: 'python' }];
    languageService.findAll.mockResolvedValue(langs);

    const result = await controller.getAllLanguages();

    expect(languageService.findAll).toHaveBeenCalledTimes(1);
    expect(result).toEqual(langs);
  });

  it('creates language with authenticated user id', async () => {
    const dto = { name: 'java', displayName: 'Java' };
    languageService.create.mockResolvedValue({ _id: '1', ...dto });

    const result = await controller.createLanguage({ user: { sub: 'admin-1' } } as any, dto as any);

    expect(languageService.create).toHaveBeenCalledWith(dto, 'admin-1');
    expect(result).toMatchObject(dto);
  });

  it('deletes language and returns success message', async () => {
    languageService.remove.mockResolvedValue(undefined);

    const result = await controller.deleteLanguage('lang-1');

    expect(languageService.remove).toHaveBeenCalledWith('lang-1');
    expect(result).toEqual({ message: 'Language deleted successfully' });
  });
});
