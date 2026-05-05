import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildTypeOrmMongoConfig } from './config/database.config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthGuard } from './auth/auth.guard';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { User } from './user/User.entity';
import { CompetitionModule } from './competition/competition.module';
import { Competition } from './competition/competition.entity';
import { ChallengeModule } from './challenge/challenge.module';
import { Challenge } from './challenge/challenge.entity';
import { LanguageModule } from './language/language.module';
import { Language } from './language/language.entity';
import { MatchmakingModule } from './matchmaking/matchmaking.module';
import { Game } from './matchmaking/game.entity';
import { PasswordResetToken } from './auth/password-reset-token.entity';
import { RankModule } from './rank/rank.module';
import { Rank } from './rank/rank.entity';
import { SupportModule } from './support/support.module';
import { SupportTicket } from './support/support-ticket.entity';
import { PathLevelModule } from './path-level/path-level.module';
import { PathLevel } from './path-level/path-level.entity';
import { BadgeModule } from './badge/badge.module';
import { Badge } from './badge/badge.entity';
import { UserBadge } from './badge/user-badge.entity';
import { QuizModule } from './quiz/quiz.module';
import { Quiz } from './quiz/quiz.entity';
import { QuizResult } from './quiz/quiz-result.entity';
import { AssistantModule } from './assistant/assistant.module';
import { AssistantConversation } from './assistant/assistant-conversation.entity';
import { ProjectReviewModule } from './project-review/project-review.module';
import { ProjectReview } from './project-review/project-review.entity';
import { HackathonModule } from './hackathon/hackathon.module';
import { Hackathon } from './hackathon/hackathon.entity';
import { AdminModule } from './admin/admin.module';
import { SoloStageModule } from './solo-stage/solo-stage.module';
import { SoloStage } from './solo-stage/solo-stage.entity';
import { SoloStageProgress } from './solo-stage/solo-stage-progress.entity';
import { MlModule } from './ml/ml.module';
import { MetricsModule } from './metrics/metrics.module';

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      serveRoot: '/public',
      serveStaticOptions: {
        maxAge: 86400 * 7, // 7 days in seconds - browser caches and reuses, one request per week
        setHeaders: (res) => {
          res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
        },
      },
    }),
    TypeOrmModule.forRoot(
      buildTypeOrmMongoConfig([
        User,
        Competition,
        Challenge,
        Language,
        Game,
        PasswordResetToken,
        Rank,
        SupportTicket,
        PathLevel,
        Badge,
        UserBadge,
        Quiz,
        QuizResult,
        AssistantConversation,
        ProjectReview,
        SoloStage,
        SoloStageProgress,
        Hackathon,
      ]),
    ),
    AuthModule,
    UserModule,
    CompetitionModule,
    ChallengeModule,
    LanguageModule,
    MatchmakingModule,
    RankModule,
    SupportModule,
    PathLevelModule,
    BadgeModule,
    QuizModule,
    AssistantModule,
    ProjectReviewModule,
    HackathonModule,
    AdminModule,
    SoloStageModule,
    MlModule,
    MetricsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
})
export class AppModule { 
  constructor() {
    console.log('[AppModule] Initializing...');
  }
}