import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectReviewController } from './project-review.controller';
import { ProjectReview } from './project-review.entity';
import { ProjectReviewService } from './project-review.service';

@Module({
  imports: [TypeOrmModule.forFeature([ProjectReview])],
  controllers: [ProjectReviewController],
  providers: [ProjectReviewService],
})
export class ProjectReviewModule {}
