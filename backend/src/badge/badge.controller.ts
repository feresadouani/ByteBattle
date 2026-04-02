import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { BadgeService } from './badge.service';
import { AdminGuard } from '../auth/admin.guard';

@Controller('badges')
export class BadgeController {
  constructor(private readonly badgeService: BadgeService) {}

  @UseGuards(AdminGuard)
  @Get()
  async getAllBadges() {
    return this.badgeService.getAllBadgeDefinitions();
  }

  @UseGuards(AdminGuard)
  @Get('users-stats')
  async getUsersBadgeStats() {
    return this.badgeService.getUsersBadgeStats();
  }

  @Get('me')
  async getMyBadges(@Req() req: Request & { user?: { sub?: string } }, @Res() res: Response) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Non authentifié' });
    const badges = await this.badgeService.getBadgesForUser(sub);
    return res.status(200).json(badges);
  }
}
