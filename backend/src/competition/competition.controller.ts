import { Body, Controller, Post, Param, UseGuards, Request, Get, Query, Patch } from '@nestjs/common';

import { CompetitionService } from './competition.service';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { CreateCompetitionDto } from './dto/create-competition.dto';
import { JoinByCodeDto } from './dto/join-by-code.dto';
import { SubmitSolutionDto } from './dto/submit-solution.dto';

@Controller('competitions')
export class CompetitionController {
    constructor(private competitionService: CompetitionService) { }

    /**
     * Create a new competition with full details
     */
    @UseGuards(AuthGuard)
    @Post()
    async createCompetition(@Request() req, @Body() createDto: CreateCompetitionDto) {
        return this.competitionService.createCompetition(req.user.sub, createDto);
    }

    /**
     * Join a competition by 4-digit code
     */
    @UseGuards(AuthGuard)
    @Post('join-code')
    async joinByCode(@Request() req, @Body() joinDto: JoinByCodeDto) {
        return this.competitionService.joinByCode(req.user.sub, joinDto.joinCode);
    }

    /**
     * Get competition by join code
     */
    @UseGuards(AuthGuard)
    @Get('code/:code')
    async getCompetitionByCode(@Param('code') code: string) {
        return this.competitionService.getCompetitionByCode(code);
    }

    /**
     * Get competition by ID
     */
    @UseGuards(AuthGuard)
    @Get(':id')
    async getCompetition(@Param('id') id: string) {
        return this.competitionService.getCompetitionForClient(id);
    }

    /**
     * Start the competition (host only)
     */
    @UseGuards(AuthGuard)
    @Post(':id/start')
    async startCompetition(@Param('id') id: string, @Request() req) {
        return this.competitionService.startCompetition(id, req.user.sub);
    }

    /**
     * Submit a solution
     */
    @UseGuards(AuthGuard)
    @Post(':id/submit')
    async submitSolution(@Param('id') id: string, @Request() req, @Body() submitDto: SubmitSolutionDto) {
        return this.competitionService.submitSolution(id, req.user.sub, submitDto.solution);
    }

    /**
     * Run / test code without submitting (for testing during competition)
     */
    @UseGuards(AuthGuard)
    @Post(':id/run')
    async runSolution(
        @Param('id') id: string,
        @Request() req,
        @Body() body: { solution: string; stdin?: string },
    ) {
        return this.competitionService.runSolution(id, req.user.sub, body.solution, body.stdin);
    }

    /**
     * Get an AI hint for the current challenge (during battle only)
     */
    @UseGuards(AuthGuard)
    @Post(':id/hint')
    async getHint(@Param('id') id: string, @Request() req, @Body() body: { solution?: string }) {
        return this.competitionService.getHint(id, req.user.sub, body?.solution);
    }

    /**
     * Admin manual grading for Hackathons
     */
    @UseGuards(AuthGuard)
    @Post(':id/grade/:userId')
    async gradeSubmission(
        @Param('id') id: string,
        @Param('userId') userId: string,
        @Request() req,
        @Body() body: { score: number; feedback: string },
    ) {
        return this.competitionService.gradeSubmission(id, req.user.sub, userId, body.score, body.feedback);
    }

    /**
     * End the competition (host only)
     */
    @UseGuards(AuthGuard)
    @Post(':id/end')
    async endCompetition(@Param('id') id: string, @Request() req) {
        return this.competitionService.endCompetition(id, req.user.sub);
    }

    /**
     * Set ready status in lobby
     */
    @UseGuards(AuthGuard)
    @Patch(':id/ready')
    async setReady(@Param('id') id: string, @Request() req, @Body() body: { ready: boolean }) {
        return this.competitionService.setReady(id, req.user.sub, body.ready);
    }

    /**
     * Kick a participant from the lobby (host only)
     */
    @UseGuards(AuthGuard)
    @Post(':id/kick')
    async kickParticipant(@Param('id') id: string, @Request() req, @Body() body: { userId: string }) {
        return this.competitionService.kickParticipant(id, req.user.sub, body.userId);
    }

    /**
     * Leave lobby (remove self from participants)
     */
    @UseGuards(AuthGuard)
    @Post(':id/leave')
    async leaveLobby(@Param('id') id: string, @Request() req) {
        return this.competitionService.leaveLobby(id, req.user.sub);
    }

    /**
     * Get lobby with participant details (names, ready status)
     */
    @UseGuards(AuthGuard)
    @Get(':id/lobby')
    async getLobbyDetails(@Param('id') id: string) {
        return this.competitionService.getLobbyDetails(id);
    }

    /**
     * Give up on a competition (normal or cheat forfeit)
     */
    @UseGuards(AuthGuard)
    @Post(':id/give-up')
    async giveUp(@Param('id') id: string, @Body() body: any, @Request() req) {
        const isCheat = body?.isCheat || false;
        const cheatReason = body?.reason || undefined;
        return this.competitionService.giveUp(id, req.user.sub, isCheat, cheatReason);
    }

    /**
     * Generate an AI problem
     */
    @UseGuards(AuthGuard)
    @Get('ai/generate')
    async generateAIProblem(@Query('language') language: string, @Query('difficulty') difficulty: string) {
        return this.competitionService.generateAIProblem(language, difficulty);
    }


    /**
     * Get user's competitions
     */
    @UseGuards(AuthGuard)
    @Get('my/active')
    async getMyActiveCompetition(@Request() req) {
        return this.competitionService.getMyActiveCompetition(req.user.sub);
    }

    /**
     * Get user's competitions
     */
    @UseGuards(AuthGuard)
    @Get('my/all')
    async getMyCompetitions(@Request() req) {
        return this.competitionService.getMyCompetitions(req.user.sub);
    }

    /**
     * Get all competitions - Admin only
     */
    @UseGuards(AuthGuard, AdminGuard)
    @Get('admin/all')
    async getAllCompetitions() {
        return this.competitionService.getAllCompetitions();
    }

    // Legacy endpoints for backward compatibility
    @UseGuards(AuthGuard)
    @Post('legacy/create')
    async createLobby(@Request() req) {
        return this.competitionService.createLobby(req.user.sub);
    }

    @UseGuards(AuthGuard)
    @Post('legacy/:id/join')
    async joinLobby(@Param('id') id: string, @Request() req) {
        return this.competitionService.joinLobby(id, req.user.sub);
    }
}
