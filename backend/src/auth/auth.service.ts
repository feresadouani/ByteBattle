import { ConflictException, Injectable, BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User, UserRole } from '../user/User.entity';
import { UserService } from '../user/user.service';
import { AuthDto } from './dto/auth.dto';
import { RegisterDto } from './dto/register.dto';
import { EmailService } from './email.service';
import { PasswordResetService } from './password-reset.service';
import { InitiatePasswordChangeDto, VerifyAndChangePasswordDto, VerifyCodeDto, ChangePasswordAfterVerificationDto } from './dto/password-change.dto';
import { SendRegistrationOtpDto, VerifyRegistrationOtpDto } from './dto/register-otp.dto';
import { ConfirmTwoFactorDisableDto, ConfirmTwoFactorEnableDto, InitiateTwoFactorEnableDto, VerifyTwoFactorLoginDto } from './dto/two-factor.dto';
import { BADGE_KEYS, BadgeService } from '../badge/badge.service';

function parseExpiresIn(value: string): number {
    const match = value.match(/^(\d+)([smhd])?$/);
    if (!match) return 86400;
    const n = parseInt(match[1], 10);
    const unit = match[2] || 's';
    const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return n * (multipliers[unit] ?? 1);
}


@Injectable()
export class AuthService {
    private logger = new Logger('AuthService');

    constructor(
        private readonly userService: UserService,
        private jwtService: JwtService,
        private readonly emailService: EmailService,
        private readonly passwordResetService: PasswordResetService,
        private readonly badgeService: BadgeService,
    ) { }

