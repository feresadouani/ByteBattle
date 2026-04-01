import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export enum SoloStageDifficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
}

export interface SoloStageTestCase {
  input: string;
  expectedOutput: string;
}

@Entity()
export class SoloStage {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  title: string;

  @Column()
  description: string;

  @Column({ type: 'string', default: SoloStageDifficulty.EASY })
  difficulty: SoloStageDifficulty;

  @Column({ default: 'javascript' })
  language: string;

  @Column({ default: 30 })
  timeLimit: number; // in minutes

  @Column()
  orderIndex: number; // progression order (strict)

  @Column()
  problemStatement: string;

  @Column({ type: 'json', default: [] })
  testCases: SoloStageTestCase[];

  @Column({ nullable: true, type: 'text' })
  starterCode?: string;

  @Column()
  createdAt: Date;

  @Column({ nullable: true })
  updatedAt?: Date;
}

