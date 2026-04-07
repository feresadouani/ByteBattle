import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompetitionController } from './competition.controller';
import { CompetitionService } from './competition.service';
import { Competition } from './competition.entity';
import { AiService } from '../ai/ai.service';
import { User } from '../user/User.entity';
import { JwtModule } from '@nestjs/jwt';
import { Game } from '../matchmaking/game.entity';
import { Language } from '../language/language.entity';
import { BadgeModule } from '../badge/badge.module';
import { CompetitionGateway } from './competition.gateway';
import { CodeRunnerModule } from '../code-runner/code-runner.module';
import { RankModule } from '../rank/rank.module';
import { UserModule } from '../user/user.module';

@Module({
    imports: [
        JwtModule.register({
            secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
            signOptions: { expiresIn: '1d' },
        }),
        TypeOrmModule.forFeature([Competition, User, Game, Language]),
        BadgeModule,
        CodeRunnerModule,
        RankModule,
        UserModule,
    ],


    controllers: [CompetitionController],
    providers: [CompetitionService, AiService, CompetitionGateway],
    exports: [CompetitionService],
})
export class CompetitionModule { }