    private normalizeTwoFactorCode(input: string): string {
        return (input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    }

    private hashSha256(value: string): string {
        return crypto.createHash('sha256').update(value).digest('hex');
    }

    private generateBackupCodes(count = 10): string[] {
        // 7-character backup codes (distinct from the 6-char email OTP)
        const length = 7;
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const codes = new Set<string>();

        while (codes.size < count) {
            const bytes = crypto.randomBytes(length);
            let raw = '';
            for (let i = 0; i < length; i++) {
                raw += alphabet[bytes[i] % alphabet.length];
            }
            codes.add(raw);
        }

        return Array.from(codes);
    }

    /** Cross-origin SPA (frontend ≠ backend) needs SameSite=None + Secure in production. */
    private accessTokenCookieOptions(): import('express').CookieOptions {
        const isProduction = process.env.NODE_ENV === 'production';
        return {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? 'none' : 'lax',
            path: '/',
        };
    }

    private async issueJwtCookie(user: User, res: Response) {
        const payload = { sub: String(user._id), email: user.email, role: user.role };
        const secret = process.env.JWT_SECRET;
        const signOptions: any = { secret };
        if (process.env.JWT_EXPIRESIN) {
            signOptions.expiresIn = parseExpiresIn(process.env.JWT_EXPIRESIN);
        }
        const access_token = await this.jwtService.signAsync(payload, signOptions);
        res.cookie('access_token', access_token, this.accessTokenCookieOptions());
    }

    async validateUser(email: string, password: string): Promise<{ status: boolean, payload?: User, message?: string } | null> {
        const user = await this.userService.findByEmail(email);
        if (user && await bcrypt.compare(password, user.password)) {
            return { "status": true, "payload": user };
        } else {
            return { "status": false, "message": "Invalid email or password!" };
        }
    }

    async login(authDto: AuthDto, res: Response) {
        const user = await this.validateUser(authDto.email, authDto.password);
        if (!user || !user.status || !user.payload) {
            res.status(401).send(user?.message ?? 'Invalid credentials');
            return;
        }

        if (user.payload.twoFactorEnabled) {
            const twoFactorEmail = user.payload.twoFactorEmail || user.payload.email;
            const tokenUserId = `twofactor:login:${String(user.payload._id)}`;
            const code = await this.passwordResetService.createVerificationToken(tokenUserId, twoFactorEmail);
            await this.emailService.sendTwoFactorLoginCode(
                twoFactorEmail,
                code,
                user.payload.firstname || user.payload.email,
            );
            res.status(200).send({
                message: 'Two-factor authentication required. Verification code sent to your email.',
                requiresTwoFactor: true,
                userId: String(user.payload._id),
            });
            return;
        }

        await this.issueJwtCookie(user.payload, res);
        res.status(200).send({ message: 'Login successful!' });
    }

    async devLogin(res: Response) {
        const devEmail = 'saif@saif.saif';
        let user = await this.userService.findByEmail(devEmail);

        if (!user) {
            const hashedPassword = await bcrypt.hash('saifsaif123', 10);
            user = await this.userService.create({
                firstname: 'Saif',
                lastname: 'Dev',
                email: devEmail,
                password: hashedPassword,
                active: true,
                role: UserRole.ADMIN,
            });
            this.logger.log(`[DEV BYPASS] Created new dev admin: ${devEmail}`);
        } else {
            // ALWAYS ensure dev user is admin
            await this.userService.updateProfile(String(user._id), { role: UserRole.ADMIN });
            user.role = UserRole.ADMIN;
            this.logger.log(`[DEV BYPASS] Ensured dev user is admin: ${devEmail}`);
        }

        await this.issueJwtCookie(user, res);
        res.status(200).send({ message: 'Dev login successful!' });
    }

    async verifyTwoFactorLogin(dto: VerifyTwoFactorLoginDto, res: Response) {
        try {
            const user = await this.userService.findById(dto.userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }
            if (!user.twoFactorEnabled) {
                return res.status(400).send({ message: 'Two-factor authentication is not enabled for this account.' });
            }

            const twoFactorEmail = user.twoFactorEmail || user.email;
            const tokenUserId = `twofactor:login:${dto.userId}`;

            const submitted = this.normalizeTwoFactorCode(dto.code);
            let emailCodeValid = false;
            try {
                emailCodeValid = await this.passwordResetService.verifyCode(tokenUserId, twoFactorEmail, submitted);
            } catch (err) {
                // If no token/expired/rate-limited, allow backup codes as fallback
                if (!(err instanceof NotFoundException) && !(err instanceof BadRequestException)) {
                    throw err;
                }
            }

            if (!emailCodeValid) {
                const backupHashes = Array.isArray(user.twoFactorBackupCodes) ? user.twoFactorBackupCodes : [];
                if (backupHashes.length > 0) {
                    const hash = this.hashSha256(submitted);
                    if (backupHashes.includes(hash)) {
                        const updated = backupHashes.filter((h) => h !== hash);
                        await this.userService.updateProfile(dto.userId, {
                            twoFactorBackupCodes: updated,
                        });
                        await this.issueJwtCookie(user, res);
                        return res.status(200).send({ message: 'Login successful!' });
                    }
                }
                return res.status(400).send({ message: 'Invalid or expired verification code.' });
            }

            await this.issueJwtCookie(user, res);
            return res.status(200).send({ message: 'Login successful!' });
        } catch (error) {
            if (error instanceof BadRequestException) {
                return res.status(400).send({ message: error.message });
            }
            return res.status(500).send({ message: 'An error occurred while verifying the 2FA code.' });
        }
    }

    async register(registerDto: RegisterDto, res: Response) {
        const existing = await this.userService.findByEmail(registerDto.email);
        if (existing) {
            throw new ConflictException('Un compte existe déjà avec cet email.');
        }
        const hashedPassword = await bcrypt.hash(registerDto.password, 10);
        const user = await this.userService.create({
            firstname: registerDto.firstname,
            lastname: registerDto.lastname,
            email: registerDto.email,
            password: hashedPassword,
            active: true,
            role: UserRole.USER,
        });
        await this.issueJwtCookie(user, res);
        res.status(201).send({ message: 'Inscription réussie !', userId: String(user._id) });
    }

    /**
     * Step 1 of registration: Validate inputs & send OTP to email
     */
    async sendRegistrationOtp(dto: SendRegistrationOtpDto, res: Response) {
        try {
            this.logger.log(`[REGISTER OTP] Requested for email: ${dto.email}`);

            const existing = await this.userService.findByEmail(dto.email);
            if (existing) {
                return res.status(409).send({ message: 'Un compte existe déjà avec cet email.' });
            }

            // We use a temporary userId placeholder based on email to store the OTP
            // The real user is only created after OTP verification
            const tempId = Buffer.from(dto.email).toString('base64');

            const code = await this.passwordResetService.createVerificationToken(tempId, dto.email);

            await this.emailService.sendRegistrationOtp(
                dto.email,
                code,
                dto.firstname,
            );

            this.logger.log(`[REGISTER OTP] OTP sent to ${dto.email}`);
            return res.status(200).send({ message: 'Code de vérification envoyé à votre adresse email.' });
        } catch (error) {
            this.logger.error(`[REGISTER OTP] Error: ${error.message}`, error.stack);
            return res.status(500).send({
                message: 'Erreur lors de l\'envoi du code. Veuillez réessayer.',
                error: error.message,
            });
        }
    }

    /**
     * Step 2 of registration: Verify OTP and create account
     */
    async verifyRegistrationOtp(dto: VerifyRegistrationOtpDto, res: Response) {
        try {
            this.logger.log(`[REGISTER VERIFY] Verifying OTP for email: ${dto.email}`);

            // Check again if account was created in the meantime
            const existing = await this.userService.findByEmail(dto.email);
            if (existing) {
                return res.status(409).send({ message: 'Un compte existe déjà avec cet email.' });
            }

            const tempId = Buffer.from(dto.email).toString('base64');

            const isValid = await this.passwordResetService.verifyCode(tempId, dto.email, dto.otp);
            if (!isValid) {
                return res.status(400).send({ message: 'Code de vérification invalide ou expiré.' });
            }

            // OTP valid — create the account
            const hashedPassword = await bcrypt.hash(dto.password, 10);
            const user = await this.userService.create({
                firstname: dto.firstname,
                lastname: dto.lastname,
                email: dto.email,
                password: hashedPassword,
                active: true,
                role: UserRole.USER,
            });

            await this.issueJwtCookie(user, res);

            this.logger.log(`[REGISTER VERIFY] Account created for ${dto.email}`);
            return res.status(201).send({ message: 'Inscription réussie !', userId: String(user._id) });
        } catch (error) {
            this.logger.error(`[REGISTER VERIFY] Error: ${error.message}`, error.stack);
            if (error.name === 'NotFoundException' || error.status === 404) {
                return res.status(400).send({ message: 'Code de vérification invalide ou expiré. Veuillez demander un nouveau code.' });
            }
            if (error.name === 'BadRequestException' || error.status === 400) {
                return res.status(400).send({ message: error.message });
            }
            return res.status(500).send({
                message: 'Erreur lors de la création du compte. Veuillez réessayer.',
                error: error.message,
            });
        }
    }

    async initiateTwoFactorEnable(userId: string, dto: InitiateTwoFactorEnableDto, res: Response) {
        try {
            const user = await this.userService.findById(userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }
            const tokenUserId = `twofactor:enable:${userId}`;
            const code = await this.passwordResetService.createVerificationToken(tokenUserId, dto.email);
            await this.emailService.sendTwoFactorEnableCode(
                dto.email,
                code,
                user.firstname || user.email,
            );
            return res.status(200).send({ message: 'Verification code sent. Please check your email to confirm 2FA.' });
        } catch (error) {
            this.logger.error(`[2FA ENABLE INIT] Error: ${error.message}`, error.stack);
            return res.status(500).send({ message: 'Error sending 2FA confirmation code.' });
        }
    }

    async confirmTwoFactorEnable(userId: string, dto: ConfirmTwoFactorEnableDto, res: Response) {
        try {
            const user = await this.userService.findById(userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }
            const tokenUserId = `twofactor:enable:${userId}`;
            const isValid = await this.passwordResetService.verifyCode(tokenUserId, dto.email, dto.code);
            if (!isValid) {
                return res.status(400).send({ message: 'Invalid or expired verification code.' });
            }

            await this.userService.updateProfile(userId, {
                twoFactorEnabled: true,
                twoFactorEmail: dto.email,
            });

            // Gamification: award the 2FA badge once the feature is enabled
            await this.badgeService.ensureBadgeDefinition({
                key: BADGE_KEYS.TWO_FACTOR_ENABLED,
                name: '2FA Enabled',
                description: 'Enabled two-factor authentication to secure your account.',
                imagePath: '/public/Badges/2FAbadge.png',
            });
            await this.badgeService.awardBadgeToUser(userId, BADGE_KEYS.TWO_FACTOR_ENABLED);

            return res.status(200).send({ message: 'Two-factor authentication enabled successfully.' });
        } catch (error) {
            if (error instanceof BadRequestException) {
                return res.status(400).send({ message: error.message });
            }
            this.logger.error(`[2FA ENABLE CONFIRM] Error: ${error.message}`, error.stack);
            return res.status(500).send({ message: 'Error enabling 2FA.' });
        }
    }

    async initiateTwoFactorDisable(userId: string, res: Response) {
        try {
            const user = await this.userService.findById(userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }

            if (!user.twoFactorEnabled) {
                return res.status(400).send({ message: 'Two-factor authentication is not enabled for this account.' });
            }

            const email = user.twoFactorEmail || user.email;
            const tokenUserId = `twofactor:disable:${userId}`;
            const code = await this.passwordResetService.createVerificationToken(tokenUserId, email);

            await this.emailService.sendTwoFactorDisableCode(
                email,
                code,
                user.firstname || user.email,
            );

            return res.status(200).send({ message: 'Verification code sent. Please confirm to disable 2FA.' });
        } catch (error) {
            this.logger.error(`[2FA DISABLE INIT] Error: ${error.message}`, error.stack);
            return res.status(500).send({ message: 'Error sending 2FA disable code.' });
        }
    }

    async confirmTwoFactorDisable(userId: string, dto: ConfirmTwoFactorDisableDto, res: Response) {
        try {
            const user = await this.userService.findById(userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }

            if (!user.twoFactorEnabled) {
                return res.status(400).send({ message: 'Two-factor authentication is not enabled for this account.' });
            }

            const email = user.twoFactorEmail || user.email;
            const tokenUserId = `twofactor:disable:${userId}`;
            const submitted = this.normalizeTwoFactorCode(dto.code);

            const isValid = await this.passwordResetService.verifyCode(tokenUserId, email, submitted);
            if (!isValid) {
                return res.status(400).send({ message: 'Invalid or expired verification code.' });
            }

            await this.userService.updateProfile(userId, {
                twoFactorEnabled: false,
                twoFactorEmail: null,
                twoFactorBackupCodesGenerated: false,
                twoFactorBackupCodes: null,
            });

            // Gamification: revoke the 2FA badge when 2FA is disabled
            await this.badgeService.revokeBadgeFromUser(userId, BADGE_KEYS.TWO_FACTOR_ENABLED);

            return res.status(200).send({ message: 'Two-factor authentication disabled successfully.' });
        } catch (error) {
            if (error instanceof BadRequestException) {
                return res.status(400).send({ message: error.message });
            }
            this.logger.error(`[2FA DISABLE] Error: ${error.message}`, error.stack);
            return res.status(500).send({ message: 'Error disabling 2FA.' });
        }
    }

    async downloadTwoFactorBackupCodes(userId: string, res: Response) {
        try {
            const user = await this.userService.findById(userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }
            if (!user.twoFactorEnabled) {
                return res.status(400).send({ message: 'Enable 2FA before generating backup codes.' });
            }
            if (user.twoFactorBackupCodesGenerated) {
                return res.status(400).send({ message: 'Backup codes were already generated for this account.' });
            }

            const codes = this.generateBackupCodes(10);
            const hashes = codes.map((c) => this.hashSha256(this.normalizeTwoFactorCode(c)));

            await this.userService.updateProfile(userId, {
                twoFactorBackupCodesGenerated: true,
                twoFactorBackupCodes: hashes,
            });

            const content =
                `League of Code — 2FA Backup Codes\n` +
                `Account: ${user.email}\n` +
                `Generated: ${new Date().toISOString()}\n\n` +
                `Keep these codes in a safe place. Each code is 7 characters and can be used once if you can't access your email.\n` +
                `Do NOT share these codes with anyone.\n\n` +
                codes.join('\n') +
                `\n`;

            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="loc-2fa-backup-codes.txt"`);
            return res.status(200).send(content);
        } catch (error) {
            this.logger.error(`[2FA BACKUP CODES] Error: ${error.message}`, error.stack);
            return res.status(500).send({ message: 'Error generating backup codes.' });
        }
    }

    async getProfile(userId: string) {
        const user = await this.userService.findById(userId);
        if (!user) return null;
        const { password, twoFactorBackupCodes, ...profile } = user;
        return profile;
    }

    async logout(res: Response) {
        res.clearCookie('access_token', this.accessTokenCookieOptions());
        res.status(200).send({ message: 'Déconnexion réussie' });
    }

    /**
     * Initiate password change - send verification code to email
     */
    async initiatePasswordChange(initiateDto: InitiatePasswordChangeDto, res: Response) {
        try {
            this.logger.log(`Step 1: Received password change request for email: ${initiateDto.email}`);

            const user = await this.userService.findByEmail(initiateDto.email);

            if (!user) {
                this.logger.warn(`Step 2: User not found for email: ${initiateDto.email}`);
                // Don't reveal if email exists (security best practice)
                return res.status(200).send({
                    message: 'If an account exists with this email, a verification code will be sent shortly.',
                });
            }

            this.logger.log(`Step 2: User found: ${user.email}, ID: ${user._id}`);

            // Generate and store verification code
            this.logger.log(`Step 3: Creating verification token...`);
            const code = await this.passwordResetService.createVerificationToken(String(user._id), user.email);
            this.logger.log(`Step 3: Verification token created: ${code}`);

            // Send verification code via email
            this.logger.log(`Step 4: Sending verification email to ${user.email}...`);
            await this.emailService.sendVerificationCode(
                user.email,
                code,
                user.firstname || user.email,
            );
            this.logger.log(`Step 4: Verification email sent successfully`);

            // Log the password change request
            this.logger.log(`[AUDIT] Password change initiated for user: ${user.email}`);

            return res.status(200).send({
                message: 'Verification code sent to your email. Please check your inbox.',
                userId: String(user._id),
            });
        } catch (error) {
            this.logger.error(`Error initiating password change: ${error.message}`, error.stack);
            console.error(error);
            return res.status(500).send({
                message: 'An error occurred while processing your request. Please try again.',
                error: error.message,
            });
        }
    }

    /**
     * Verify code and change password
     */
    async verifyAndChangePassword(verifyDto: VerifyAndChangePasswordDto, res: Response) {
        try {
            // Validate password strength
            if (verifyDto.newPassword.length < 6) {
                return res.status(400).send({
                    message: 'Password must be at least 6 characters long.',
                });
            }

            const user = await this.userService.findById(verifyDto.userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }

            // Verify the code
            const isCodeValid = await this.passwordResetService.verifyCode(
                verifyDto.userId,
                verifyDto.email,
                verifyDto.verificationCode,
            );

            if (!isCodeValid) {
                console.log(
                    `[AUDIT] Failed verification attempt for user: ${verifyDto.email}`,
                );
                return res.status(400).send({
                    message: 'Invalid or expired verification code.',
                });
            }

            // Update the password
            await this.userService.updatePassword(verifyDto.userId, verifyDto.newPassword);

            console.log(`[AUDIT] Password successfully changed for user: ${verifyDto.email}`);

            return res.status(200).send({
                message: 'Password changed successfully.',
            });
        } catch (error) {
            if (error instanceof BadRequestException) {
                return res.status(400).send({ message: error.message });
            }
            console.error('Error changing password:', error);
            return res.status(500).send({
                message: 'An error occurred while changing your password.',
            });
        }
    }

    /**
     * Verify code only (Step 2 of password change)
     * This endpoint ONLY checks if the code is correct without changing the password
     */
    async verifyCodeOnly(verifyDto: VerifyCodeDto, res: Response) {
        try {
            this.logger.log(`[VERIFY CODE] Verifying code for user: ${verifyDto.email}`);

            // Find user to ensure they exist
            const user = await this.userService.findById(verifyDto.userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }

            // Verify the code
            const isCodeValid = await this.passwordResetService.verifyCode(
                verifyDto.userId,
                verifyDto.email,
                verifyDto.verificationCode,
            );

            if (!isCodeValid) {
                this.logger.warn(`[VERIFY CODE] Failed verification attempt for user: ${verifyDto.email}`);
                return res.status(400).send({
                    message: 'Invalid or expired verification code.',
                });
            }

            this.logger.log(`[VERIFY CODE] Code verified successfully for user: ${verifyDto.email}`);
            return res.status(200).send({
                message: 'Verification code is correct. You can now change your password.',
            });
        } catch (error) {
            this.logger.error(`Error verifying code: ${error.message}`, error.stack);
            if (error instanceof BadRequestException) {
                return res.status(400).send({ message: error.message });
            }
            return res.status(500).send({
                message: 'An error occurred while verifying the code.',
                error: error.message,
            });
        }
    }

    /**
     * Change password after code verification (Step 3 of password change)
     * This endpoint assumes code is already verified, just changes the password
     */
    async changePasswordAfterVerification(changeDto: ChangePasswordAfterVerificationDto, res: Response) {
        try {
            this.logger.log(`[CHANGE PASSWORD] Changing password for user: ${changeDto.email}`);

            // Validate password strength
            if (changeDto.newPassword.length < 6) {
                return res.status(400).send({
                    message: 'Password must be at least 6 characters long.',
                });
            }

            const user = await this.userService.findById(changeDto.userId);
            if (!user) {
                return res.status(404).send({ message: 'User not found.' });
            }

            // Update the password
            await this.userService.updatePassword(changeDto.userId, changeDto.newPassword);

            this.logger.log(`[AUDIT] Password successfully changed for user: ${changeDto.email}`);
            return res.status(200).send({
                message: 'Password changed successfully.',
            });
        } catch (error) {
            this.logger.error(`Error changing password: ${error.message}`, error.stack);
            if (error instanceof BadRequestException) {
                return res.status(400).send({ message: error.message });
            }
            return res.status(500).send({
                message: 'An error occurred while changing your password.',
                error: error.message,
            });
        }
    }

    /**
     * Test email service (for debugging)
     */
    async testEmailService(res: Response) {
        try {
            const testEmail = 'test@example.com';
            const testCode = 'TEST123';
            const testName = 'Test User';

            console.log(`[TEST] Starting email test (Brevo API)...`);
            console.log(`[TEST] BREVO_API_KEY: ${process.env.BREVO_API_KEY ? '***HIDDEN***' : 'NOT SET'}`);
            console.log(`[TEST] EMAIL_FROM: ${process.env.EMAIL_FROM || '(default no-reply@leagueofcode.com)'}`);

            await this.emailService.sendVerificationCode(testEmail, testCode, testName);

            console.log(`[TEST] Email test completed successfully`);
            return res.status(200).send({
                message: 'Test email sent successfully. Check your email or spam folder.',
                details: {
                    emailFrom: process.env.EMAIL_FROM || 'League of Code <no-reply@leagueofcode.com>',
                    testEmail: testEmail,
                    timestamp: new Date(),
                },
            });
        } catch (error) {
            console.error(`[TEST] Email test failed:`, error);
            return res.status(500).send({
                message: 'Email test failed.',
                error: error.message || error,
                emailConfig: {
                    brevoApiKey: process.env.BREVO_API_KEY ? '***HIDDEN***' : 'NOT SET',
                    emailFrom: process.env.EMAIL_FROM || 'NOT SET (using default)',
                },
            });
        }
    }
}
