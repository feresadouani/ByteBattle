import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

@Entity()
export class SoloStageProgress {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  userId: string;

  @Column()
  stageId: string;

  @Column({ default: false })
  completed: boolean;

  @Column({ default: 0 })
  bestScore: number; // 0-100

  @Column({ default: 0 })
  bestStars: number; // 0-3

  @Column({ default: 0 })
  attempts: number;

  @Column({ nullable: true })
  completedAt?: Date;

  @Column({ nullable: true })
  lastAttemptAt?: Date;
}

