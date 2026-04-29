import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { UserModule } from '../user/user.module';
import { SupportController } from './support.controller';
import { SupportGateway } from './support.gateway';
import { SupportRealtimeService } from './support-realtime.service';
import { SupportService } from './support.service';
import { SupportTicket } from './support-ticket.entity';
import { AiService } from '../ai/ai.service';

@Module({
  imports: [TypeOrmModule.forFeature([SupportTicket]), UserModule, AuthModule],
  controllers: [SupportController],
  providers: [SupportService, SupportGateway, SupportRealtimeService, AiService],
})
export class SupportModule { }
