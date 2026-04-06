import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export enum CompetitionStatus {
    WAITING = 'WAITING',
    IN_PROGRESS = 'IN_PROGRESS',
    FINISHED = 'FINISHED',
}

export enum CompetitionMode {
    BATTLE = 'BATTLE',
    HACKATHON = 'HACKATHON',
}

export enum GradingType {
    AUTOMATED = 'AUTOMATED', // AI-only
    MANUAL = 'MANUAL',    // Admin-only
    HYBRID = 'HYBRID',    // AI + Admin
}

export enum Difficulty {
    EASY = 'EASY',
    MEDIUM = 'MEDIUM',
    HARD = 'HARD',
}

export interface TestCase {
    input: string;
    expectedOutput: string;
}

export interface PlayerScore {
    userId: string;
    score: number; // Final score (automated or weighted average); in BATTLE = test accuracy %
    submittedAt?: Date;
    /** BATTLE: AI evaluation — true if solution passes all test cases logic */
    isCorrect?: boolean;
    solution?: string;
    feedback?: string;
    aiScore?: number;
    aiFeedback?: string;
    adminScore?: number;
    adminFeedback?: string;
    criteriaScores?: Record<string, number>; // e.g., { "Creativity": 85, "Code Quality": 90 }
}


@Entity()
export class Competition {
    @ObjectIdColumn()
    _id: ObjectId;

    @Column()
    joinCode: string; // 4-digit unique code

    @Column()
    name: string;

    @Column()
    hostId: string;

    @Column()
    participants: string[]; // Array of user IDs

    @Column({ type: 'json', nullable: true })
    teams?: Record<string, string[]>; // Map of teamName -> array of userIds

    @Column({ default: 2 })
    maxParticipants: number; // 0 = no limit

    @Column({ type: 'json', nullable: true })
    participantReady?: Record<string, boolean>; // userId -> ready

    @Column({ type: 'string', default: CompetitionStatus.WAITING })
    status: CompetitionStatus;

    @Column({ type: 'string', default: CompetitionMode.BATTLE })
    mode: CompetitionMode;

    @Column({ type: 'string', default: GradingType.AUTOMATED })
    gradingType: GradingType;

    @Column({ type: 'json', nullable: true })
    gradingCriteria?: Array<{ name: string; weight: number }>; // e.g., { "Creativity": 30, "Code Quality": 70 }

    @Column({ type: 'string', default: Difficulty.MEDIUM })
    difficulty: Difficulty;

    @Column({ default: 30 })
    timeLimit: number; // in minutes

    @Column()
    problemStatement: string;

    @Column({ type: 'json', default: [] })
    testCases: TestCase[];

    @Column({ default: 'javascript' })
    language: string;

    @Column({ nullable: true })
    aim?: string; // What the competition is about, e.g., "Learn tables", "Learn loops"

    @Column({ nullable: true, type: 'text' })
    starterCode?: string; // Initial code template, e.g., "main{ ... }"

    @Column({ nullable: true })
    winnerId?: string;

    @Column({ nullable: true })
    aiVerdict?: string;

    @Column({ type: 'json', default: [] })
    scores: PlayerScore[];

    /** Optional reference to a matchmaking Game (_id as string) when created from the queue flow */
    @Column({ nullable: true })
    matchId?: string;


    @Column()
    createdAt: Date;

    @Column({ nullable: true })
    startedAt?: Date;

    @Column({ nullable: true })
    endedAt?: Date;
}
