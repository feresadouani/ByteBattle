import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

@Entity()
export class Language {
    @ObjectIdColumn()
    _id: ObjectId;

    @Column({ unique: true })
    name: string; // e.g., "Java", "PHP", "Python", "JavaScript"

    @Column({ nullable: true })
    displayName?: string; // e.g., "Java", "PHP", "Python", "JavaScript"

    @Column({ nullable: true })
    version?: string; // e.g., "17", "8.1", "3.11"

    @Column({ default: true })
    isActive: boolean;

    @Column()
    createdAt: Date;

    @Column({ nullable: true })
    updatedAt?: Date;

    @Column({ nullable: true })
    createdBy?: string; // User ID who created the language
}
