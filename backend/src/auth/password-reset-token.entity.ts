import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

@Entity('password_reset_tokens')
export class PasswordResetToken {
    @ObjectIdColumn()
    _id: ObjectId;

    @Column()
    userId: string;

    @Column()
    email: string;

    @Column()
    verificationCode: string;

    @Column()
    isUsed: boolean;

    @Column()
    createdAt: Date;

    @Column()
    expiresAt: Date;

    @Column({ nullable: true })
    usedAt?: Date;

    @Column()
    attemptCount: number;

    @Column({ nullable: true })
    lastAttemptAt?: Date;
}
