import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SoloStage } from './solo-stage.entity';
import { SoloStageProgress } from './solo-stage-progress.entity';
import { SoloStageController } from './solo-stage.controller';
import { SoloStageService } from './solo-stage.service';
import { CodeRunnerModule } from '../code-runner/code-runner.module';
import { SoloStageAiService } from './solo-stage-ai.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [TypeOrmModule.forFeature([SoloStage, SoloStageProgress]), CodeRunnerModule, AuthModule],
  controllers: [SoloStageController],
  providers: [SoloStageService, SoloStageAiService],
})
export class SoloStageModule {}

