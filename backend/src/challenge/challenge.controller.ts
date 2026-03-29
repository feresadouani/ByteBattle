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

    @UseGuards(AuthGuard)
    @Post(':id/run')
    async runChallenge(@Param('id') id: string, @Body() body: { solution: string; stdin?: string }) {
        return this.challengeService.runSolution(id, body.solution, body.stdin);
    }

    @UseGuards(AuthGuard)
    @Post(':id/submit')
    async submitChallenge(@Param('id') id: string, @Body() body: { solution: string }) {
        return this.challengeService.submitSolution(id, body.solution);
    }

    @UseGuards(AuthGuard)
    @Post(':id/hint')
    async hintChallenge(@Param('id') id: string, @Body() body: { solution?: string }) {
        return this.challengeService.getHint(id, body?.solution);
    }

    @UseGuards(AuthGuard, AdminGuard)
    @Post()
    async createChallenge(@Request() req: { user?: { sub?: string } }, @Body() dto: CreateChallengeDto) {
        return this.challengeService.create(dto, req.user?.sub);
    }
}
