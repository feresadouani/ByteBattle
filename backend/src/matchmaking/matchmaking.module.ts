import { Module } from '@nestjs/common';
import { MatchmakingGateway } from './matchmaking.gateway';
import { MatchmakingService } from './matchmaking.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Game } from './game.entity';
import { MatchmakingController } from './matchmaking.controller';
import { CompetitionModule } from '../competition/competition.module';
import { RankModule } from '../rank/rank.module';
import { UserModule } from '../user/user.module';
import { Language } from '../language/language.entity';
import { User } from '../user/User.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Game, Language, User]),
    CompetitionModule,
    RankModule,
    UserModule,
  ],
  controllers: [MatchmakingController],
  providers: [MatchmakingGateway, MatchmakingService],
  exports: [MatchmakingService],
})
export class MatchmakingModule {}
