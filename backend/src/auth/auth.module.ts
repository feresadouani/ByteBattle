import { Global, Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { PasswordResetService } from './password-reset.service';
import { PasswordResetToken } from './password-reset-token.entity';
import { PasswordChangeRateLimitMiddleware, VerificationCodeRateLimitMiddleware } from './rate-limit.middleware';
import { UserModule } from '../user/user.module';
import { BadgeModule } from '../badge/badge.module';

function parseExpiresIn(value: string): number {
  const match = value.match(/^(\d+)([smhd])?$/);
  if (!match) return 86400;
  const n = parseInt(match[1], 10);
  const unit = match[2] || 's';
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return n * (multipliers[unit] ?? 1);
}

@Global()
@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
      signOptions: process.env.JWT_EXPIRESIN 
        ? { expiresIn: parseExpiresIn(process.env.JWT_EXPIRESIN) }
        : {},
    }),
    UserModule,
    BadgeModule,
    TypeOrmModule.forFeature([PasswordResetToken]),
  ],
  controllers: [AuthController],
  providers: [AuthService, EmailService, PasswordResetService],
  exports: [JwtModule],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Re-enable rate limiting
    consumer
      .apply(PasswordChangeRateLimitMiddleware)
      .forRoutes('auth/password-change/initiate');

    consumer
      .apply(VerificationCodeRateLimitMiddleware)
      .forRoutes('auth/password-change/verify-code');
  }
}
