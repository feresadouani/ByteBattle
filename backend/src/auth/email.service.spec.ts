import { Test, TestingModule } from '@nestjs/testing';
import { EmailService } from './email.service';

const mockSend = jest.fn();

jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send: mockSend },
  })),
}));

describe('EmailService', () => {
  let service: EmailService;
  const originalEnv = process.env;

  const prevResend = process.env.RESEND_API_KEY;
  const prevFrom = process.env.EMAIL_FROM;

  beforeEach(async () => {
    jest.resetModules();
    process.env = {
      ...originalEnv,
      BREVO_API_KEY: 'test-brevo-key',
      EMAIL_FROM: 'League of Code <no-reply@leagueofcode.com>',
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [EmailService],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendVerificationCode', () => {
    it('should send verification email via Resend', async () => {
      const email = 'test@example.com';
      const code = 'ABC123';
      const userName = 'John Doe';

      const fetchMock = jest.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: true,
        json: async () => ({ messageId: '<mock-id@example.com>' }),
      });

      await service.sendVerificationCode(email, code, userName);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.brevo.com/v3/smtp/email',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'api-key': 'test-brevo-key',
          }),
          body: expect.stringContaining(code),
        }),
      );
    });

    it('should throw error if email sending fails', async () => {
      jest.spyOn(global, 'fetch' as any).mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'Unauthorized',
      });

      await expect(
        service.sendVerificationCode('test@example.com', 'ABC123', 'John'),
      ).rejects.toThrow('Failed to send verification email');
    });

    it('should throw if Brevo API key is missing', async () => {
      process.env.BREVO_API_KEY = '';
      const module: TestingModule = await Test.createTestingModule({
        providers: [EmailService],
      }).compile();
      service = module.get<EmailService>(EmailService);

      await expect(
        service.sendVerificationCode('test@example.com', 'ABC123', 'John'),
      ).rejects.toThrow('Failed to send verification email');
    });
  });
});
