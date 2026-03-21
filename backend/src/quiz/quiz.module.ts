import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Quiz } from './quiz.entity';
import { QuizResult } from './quiz-result.entity';
import { AiQuizService } from './aiQuiz.service';
import { QuizController } from './quiz.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Quiz, QuizResult]),
    AuthModule,
  ],
  providers: [AiQuizService],
  controllers: [QuizController],
})
export class QuizModule {}
