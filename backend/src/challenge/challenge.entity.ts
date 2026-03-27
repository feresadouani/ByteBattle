import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export enum ChallengeDifficulty {
    EASY = 'EASY',
    MEDIUM = 'MEDIUM',
    HARD = 'HARD',
}

export interface ChallengeTestCase {
    input: string;
    expectedOutput: string;
}

@Entity()
export class Challenge {
    @ObjectIdColumn()
    _id: ObjectId;

    @Column()
    name: string;

    @Column({ type: 'string', default: ChallengeDifficulty.MEDIUM })
    difficulty: ChallengeDifficulty;

    @Column({ default: 30 })
    timeLimit: number; // in minutes

    @Column()
    problemStatement: string;

    @Column({ type: 'json', default: [] })
    testCases: ChallengeTestCase[];

    @Column({ default: 'javascript' })
    language: string;

    @Column()
    aim: string;

    @Column({ nullable: true, type: 'text' })
    starterCode?: string;

    @Column()
    createdAt: Date;

    @Column({ nullable: true })
    createdBy?: string; // Admin user ID
}
