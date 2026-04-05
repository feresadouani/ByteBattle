import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { MongoRepository } from 'typeorm';
import { BadgeService } from '../badge/badge.service';
import { HackathonService } from '../hackathon/hackathon.service';
import { HackathonParticipationKind } from '../hackathon/hackathon.entity';
import { UserRole } from '../user/User.entity';
import {
  CreateProjectReviewDto,
  HackathonSubmissionType,
} from './dto/create-project-review.dto';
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
    private readonly hackathonService: HackathonService,
    private readonly badgeService: BadgeService,
  ) {}

  private isAdmin(requester: Requester): boolean {
    return String(requester?.role) === UserRole.ADMIN;
  }

  private normalizeRepoUrl(repoUrl: string): string {
    return repoUrl.trim();
  }

  /** Métadonnées hackathon pour les participants — sans identifiant interne. */
  private hackathonMetaPublic(review: ProjectReview) {
    if (!review.hackathonId) return {};
    return {
      participantCount: review.participantCount ?? undefined,
      submissionType: review.submissionType ?? undefined,
      groupMemberCount: review.groupMemberCount ?? undefined,
    };
  }

  private toPublicView(review: ProjectReview) {
    const meta = this.hackathonMetaPublic(review);
    if (review.status !== ProjectReviewStatus.FINALIZED || !review.finalEvaluation) {
      return {
        id: String(review._id),
        repoUrl: review.repoUrl,
        status: review.status,
        createdAt: review.createdAt,
        updatedAt: review.updatedAt,
        ...meta,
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
      ...meta,
    };
  }

  /** Vue admin : pas d’ID hackathon exposé — titre résolu côté serveur. */
  private async enrichAdminView(review: ProjectReview) {
    const base = {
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
    if (!review.hackathonId) {
      return base;
    }
    let hackathonTitle: string | undefined;
    try {
      const h = await this.hackathonService.findByIdForAdminOrThrow(
        review.hackathonId,
      );
      hackathonTitle = h.title;
    } catch {
      hackathonTitle = undefined;
    }
    return {
      ...base,
      hackathonTitle,
      participantCount: review.participantCount ?? undefined,
      submissionType: review.submissionType ?? undefined,
      groupMemberCount: review.groupMemberCount ?? undefined,
    };
  }

  async createSubmission(dto: CreateProjectReviewDto, requester: Requester) {
    const now = new Date().toISOString();

    let hackathonId: string | null = null;
    let participantCount: number | null = null;
    let submissionType: string | null = null;
    let groupMemberCount: number | null = null;

    if (dto.hackathonId) {
      const h = await this.hackathonService.findPublishedByIdOrThrow(
        dto.hackathonId,
      );
      this.hackathonService.assertSubmissionAllowed(h);

      const kind =
        h.participationKind ?? HackathonParticipationKind.EITHER;
      const ruleGmc = h.groupMemberCount;

      if (kind === HackathonParticipationKind.INDIVIDUAL_ONLY) {
        if (dto.submissionType === HackathonSubmissionType.GROUP) {
          throw new BadRequestException(
            "Ce hackathon n'accepte que des participations individuelles.",
          );
        }
      }
      if (kind === HackathonParticipationKind.GROUP_ONLY) {
        if (dto.submissionType !== HackathonSubmissionType.GROUP) {
          throw new BadRequestException(
            'Ce hackathon exige une participation en groupe.',
          );
        }
        if (!ruleGmc || dto.groupMemberCount !== ruleGmc) {
          throw new BadRequestException(
            `L'effectif du groupe doit être exactement ${ruleGmc ?? '?'} personne(s).`,
          );
        }
      }
      if (
        kind === HackathonParticipationKind.EITHER &&
        ruleGmc != null &&
        dto.submissionType === HackathonSubmissionType.GROUP &&
        dto.groupMemberCount !== ruleGmc
      ) {
        throw new BadRequestException(
          `Pour une soumission en groupe, l'effectif doit être de ${ruleGmc} membre(s).`,
        );
      }

      const dup = await this.reviewRepo.findOne({
        where: {
          hackathonId: dto.hackathonId,
          createdById: requester.sub,
        } as any,
      });
      if (dup) {
        throw new BadRequestException(
          'Vous avez déjà soumis un dépôt pour ce hackathon.',
        );
      }

      hackathonId = dto.hackathonId;
      participantCount = dto.participantCount ?? null;
      submissionType = dto.submissionType ?? null;
      if (dto.submissionType === HackathonSubmissionType.GROUP) {
        groupMemberCount = dto.groupMemberCount ?? null;
      }
    }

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
      hackathonId: hackathonId ?? undefined,
      participantCount: participantCount ?? undefined,
      submissionType: submissionType ?? undefined,
      groupMemberCount: groupMemberCount ?? undefined,
    });

    const saved = await this.reviewRepo.save(review as any);

    if (saved.hackathonId) {
      await this.badgeService.evaluateAndAwardSmartBadges(
        saved.createdById,
        'hackathon_submitted',
      );
    }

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
      return this.enrichAdminView(review);
    }

    if (String(review.createdById) !== String(requester.sub)) {
      throw new ForbiddenException('Access denied');
    }

    return this.toPublicView(review);
  }

  async listSubmissionsByHackathonForAdmin(
    hackathonId: string,
    requester: Requester,
  ) {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }

    const hackathon =
      await this.hackathonService.findByIdForAdminOrThrow(hackathonId);

    const reviews = await this.reviewRepo.find({
      where: { hackathonId } as any,
      order: { createdAt: 'DESC' as any },
    } as any);

    return {
      hackathonTitle: hackathon.title,
      submissions: reviews.map((r) => ({
        id: String(r._id),
        repoUrl: r.repoUrl,
        status: r.status,
        createdByEmail: r.createdByEmail,
        createdAt: r.createdAt,
        participantCount: r.participantCount ?? undefined,
        submissionType: r.submissionType ?? undefined,
        groupMemberCount: r.groupMemberCount ?? undefined,
      })),
    };
  }

  async listAllForAdmin(requester: Requester) {
    if (!this.isAdmin(requester)) {
      throw new ForbiddenException('Admin access required');
    }

    const reviews = await this.reviewRepo.find({ order: { createdAt: 'DESC' as any } } as any);
    return Promise.all(reviews.map((review) => this.enrichAdminView(review)));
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
    return this.enrichAdminView(saved);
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
