import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ChallengeService } from './challenge.service';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { CreateChallengeDto } from './dto/create-challenge.dto';

@Controller('challenges')
export class ChallengeController {
    constructor(private challengeService: ChallengeService) { }

    @UseGuards(AuthGuard)
    @Get()
    async getAllChallenges() {
        return this.challengeService.findAll();
    }

    @UseGuards(AuthGuard)
    @Get(':id')
    async getChallenge(@Param('id') id: string) {
        return this.challengeService.findOne(id);
    }

    @UseGuards(AuthGuard, AdminGuard)
    @Post()
    async createChallenge(@Request() req: { user?: { sub?: string } }, @Body() dto: CreateChallengeDto) {
        return this.challengeService.create(dto, req.user?.sub);
    }
}
