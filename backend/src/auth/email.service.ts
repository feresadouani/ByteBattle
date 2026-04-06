import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
    private transporter: nodemailer.Transporter;
    private logger = new Logger('EmailService');

    constructor() {
        // Configure email service
        const emailUser = process.env.EMAIL_USER || 'loc.organization@gmail.com';
        const emailPassword = process.env.EMAIL_PASSWORD || '';

        this.logger.log(`Initializing Email Service with user: ${emailUser}`);

        // Host explicite + family: 4 — sur Render (et beaucoup de clouds) l’IPv6 sortante est
        // indisponible ; sans ça Node peut résoudre smtp.gmail.com en AAAA → ENETUNREACH.
        this.transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 465,
            secure: true,
            family: 4,
            auth: {
                user: emailUser,
                pass: emailPassword,
            },
        });

        // Verify connection
        this.transporter.verify((error, success) => {
            if (error) {
                this.logger.error('SMTP connection error:', error.message);
            } else {
                this.logger.log('SMTP connection successful');
            }
        });
    }

    async sendVerificationCode(email: string, code: string, userName: string): Promise<void> {
        const mailOptions = {
            from: `"League of Code" <${process.env.EMAIL_USER || 'loc.organization@gmail.com'}>`,
            to: email,
            subject: '🔐 Verification Code for Password Change - League of Code',
            html: this.getPasswordChangeEmailTemplate(code, userName),
        };

        try {
            this.logger.log(`Sending password-change verification email to ${email}`);
            const result = await this.transporter.sendMail(mailOptions);
            this.logger.log(`Verification email sent successfully to ${email}. MessageID: ${result.messageId}`);
        } catch (error) {
            this.logger.error(`Error sending email to ${email}: ${error.message}`, error);
            throw new Error('Failed to send verification email');
        }
    }

    async sendRegistrationOtp(email: string, code: string, userName: string): Promise<void> {
        const mailOptions = {
            from: `"League of Code" <${process.env.EMAIL_USER || 'loc.organization@gmail.com'}>`,
            to: email,
            subject: '✅ Confirm Your League of Code Account',
            html: this.getRegistrationEmailTemplate(code, userName),
        };

        try {
            this.logger.log(`Sending registration OTP email to ${email}`);
            const result = await this.transporter.sendMail(mailOptions);
            this.logger.log(`Registration OTP email sent successfully to ${email}. MessageID: ${result.messageId}`);
        } catch (error) {
            this.logger.error(`Error sending registration OTP email to ${email}: ${error.message}`, error);
            throw new Error('Failed to send registration OTP email');
        }
    }

    async sendTwoFactorEnableCode(email: string, code: string, userName: string): Promise<void> {
      const mailOptions = {
        from: `"League of Code" <${process.env.EMAIL_USER || 'loc.organization@gmail.com'}>`,
        to: email,
        subject: '🔒 Confirm 2FA Activation - League of Code',
        html: this.getTwoFactorEmailTemplate(code, userName, 'enable'),
      };

      try {
        this.logger.log(`Sending 2FA enable confirmation email to ${email}`);
        const result = await this.transporter.sendMail(mailOptions);
        this.logger.log(`2FA enable email sent successfully to ${email}. MessageID: ${result.messageId}`);
      } catch (error) {
        this.logger.error(`Error sending 2FA enable email to ${email}: ${error.message}`, error);
        throw new Error('Failed to send 2FA enable email');
      }
    }

    async sendTwoFactorLoginCode(email: string, code: string, userName: string): Promise<void> {
      const mailOptions = {
        from: `"League of Code" <${process.env.EMAIL_USER || 'loc.organization@gmail.com'}>`,
        to: email,
        subject: '🔐 Your 2FA Login Code - League of Code',
        html: this.getTwoFactorEmailTemplate(code, userName, 'login'),
      };

      try {
        this.logger.log(`Sending 2FA login code email to ${email}`);
        const result = await this.transporter.sendMail(mailOptions);
        this.logger.log(`2FA login code email sent successfully to ${email}. MessageID: ${result.messageId}`);
      } catch (error) {
        this.logger.error(`Error sending 2FA login email to ${email}: ${error.message}`, error);
        throw new Error('Failed to send 2FA login email');
      }
    }

    async sendTwoFactorDisableCode(email: string, code: string, userName: string): Promise<void> {
      const mailOptions = {
        from: `"League of Code" <${process.env.EMAIL_USER || 'loc.organization@gmail.com'}>`,
        to: email,
        subject: '🧯 Confirm 2FA Disable - League of Code',
        html: this.getTwoFactorEmailTemplate(code, userName, 'disable'),
      };

      try {
        this.logger.log(`Sending 2FA disable confirmation email to ${email}`);
        const result = await this.transporter.sendMail(mailOptions);
        this.logger.log(`2FA disable email sent successfully to ${email}. MessageID: ${result.messageId}`);
      } catch (error) {
        this.logger.error(`Error sending 2FA disable email to ${email}: ${error.message}`, error);
        throw new Error('Failed to send 2FA disable email');
      }
    }

    private getRegistrationEmailTemplate(code: string, userName: string): string {
        const digits = code.split('');
        const digitBoxes = digits.map(d =>
            `<span style="display:inline-block;width:44px;height:54px;line-height:54px;text-align:center;font-size:28px;font-weight:700;background:#0f0f1a;border:2px solid #e60026;border-radius:10px;color:#e60026;margin:0 4px;letter-spacing:0;font-family:'Courier New',monospace;">${d}</span>`
        ).join('');

        return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Confirm Your League of Code Account</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a14;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a14;padding:40px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(145deg,#12121f,#1a1a2e);border-radius:16px;overflow:hidden;border:1px solid #2a2a4a;box-shadow:0 0 40px rgba(230,0,38,0.15);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1a0010 0%,#0d0d1f 50%,#1a0010 100%);padding:40px 40px 30px;text-align:center;border-bottom:2px solid #e60026;">
              <div style="display:inline-block;background:#e60026;border-radius:12px;padding:12px 20px;margin-bottom:20px;">
                <span style="font-size:22px;font-weight:900;color:#fff;letter-spacing:2px;text-transform:uppercase;">⚔️ League of Code</span>
              </div>
              <h1 style="margin:0;font-size:26px;font-weight:700;color:#ffffff;letter-spacing:1px;">Welcome, <span style="color:#e60026;">${userName}</span>!</h1>
              <p style="margin:10px 0 0;color:#8888aa;font-size:14px;">One last step to join the arena</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="color:#c8c8e8;font-size:15px;line-height:1.7;margin:0 0 24px;">
                Thanks for signing up! To activate your League of Code account, please use the verification code below. This code expires in <strong style="color:#ffcc00;">10 minutes</strong>.
              </p>

              <!-- OTP Box -->
              <div style="background:linear-gradient(135deg,#0f0f1a,#16162a);border:1px solid #2a2a4a;border-radius:14px;padding:32px 20px;text-align:center;margin:0 0 28px;">
                <p style="margin:0 0 16px;color:#8888aa;font-size:13px;text-transform:uppercase;letter-spacing:2px;">Your Verification Code</p>
                <div style="margin-bottom:12px;">
                  ${digitBoxes}
                </div>
                <p style="margin:12px 0 0;color:#666688;font-size:12px;">Enter this code on the verification page</p>
              </div>

              <!-- Warning Box -->
              <div style="background:rgba(230,0,38,0.08);border:1px solid rgba(230,0,38,0.3);border-left:4px solid #e60026;border-radius:8px;padding:16px 20px;margin-bottom:28px;">
                <p style="margin:0 0 6px;color:#ff4466;font-size:13px;font-weight:700;">⚠️ Security Notice</p>
                <p style="margin:0;color:#aaaacc;font-size:13px;line-height:1.6;">Never share this code with anyone. League of Code staff will never ask for it. If you did not request this, please ignore this email.</p>
              </div>

              <!-- Stats Decoration -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td width="33%" style="text-align:center;padding:16px;background:rgba(255,255,255,0.03);border-radius:10px;border:1px solid #1e1e38;">
                    <div style="font-size:22px;margin-bottom:4px;">🏆</div>
                    <div style="color:#7777aa;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Compete</div>
                  </td>
                  <td width="4%"></td>
                  <td width="33%" style="text-align:center;padding:16px;background:rgba(255,255,255,0.03);border-radius:10px;border:1px solid #1e1e38;">
                    <div style="font-size:22px;margin-bottom:4px;">⚡</div>
                    <div style="color:#7777aa;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Code</div>
                  </td>
                  <td width="4%"></td>
                  <td width="33%" style="text-align:center;padding:16px;background:rgba(255,255,255,0.03);border-radius:10px;border:1px solid #1e1e38;">
                    <div style="font-size:22px;margin-bottom:4px;">🎯</div>
                    <div style="color:#7777aa;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Conquer</div>
                  </td>
                </tr>
              </table>

              <p style="color:#666688;font-size:13px;line-height:1.6;margin:0;">
                Best regards,<br/>
                <strong style="color:#c8c8e8;">The League of Code Team</strong>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#0a0a14;padding:24px 40px;text-align:center;border-top:1px solid #1a1a2e;">
              <p style="margin:0 0 6px;color:#444466;font-size:12px;">This is an automated message. Please do not reply to this email.</p>
              <p style="margin:0;color:#444466;font-size:12px;">&copy; 2026 League of Code. All rights reserved.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
        `;
    }

    private getPasswordChangeEmailTemplate(code: string, userName: string): string {
        return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Password Change Verification - League of Code</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a14;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a14;padding:40px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(145deg,#12121f,#1a1a2e);border-radius:16px;overflow:hidden;border:1px solid #2a2a4a;box-shadow:0 0 40px rgba(230,0,38,0.15);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1a0010 0%,#0d0d1f 50%,#1a0010 100%);padding:40px 40px 30px;text-align:center;border-bottom:2px solid #e60026;">
              <div style="display:inline-block;background:#e60026;border-radius:12px;padding:12px 20px;margin-bottom:20px;">
                <span style="font-size:22px;font-weight:900;color:#fff;letter-spacing:2px;text-transform:uppercase;">⚔️ League of Code</span>
              </div>
              <h1 style="margin:0;font-size:26px;font-weight:700;color:#ffffff;">Password Change Verification</h1>
              <p style="margin:10px 0 0;color:#8888aa;font-size:14px;">Hello, <strong style="color:#e60026;">${userName}</strong></p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <p style="color:#c8c8e8;font-size:15px;line-height:1.7;margin:0 0 24px;">
                A password change has been requested for your League of Code account. Use the verification code below to proceed:
              </p>

              <!-- Code Box -->
              <div style="background:linear-gradient(135deg,#0f0f1a,#16162a);border:1px solid #2a2a4a;border-radius:14px;padding:32px 20px;text-align:center;margin:0 0 28px;">
                <p style="margin:0 0 16px;color:#8888aa;font-size:13px;text-transform:uppercase;letter-spacing:2px;">Verification Code</p>
                <div style="font-size:42px;font-weight:900;color:#e60026;letter-spacing:8px;font-family:'Courier New',monospace;">${code}</div>
                <p style="margin:12px 0 0;color:#666688;font-size:12px;">This code expires in 10 minutes</p>
              </div>

              <!-- Security Warning -->
              <div style="background:rgba(230,0,38,0.08);border:1px solid rgba(230,0,38,0.3);border-left:4px solid #e60026;border-radius:8px;padding:16px 20px;margin-bottom:28px;">
                <p style="margin:0 0 6px;color:#ff4466;font-size:13px;font-weight:700;">⚠️ Security Warning</p>
                <p style="margin:0;color:#aaaacc;font-size:13px;line-height:1.6;">If you did not request this password change, please <strong>contact our support team immediately</strong>. Your account may have been compromised.</p>
              </div>

              <div style="background:rgba(33,150,243,0.08);border:1px solid rgba(33,150,243,0.2);border-left:4px solid #2196F3;border-radius:8px;padding:16px 20px;margin-bottom:28px;">
                <p style="margin:0 0 6px;color:#64b5f6;font-size:13px;font-weight:700;">🔒 Important Security Notice</p>
                <p style="margin:0;color:#aaaacc;font-size:13px;line-height:1.6;">Never share this verification code with anyone, including League of Code staff. This code is confidential.</p>
              </div>

              <p style="color:#666688;font-size:13px;line-height:1.6;margin:0;">
                Best regards,<br/>
                <strong style="color:#c8c8e8;">The League of Code Team</strong>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#0a0a14;padding:24px 40px;text-align:center;border-top:1px solid #1a1a2e;">
              <p style="margin:0 0 6px;color:#444466;font-size:12px;">This is an automated message. Please do not reply to this email.</p>
              <p style="margin:0;color:#444466;font-size:12px;">&copy; 2026 League of Code. All rights reserved.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
        `;
    }

    private getTwoFactorEmailTemplate(code: string, userName: string, type: 'enable' | 'login' | 'disable'): string {
      const title =
        type === 'enable'
          ? 'Confirm Two-Factor Authentication'
          : type === 'disable'
            ? 'Confirm 2FA Disable'
            : 'Two-Factor Authentication Code';

      const intro =
        type === 'enable'
          ? 'You requested to enable Two-Factor Authentication (2FA) on your League of Code account. Use the code below to confirm.'
          : type === 'disable'
            ? 'You requested to disable Two-Factor Authentication (2FA) on your League of Code account. Use the code below to confirm.'
            : 'A login attempt was made on your League of Code account. Use the code below to complete sign-in.';

      const warning =
        type === 'enable'
          ? 'If you did not request enabling 2FA, please ignore this email.'
          : type === 'disable'
            ? 'If you did not request disabling 2FA, we recommend securing your account immediately.'
            : 'If you did not attempt to log in, we recommend changing your password immediately.';

        return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${title} - League of Code</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a14;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a14;padding:40px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:linear-gradient(145deg,#12121f,#1a1a2e);border-radius:16px;overflow:hidden;border:1px solid #2a2a4a;box-shadow:0 0 40px rgba(230,0,38,0.15);">

          <tr>
            <td style="background:linear-gradient(135deg,#1a0010 0%,#0d0d1f 50%,#1a0010 100%);padding:40px 40px 30px;text-align:center;border-bottom:2px solid #e60026;">
              <div style="display:inline-block;background:#e60026;border-radius:12px;padding:12px 20px;margin-bottom:20px;">
                <span style="font-size:22px;font-weight:900;color:#fff;letter-spacing:2px;text-transform:uppercase;">⚔️ League of Code</span>
              </div>
              <h1 style="margin:0;font-size:26px;font-weight:700;color:#ffffff;">${title}</h1>
              <p style="margin:10px 0 0;color:#8888aa;font-size:14px;">Hello, <strong style="color:#e60026;">${userName}</strong></p>
            </td>
          </tr>

          <tr>
            <td style="padding:40px;">
              <p style="color:#c8c8e8;font-size:15px;line-height:1.7;margin:0 0 24px;">${intro}</p>

              <div style="background:linear-gradient(135deg,#0f0f1a,#16162a);border:1px solid #2a2a4a;border-radius:14px;padding:32px 20px;text-align:center;margin:0 0 28px;">
                <p style="margin:0 0 16px;color:#8888aa;font-size:13px;text-transform:uppercase;letter-spacing:2px;">Verification Code</p>
                <div style="font-size:42px;font-weight:900;color:#e60026;letter-spacing:8px;font-family:'Courier New',monospace;">${code}</div>
                <p style="margin:12px 0 0;color:#666688;font-size:12px;">This code expires in 10 minutes</p>
              </div>

              <div style="background:rgba(230,0,38,0.08);border:1px solid rgba(230,0,38,0.3);border-left:4px solid #e60026;border-radius:8px;padding:16px 20px;margin-bottom:28px;">
                <p style="margin:0 0 6px;color:#ff4466;font-size:13px;font-weight:700;">⚠️ Security Notice</p>
                <p style="margin:0;color:#aaaacc;font-size:13px;line-height:1.6;">Never share this code with anyone. ${warning}</p>
              </div>

              <p style="color:#666688;font-size:13px;line-height:1.6;margin:0;">
                Best regards,<br/>
                <strong style="color:#c8c8e8;">The League of Code Team</strong>
              </p>
            </td>
          </tr>

          <tr>
            <td style="background:#0a0a14;padding:24px 40px;text-align:center;border-top:1px solid #1a1a2e;">
              <p style="margin:0 0 6px;color:#444466;font-size:12px;">This is an automated message. Please do not reply to this email.</p>
              <p style="margin:0;color:#444466;font-size:12px;">&copy; 2026 League of Code. All rights reserved.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
        `;
    }
}