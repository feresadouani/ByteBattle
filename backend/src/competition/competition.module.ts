import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompetitionController } from './competition.controller';
import { CompetitionService } from './competition.service';
import { Competition } from './competition.entity';
import { AiService } from '../ai/ai.service';
import { User } from '../user/User.entity';
import { JwtModule } from '@nestjs/jwt';
import { CodeRunnerModule } from '../code-runner/code-runner.module';

@Module({
    imports: [
        JwtModule.register({
            secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
            signOptions: { expiresIn: '1d' },
        }),
        TypeOrmModule.forFeature([Competition, User]),
        CodeRunnerModule,
    ],
    controllers: [CompetitionController],
    providers: [CompetitionService, AiService],
    exports: [CompetitionService],
})
export class CompetitionModule { }
