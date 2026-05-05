import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export enum BadgeRuleType {
  COMPETITION_WINS = 'COMPETITION_WINS',
  QUIZ_SCORE = 'QUIZ_SCORE',
  HACKATHON_SUBMISSIONS = 'HACKATHON_SUBMISSIONS',
  PATH_LEVELS_FINISHED = 'PATH_LEVELS_FINISHED',
  SOLO_STAGES_FINISHED = 'SOLO_STAGES_FINISHED',
  CHALLENGES_COMPLETED = 'CHALLENGES_COMPLETED',
}

@Entity()
export class Badge {
  @ObjectIdColumn()
  _id: ObjectId;

  /**
   * Stable identifier (e.g. "two_factor_enabled").
   * Used to reference the badge from other collections.
   */
  @Column()
  key: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description?: string | null;

  /**
   * Public static asset path (served by ServeStaticModule), e.g. "/public/Badges/2FAbadge.png".
   */
  @Column({ nullable: true })
  imagePath?: string | null;

  @Column({ nullable: true })
  createdAt?: Date | null;

  @Column({ type: 'string', nullable: true })
  ruleType?: BadgeRuleType | null;

  @Column({ type: 'int', nullable: true })
  ruleThreshold?: number | null;
}
