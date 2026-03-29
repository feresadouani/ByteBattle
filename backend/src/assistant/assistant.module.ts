import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssistantConversation } from './assistant-conversation.entity';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { User } from '../user/User.entity';
import { QuizResult } from '../quiz/quiz-result.entity';
import { Game } from '../matchmaking/game.entity';
import { SupportTicket } from '../support/support-ticket.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AssistantConversation, User, QuizResult, Game, SupportTicket])],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
