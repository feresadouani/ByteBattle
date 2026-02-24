import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository } from 'typeorm';
import * as crypto from 'crypto';
import { PasswordResetToken } from './password-reset-token.entity';

@Injectable()
export class PasswordResetService {
    private readonly CODE_EXPIRY_MINUTES = 10;
    private readonly MAX_ATTEMPTS = 5;
    private readonly ATTEMPT_WINDOW_MINUTES = 15;

    constructor(
        @InjectRepository(PasswordResetToken)
        private readonly tokenRepository: MongoRepository<PasswordResetToken>,
    ) {}

    /**
     * Generate a unique verification code
     */
    generateVerificationCode(): string {
        return crypto.randomBytes(3).toString('hex').toUpperCase();
    }

    /**
     * Hash the verification code for storage
     */
    hashCode(code: string): string {
        return crypto.createHash('sha256').update(code).digest('hex');
    }

    /**
     * Create and store a verification token
     */
    async createVerificationToken(userId: string, email: string): Promise<string> {
        // Invalidate any existing non-used tokens for this user
        await this.tokenRepository.updateMany(
            { userId: userId, isUsed: false },
            { $set: { isUsed: true, usedAt: new Date() } },
        );

        const code = this.generateVerificationCode();
        const hashedCode = this.hashCode(code);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + this.CODE_EXPIRY_MINUTES * 60 * 1000);

        const token = this.tokenRepository.create({
            userId: userId,
            email,
            verificationCode: hashedCode,
            isUsed: false,
            createdAt: now,
            expiresAt,
            attemptCount: 0,
        });

        await this.tokenRepository.save(token);
        return code; // Return the plain code to send via email
    }

    /**
     * Verify the provided code against stored token
     */
    async verifyCode(userId: string, email: string, code: string): Promise<boolean> {
        const token = await this.tokenRepository.findOne({
            where: {
                userId: userId,
                email,
                isUsed: false,
            },
        });

        if (!token) {
            throw new NotFoundException('No valid verification code found for this user');
        }

        // Check if token has expired
        if (token.expiresAt < new Date()) {
            throw new BadRequestException('Verification code has expired. Please request a new one.');
        }

        // Check rate limiting
        if (this.isRateLimited(token)) {
            throw new BadRequestException(
                'Too many failed verification attempts. Please request a new code.',
            );
        }

        const hashedCode = this.hashCode(code);
        const isValid = hashedCode === token.verificationCode;

        if (!isValid) {
            // Increment attempt count
            token.attemptCount++;
            token.lastAttemptAt = new Date();
            await this.tokenRepository.save(token);
        } else {
            // Mark token as used
            token.isUsed = true;
            token.usedAt = new Date();
            await this.tokenRepository.save(token);
        }

        return isValid;
    }

    /**
     * Check if token has exceeded maximum failed attempts
     */
    private isRateLimited(token: PasswordResetToken): boolean {
        if (token.attemptCount >= this.MAX_ATTEMPTS) {
            const now = new Date();
            const lastAttempt = token.lastAttemptAt ? new Date(token.lastAttemptAt) : null;

            if (lastAttempt) {
                const minutesSinceLastAttempt = (now.getTime() - lastAttempt.getTime()) / (1000 * 60);
                return minutesSinceLastAttempt < this.ATTEMPT_WINDOW_MINUTES;
            }
            return true;
        }
        return false;
    }

    /**
     * Clean up expired tokens (periodic cleanup)
     */
    async cleanupExpiredTokens(): Promise<number> {
        const result = await this.tokenRepository.deleteMany({
            expiresAt: { $lt: new Date() },
        });
        return result.deletedCount || 0;
    }

    /**
     * Get token info for logging/auditing
     */
    async getTokenInfo(userId: string, email: string) {
        const token = await this.tokenRepository.findOne({
            where: {
                userId: userId,
                email,
            },
            order: { createdAt: 'DESC' },
        });

        if (!token) {
            return null;
        }

        return {
            createdAt: token.createdAt,
            expiresAt: token.expiresAt,
            isUsed: token.isUsed,
            attemptCount: token.attemptCount,
            lastAttemptAt: token.lastAttemptAt,
        };
    }
}
