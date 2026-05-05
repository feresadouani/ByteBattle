import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuizResult } from '../quiz/quiz-result.entity';
import { SoloStageProgress } from '../solo-stage/solo-stage-progress.entity';
import { Competition } from '../competition/competition.entity';
import { User } from '../user/User.entity';
import { MlService } from './ml.service';
import { MlController } from './ml.controller';

@Module({
  imports: [TypeOrmModule.forFeature([QuizResult, SoloStageProgress, Competition, User])],
  controllers: [MlController],
  providers: [MlService],
})
export class MlModule {}
