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

        this.transporter = nodemailer.createTransport({
            service: 'gmail',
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
            from: process.env.EMAIL_USER || 'loc.organization@gmail.com',
            to: email,
            subject: 'Verification Code for Password Change - League of Code',
            html: this.getEmailTemplate(code, userName),
        };

        try {
            this.logger.log(`Sending verification email to ${email}`);
            const result = await this.transporter.sendMail(mailOptions);
            this.logger.log(`Verification email sent successfully to ${email}. MessageID: ${result.messageId}`);
        } catch (error) {
            this.logger.error(`Error sending email to ${email}: ${error.message}`, error);
            throw new Error('Failed to send verification email');
        }
    }

    private getEmailTemplate(code: string, userName: string): string {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: Arial, sans-serif; color: #333; line-height: 1.6; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
                    .content { background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; }
                    .code-box { background-color: #e8f4f8; padding: 15px; text-align: center; border-radius: 5px; margin: 15px 0; }
                    .code { font-size: 24px; font-weight: bold; color: #4CAF50; letter-spacing: 2px; }
                    .warning { background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 10px; margin: 15px 0; border-radius: 3px; }
                    .warning-text { color: #856404; font-weight: bold; margin-bottom: 5px; }
                    .footer { background-color: #f1f1f1; padding: 15px; text-align: center; border-radius: 0 0 5px 5px; font-size: 12px; color: #666; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>Password Change Verification</h1>
                    </div>
                    <div class="content">
                        <p>Hello <strong>${userName}</strong>,</p>
                        
                        <p>A password change has been requested for your League of Code account. To proceed with the password change, please use the verification code below:</p>
                        
                        <div class="code-box">
                            <div class="code">${code}</div>
                            <p style="margin: 10px 0 0 0; color: #999; font-size: 12px;">This code will expire in 10 minutes</p>
                        </div>
                        
                        <div class="warning">
                            <div class="warning-text">⚠️ Security Warning</div>
                            <p style="margin: 5px 0;">If you did not request this password change, please <strong>contact our support team immediately</strong>. Your account may have been compromised.</p>
                        </div>
                        
                        <div style="background-color: #e3f2fd; border-left: 4px solid #2196F3; padding: 10px; margin: 15px 0; border-radius: 3px;">
                            <p style="margin: 5px 0; color: #1565c0;"><strong>Important Security Notice:</strong></p>
                            <p style="margin: 5px 0; color: #1565c0; font-size: 13px;">
                                Never share this verification code with anyone, including League of Code staff. This code is confidential and required to complete your password change process.
                            </p>
                        </div>
                        
                        <p style="margin-top: 20px; color: #666; font-size: 14px;">
                            Best regards,<br>
                            <strong>League of Code Team</strong>
                        </p>
                    </div>
                    <div class="footer">
                        <p>This is an automated message. Please do not reply to this email.</p>
                        <p>&copy; 2026 League of Code. All rights reserved.</p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }
}
