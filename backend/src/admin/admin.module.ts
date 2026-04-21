import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { User } from '../user/User.entity';
import { Challenge } from '../challenge/challenge.entity';
import { Competition } from '../competition/competition.entity';
import { SupportTicket } from '../support/support-ticket.entity';
import { Quiz } from '../quiz/quiz.entity';
import { QuizResult } from '../quiz/quiz-result.entity';
import { Game } from '../matchmaking/game.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Challenge, Competition, SupportTicket, Quiz, QuizResult, Game]),
    AuthModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
