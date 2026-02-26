import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { UserModule } from '../user/user.module';
import { SupportController } from './support.controller';
import { SupportGateway } from './support.gateway';
import { SupportRealtimeService } from './support-realtime.service';
import { SupportService } from './support.service';
import { SupportTicket } from './support-ticket.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SupportTicket]), UserModule, AuthModule],
  controllers: [SupportController],
  providers: [SupportService, SupportGateway, SupportRealtimeService],
})
export class SupportModule { }
