import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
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
import { AdminModule } from './admin/admin.module';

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
    TypeOrmModule.forRoot({
      type: 'mongodb',
      url: process.env.DATABASE_URL || 'mongodb://localhost:27017/LeagueOfCodes',
      entities: [User, Competition, Challenge, Language, Game, PasswordResetToken, Rank, SupportTicket, PathLevel],
      synchronize: true,
      logging: true,
    }),
    AuthModule,
    UserModule,
    CompetitionModule,
    ChallengeModule,
    LanguageModule,
    MatchmakingModule,
    RankModule,
    SupportModule,
    PathLevelModule,
    AdminModule,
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