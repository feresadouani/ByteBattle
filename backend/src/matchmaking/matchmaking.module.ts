import { Module } from '@nestjs/common';
import { MatchmakingGateway } from './matchmaking.gateway';
import { MatchmakingService } from './matchmaking.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Game } from './game.entity';
import { MatchmakingController } from './matchmaking.controller';
import { CompetitionModule } from '../competition/competition.module';

@Module({
  imports: [TypeOrmModule.forFeature([Game]), CompetitionModule],
  controllers: [MatchmakingController],
  providers: [MatchmakingGateway, MatchmakingService],
  exports: [MatchmakingService],
})
export class MatchmakingModule {}
