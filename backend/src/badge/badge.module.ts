import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Badge } from './badge.entity';
import { UserBadge } from './user-badge.entity';
import { User } from '../user/User.entity';
import { Competition } from '../competition/competition.entity';
import { QuizResult } from '../quiz/quiz-result.entity';
import { ProjectReview } from '../project-review/project-review.entity';
import { SoloStageProgress } from '../solo-stage/solo-stage-progress.entity';
import { BadgeService } from './badge.service';
import { BadgeController } from './badge.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Badge, UserBadge, User, Competition, QuizResult, ProjectReview, SoloStageProgress])],
  controllers: [BadgeController],
  providers: [BadgeService],
  exports: [BadgeService],
})
export class BadgeModule {}
