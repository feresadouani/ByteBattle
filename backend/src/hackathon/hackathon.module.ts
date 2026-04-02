import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Hackathon } from './hackathon.entity';
import { HackathonController } from './hackathon.controller';
import { HackathonService } from './hackathon.service';

@Module({
  imports: [TypeOrmModule.forFeature([Hackathon])],
  controllers: [HackathonController],
  providers: [HackathonService],
  exports: [HackathonService],
})
export class HackathonModule {}
