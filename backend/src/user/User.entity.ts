import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export enum UserRole {
    ADMIN = 'ADMIN',
    USER = 'USER',
}

export interface UserRank {
    languageId: string;
    languageName: string;
    rankId: string;
    rankName: string;
    rank_order: number;
    rank_points?: number; // Max points for this rank
    current_points: number; // User's accumulated points in this rank
}

@Entity()
export class User {
    @ObjectIdColumn()
    _id: ObjectId;

    @Column()
    firstname: string;

    @Column()
    lastname: string;

    @Column()
    email: string;

    @Column()
    password: string;

    @Column({ default: true })
    active: boolean;

    @Column({ type: 'string', default: UserRole.USER })
    role: UserRole;

    @Column({ type: 'json', nullable: true, default: null })
    ranks?: UserRank[] | null;

    @Column({ default: 0 })
    xp: number;

    @Column({ default: 1 })
    level: number;

    @Column({ default: '/public/img/default_user_icon.png' })
    profilePicture: string;

    @Column({ default: false })
    twoFactorEnabled: boolean;

    @Column({ nullable: true, default: null })
    twoFactorEmail?: string | null;

    @Column({ default: false })
    twoFactorBackupCodesGenerated: boolean;

    @Column({ type: 'json', nullable: true, default: null })
    twoFactorBackupCodes?: string[] | null;
}
