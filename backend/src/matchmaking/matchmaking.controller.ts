import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Game } from './game.entity';

@Controller('matchmaking')
export class MatchmakingController {
  constructor(@InjectRepository(Game) private readonly gameRepo: Repository<Game>) {}

  @Get('matches')
  async recentMatches() {
    return this.gameRepo.find({ order: { createdAt: 'DESC' }, take: 20 });
  }
}
