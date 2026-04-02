import { Body, Controller, Get, Param, Post, Query, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { SoloStageService } from './solo-stage.service';
import { CreateSoloStageDto } from './dto/create-solo-stage.dto';
import { SubmitSoloStageDto } from './dto/submit-solo-stage.dto';

@Controller('solo')
export class SoloStageController {
  constructor(private readonly soloStageService: SoloStageService) {}

  @UseGuards(AuthGuard)
  @Get('stages')
  async listStages(@Request() req, @Query('language') language?: string) {
    return this.soloStageService.listStagesForUser(req.user.sub, language);
  }

  @UseGuards(AuthGuard)
  @Get('stages/:id')
  async getStage(@Param('id') id: string) {
    const stage = await this.soloStageService.getStage(id);
    return { ...stage, _id: String(stage._id) };
  }

  @UseGuards(AuthGuard)
  @Post('stages/:id/run')
  async runStage(@Request() req, @Param('id') id: string, @Body() body: SubmitSoloStageDto) {
    return this.soloStageService.runStage(req.user.sub, id, body.solution, body.stdin);
  }

  @UseGuards(AuthGuard)
  @Post('stages/:id/submit')
  async submitStage(@Request() req, @Param('id') id: string, @Body() body: SubmitSoloStageDto) {
    return this.soloStageService.submitStage(req.user.sub, id, body.solution);
  }

  // Admin: create stages
  @UseGuards(AuthGuard, AdminGuard)
  @Post('stages')
  async createStage(@Body() dto: CreateSoloStageDto) {
    return this.soloStageService.createStage(dto);
  }
}

