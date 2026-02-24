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

    @Column({ default: '/public/img/default_user_icon.png' })
    profilePicture: string;
}