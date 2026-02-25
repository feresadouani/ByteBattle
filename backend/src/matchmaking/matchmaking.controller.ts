import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Game } from './game.entity';

@Controller('matchmaking')
export class MatchmakingController {
  constructor(@InjectRepository(Game) private readonly gameRepo: Repository<Game>) {}

  @Get('matches')
  async recentMatches() {
    const matches = await this.gameRepo.find({
      order: { createdAt: 'DESC' },
      take: 20,
    });

    console.log('[MatchmakingController] Retrieved', matches.length, 'matches');
    matches.forEach((match, idx) => {
      console.log(`[Match ${idx}]:`, {
        _id: match._id,
        playerNames: match.playerNames,
        createdAt: match.createdAt,
      });
    });

    // Return only the cleaned fields (no `players` property)
    return matches.map(match => ({
      _id: match._id,
      playerNames: match.playerNames || [],
      settings: match.settings || {},
      createdAt: match.createdAt,
      result: match.result || null,
    }));
  }
}
