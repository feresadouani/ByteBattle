import { Test, TestingModule } from '@nestjs/testing';
import { EmailService } from './email.service';

describe('EmailService', () => {
  let service: EmailService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EmailService],
    }).compile();

    service = module.get<EmailService>(EmailService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendVerificationCode', () => {
    it('should send verification email', async () => {
      const email = 'test@example.com';
      const code = 'ABC123';
      const userName = 'John Doe';

      // Mock the transporter
      service['transporter'].sendMail = jest.fn().mockResolvedValue({
        messageId: '<mock-id@example.com>',
      });

      await service.sendVerificationCode(email, code, userName);

      expect(service['transporter'].sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: email,
          from: expect.stringContaining('gmail.com'),
          subject: expect.stringContaining('Verification Code'),
          html: expect.stringContaining(code),
        })
      );
    });

    it('should throw error if email sending fails', async () => {
      service['transporter'].sendMail = jest
        .fn()
        .mockRejectedValue(new Error('SMTP Error'));

      await expect(
        service.sendVerificationCode('test@example.com', 'ABC123', 'John')
      ).rejects.toThrow('Failed to send verification email');
    });

    it('should include warning message in email', async () => {
      service['transporter'].sendMail = jest.fn().mockResolvedValue({});

      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const callArgs = service['transporter'].sendMail.mock.calls[0][0];
      expect(callArgs.html).toContain('did not request');
      expect(callArgs.html).toContain('contact our support');
    });

    it('should include security notice about code confidentiality', async () => {
      service['transporter'].sendMail = jest.fn().mockResolvedValue({});

      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const callArgs = service['transporter'].sendMail.mock.calls[0][0];
      expect(callArgs.html).toContain('Never share this verification code');
      expect(callArgs.html).toContain('confidential');
      expect(callArgs.html).toContain('10 minutes');
    });

    it('should use correct sender email', async () => {
      service['transporter'].sendMail = jest.fn().mockResolvedValue({});

      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const callArgs = service['transporter'].sendMail.mock.calls[0][0];
      expect(callArgs.from).toMatch(/gmail\.com/);
    });
  });

  describe('email template', () => {
    it('should generate valid HTML template', async () => {
      service['transporter'].sendMail = jest.fn().mockResolvedValue({});

      await service.sendVerificationCode('test@example.com', 'ABC123', 'John Doe');

      const callArgs = service['transporter'].sendMail.mock.calls[0][0];
      const html = callArgs.html;

      // Verify critical sections are present
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html>');
      expect(html).toContain('</html>');
      expect(html).toContain('ABC123');
      expect(html).toContain('John Doe');
    });

    it('should include expiration information', async () => {
      service['transporter'].sendMail = jest.fn().mockResolvedValue({});

      await service.sendVerificationCode('test@example.com', 'ABC123', 'John');

      const callArgs = service['transporter'].sendMail.mock.calls[0][0];
      expect(callArgs.html).toContain('10 minutes');
      expect(callArgs.html).toContain('expire');
    });
  });
});
