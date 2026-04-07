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

  const prevResend = process.env.RESEND_API_KEY;
  const prevFrom = process.env.EMAIL_FROM;

  beforeEach(async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.EMAIL_FROM = 'League of Code <onboarding@resend.dev>';
    mockSend.mockReset();
    mockSend.mockResolvedValue({ data: { id: 'email-id-1' }, error: null });

    const module: TestingModule = await Test.createTestingModule({
      providers: [EmailService],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  afterAll(() => {
    process.env.RESEND_API_KEY = prevResend;
    process.env.EMAIL_FROM = prevFrom;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendVerificationCode', () => {
    it('should send verification email via Resend', async () => {
      const email = 'test@example.com';
      const code = 'ABC123';
      const userName = 'John Doe';

      await service.sendVerificationCode(email, code, userName);

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: [email],
          from: 'League of Code <onboarding@resend.dev>',
          subject: expect.stringContaining('Verification Code'),
          html: expect.stringContaining(code),
        }),
      );
    });

    it('should throw error if email sending fails', async () => {
      mockSend.mockResolvedValue({
        data: null,
        error: { message: 'Resend API error', name: 'validation_error' },
      });

      await expect(service.sendVerificationCode('test@example.com', 'ABC123', 'John')).rejects.toThrow(
        'Failed to send verification email',
      );
    });

    it('should include warning message in email', async () => {
      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const payload = mockSend.mock.calls[0][0];
      expect(payload.html).toContain('did not request');
      expect(payload.html).toContain('contact our support');
    });

    it('should include security notice about code confidentiality', async () => {
      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const payload = mockSend.mock.calls[0][0];
      expect(payload.html).toContain('Never share this verification code');
      expect(payload.html).toContain('confidential');
      expect(payload.html).toContain('10 minutes');
    });

    it('should use configured sender (Resend from)', async () => {
      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const payload = mockSend.mock.calls[0][0];
      expect(payload.from).toContain('League of Code');
      expect(payload.from).toContain('onboarding@resend.dev');
    });
  });

  describe('email template', () => {
    it('should generate valid HTML template', async () => {
      await service.sendVerificationCode('test@example.com', 'ABC123', 'John Doe');

      const payload = mockSend.mock.calls[0][0];
      const html = payload.html;

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html');
      expect(html).toContain('</html>');
      expect(html).toContain('ABC123');
      expect(html).toContain('John Doe');
    });

    it('should include expiration information', async () => {
      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const payload = mockSend.mock.calls[0][0];
      expect(payload.html).toContain('10 minutes');
      expect(payload.html).toContain('expire');
    });
  });
});
