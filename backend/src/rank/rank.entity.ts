import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

@Entity()
export class Rank {
    @ObjectIdColumn()
    _id: ObjectId;

    @Column({ unique: true })
    name_rank: string;

    @Column()
    createdAt: Date;

    @Column({ nullable: true })
    updatedAt?: Date;
}
