import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Quiz } from './quiz.entity';
import { QuizResult } from './quiz-result.entity';
import { AiQuizService } from './aiQuiz.service';
import { QuizController } from './quiz.controller';
import { AuthModule } from '../auth/auth.module';
import { BadgeModule } from '../badge/badge.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Quiz, QuizResult]),
    AuthModule,
    BadgeModule,
  ],
  providers: [AiQuizService],
  controllers: [QuizController],
})
export class QuizModule {}
