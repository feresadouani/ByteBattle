import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ChallengeController } from './challenge.controller';
import { ChallengeService } from './challenge.service';
import { Challenge } from './challenge.entity';
import { AiService } from '../ai/ai.service';
import { CodeRunnerModule } from '../code-runner/code-runner.module';

@Module({
    imports: [
        JwtModule.register({
            secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
            signOptions: { expiresIn: '1d' },
        }),
        TypeOrmModule.forFeature([Challenge]),
        CodeRunnerModule,
    ],
    controllers: [ChallengeController],
    providers: [ChallengeService, AiService],
    exports: [ChallengeService],
})
export class ChallengeModule { }
