import { BadRequestException, Controller, Get, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { MlService } from './ml.service';

@Controller('ml')
export class MlController {
  constructor(private readonly mlService: MlService) {}

  @Get('coder-type')
  getCoderType(@Req() req: Request & { user?: { sub?: string } }) {
    const userId = req.user?.sub ?? '';
    return this.mlService.getCoderType(userId);
  }

  @Get('predict-winner')
  predictWinner(
    @Query('p1') player1Id: string,
    @Query('p2') player2Id: string,
  ) {
    if (!player1Id || !player2Id) {
      throw new BadRequestException('Both p1 and p2 query params are required.');
    }
    return this.mlService.predictWinner(player1Id, player2Id);
  }
}
