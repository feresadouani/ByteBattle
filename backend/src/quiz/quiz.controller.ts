import { Controller, Post, Get, Body, Param, UseGuards, Request, BadRequestException } from '@nestjs/common';
import { AiQuizService } from './aiQuiz.service';
import { AuthGuard } from '../auth/auth.guard';
import { Public } from '../auth/public.decorator';

@Controller('quiz')
export class QuizController {
  constructor(private readonly aiQuizService: AiQuizService) {}

  @Post('generate')
  @Public()
  async generateQuiz(@Body() body: { language: string; difficulty?: string; numQuestions?: number }) {
    const { language, difficulty, numQuestions } = body;
    if (!language) {
      throw new BadRequestException('Language is required');
    }
    return await this.aiQuizService.generateQuiz(language, difficulty || 'medium', numQuestions || 10);
  }

  @Get(':id')
  @Public()
  async getQuiz(@Param('id') quizId: string) {
    const quiz = await this.aiQuizService.getQuiz(quizId);
    if (!quiz) {
      throw new BadRequestException('Quiz not found');
    }
    return quiz;
  }

  @Post('submit')
  @UseGuards(AuthGuard)
  async submitQuiz(@Request() req: any, @Body() body: any) {
    const { quizId, answers, timeSpent } = body;
    const userId = req.user.sub;

    if (!quizId || !answers || !Array.isArray(answers)) {
      throw new BadRequestException('Invalid quiz submission');
    }

    return await this.aiQuizService.submitQuiz(userId, quizId, answers, timeSpent || 0);
  }

  @Get('result/:resultId')
  @UseGuards(AuthGuard)
  async getQuizResult(@Request() req: any, @Param('resultId') resultId: string) {
    const result = await this.aiQuizService.getQuizResult(resultId);
    if (!result) {
      throw new BadRequestException('Result not found');
    }

    // Verify ownership
    if (result.userId !== req.user.sub) {
      throw new BadRequestException('Unauthorized');
    }

    return result;
  }

  @Get('user/history')
  @UseGuards(AuthGuard)
  async getUserQuizzes(@Request() req: any) {
    const userId = req.user.sub;
    return await this.aiQuizService.getUserQuizzes(userId);
  }
}
