import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export enum ProjectReviewStatus {
  UNDER_REVIEW = 'UNDER_REVIEW',
  FINALIZED = 'FINALIZED',
}

export enum ProjectReviewAiStatus {
  PENDING = 'PENDING',
  COMPLETE = 'COMPLETE',
  FAILED = 'FAILED',
}

export type ReviewScores = {
  innovation: number;
  code_quality: number;
  documentation: number;
  functionality: number;
  design: number;
};

export type ReviewFeedback = {
  innovation: string;
  code_quality: string;
  documentation: string;
  functionality: string;
  design: string;
};

export type ReviewEvaluationResult = {
  scores: ReviewScores;
  feedback: ReviewFeedback;
  summary: string;
  status: 'AI_REVIEW_COMPLETE';
};

@Entity('project_reviews')
export class ProjectReview {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  repoUrl: string;

  @Column()
  createdById: string;

  @Column({ nullable: true })
  createdByEmail?: string;

  @Column({ type: 'string', default: ProjectReviewStatus.UNDER_REVIEW })
  status: ProjectReviewStatus;

  @Column({ type: 'string', default: ProjectReviewAiStatus.PENDING })
  aiStatus: ProjectReviewAiStatus;

  @Column({ type: 'json', nullable: true, default: null })
  aiEvaluation?: ReviewEvaluationResult | null;

  @Column({ nullable: true, default: null })
  aiError?: string | null;

  @Column({ type: 'json', nullable: true, default: null })
  finalEvaluation?: ReviewEvaluationResult | null;

  @Column({ nullable: true, default: null })
  finalizedById?: string | null;

  @Column({ nullable: true, default: null })
  finalizedAt?: string | null;

  @Column()
  createdAt: string;

  @Column()
  updatedAt: string;

  /** Set when submission is for a hackathon (GitHub depot pendant la fenêtre finale). */
  @Column({ nullable: true })
  hackathonId?: string | null;

  @Column({ type: 'int', nullable: true })
  participantCount?: number | null;

  /** INDIVIDUAL | GROUP */
  @Column({ nullable: true })
  submissionType?: string | null;

  @Column({ type: 'int', nullable: true })
  groupMemberCount?: number | null;
}
