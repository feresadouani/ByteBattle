import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { MongoRepository } from 'typeorm';
import { UserRole } from '../user/User.entity';
import { CreateProjectReviewDto } from './dto/create-project-review.dto';
import { FinalizeProjectReviewDto } from './dto/finalize-project-review.dto';
import {
  ProjectReview,
  ProjectReviewStatus,
  ReviewEvaluationResult,
} from './project-review.entity';

type Requester = {
  sub: string;
  email?: string;
  role?: UserRole | 'ADMIN' | 'USER';
};

@Injectable()
export class ProjectReviewService {
  constructor(
    @InjectRepository(ProjectReview)
    private readonly reviewRepo: MongoRepository<ProjectReview>,
  ) {}

  private isAdmin(requester: Requester): boolean {
    return String(requester?.role) === UserRole.ADMIN;
  }

  private normalizeRepoUrl(repoUrl: string): string {
    return repoUrl.trim();
  }

  private toPublicView(review: ProjectReview) {
    if (review.status !== ProjectReviewStatus.FINALIZED || !review.finalEvaluation) {
      return {
        id: String(review._id),
        repoUrl: review.repoUrl,
        status: review.status,
        createdAt: review.createdAt,
        updatedAt: review.updatedAt,
      };
    }

    return {
      id: String(review._id),
      repoUrl: review.repoUrl,
      status: review.status,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      finalizedAt: review.finalizedAt,
      result: review.finalEvaluation,
    };
  }

  private toAdminView(review: ProjectReview) {
    return {
      id: String(review._id),
      repoUrl: review.repoUrl,
      status: review.status,
      finalEvaluation: review.finalEvaluation,
      createdById: review.createdById,
      createdByEmail: review.createdByEmail,
      finalizedById: review.finalizedById,
      finalizedAt: review.finalizedAt,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  }

  async createSubmission(dto: CreateProjectReviewDto, requester: Requester) {
    const now = new Date().toISOString();
    const review = this.reviewRepo.create({
      repoUrl: this.normalizeRepoUrl(dto.repoUrl),
      createdById: requester.sub,
      createdByEmail: requester.email || undefined,
      status: ProjectReviewStatus.UNDER_REVIEW,
      aiEvaluation: null,
      aiError: null,
      finalEvaluation: null,
      finalizedById: undefined,
      finalizedAt: undefined,
      createdAt: now,
      updatedAt: now,
    });

    const saved = await this.reviewRepo.save(review as any);

    return this.toPublicView(saved);
  }

  async listMySubmissions(requester: Requester) {
    const reviews = await this.reviewRepo.find({
      where: { createdById: requester.sub },
      order: { createdAt: 'DESC' as any },
    } as any);

    return reviews.map((review) => this.toPublicView(review));
  }

  private async getByIdOrThrow(id: string): Promise<ProjectReview> {
    if (!ObjectId.isValid(id)) {
      throw new NotFoundException('Submission not found');
    }
    const review = await this.reviewRepo.findOne({ where: { _id: new ObjectId(id) } } as any);
    if (!review) {
      throw new NotFoundException('Submission not found');
    }
    return review;
  }

  async getSubmissionForRequester(id: string, requester: Requester) {
    const review = await this.getByIdOrThrow(id);

    if (this.isAdmin(requester)) {
      return this.toAdminView(review);
    }

    if (String(review.createdById) !== String(requester.sub)) {
      throw new ForbiddenException('Access denied');
    }

    return this.toPublicView(review);
  }

  async listAllForAdmin(requester: Requester) {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }

    const reviews = await this.reviewRepo.find({ order: { createdAt: 'DESC' as any } } as any);
    return reviews.map((review) => this.toAdminView(review));
  }

  async finalizeSubmission(id: string, dto: FinalizeProjectReviewDto, requester: Requester) {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }

    const review = await this.getByIdOrThrow(id);
    const now = new Date().toISOString();

    review.finalEvaluation = {
      scores: {
        innovation: dto.scores.innovation,
        code_quality: dto.scores.code_quality,
        documentation: dto.scores.documentation,
        functionality: dto.scores.functionality,
        design: dto.scores.design,
      },
      feedback: {
        innovation: dto.feedback.innovation.trim(),
        code_quality: dto.feedback.code_quality.trim(),
        documentation: dto.feedback.documentation.trim(),
        functionality: dto.feedback.functionality.trim(),
        design: dto.feedback.design.trim(),
      },
      summary: dto.summary.trim(),
      status: 'AI_REVIEW_COMPLETE',
    };

    review.status = ProjectReviewStatus.FINALIZED;
    review.finalizedById = requester.sub;
    review.finalizedAt = now;
    review.updatedAt = now;

    const saved = await this.reviewRepo.save(review as any);
    return this.toAdminView(saved);
  }

  async deleteSubmission(id: string, requester: Requester) {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }

    const review = await this.getByIdOrThrow(id);
    await this.reviewRepo.deleteOne({ _id: review._id } as any);
    return { deleted: true, id: String(review._id) };
  }
}
