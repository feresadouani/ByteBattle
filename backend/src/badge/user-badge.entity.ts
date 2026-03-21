import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

@Entity()
export class UserBadge {
  @ObjectIdColumn()
  _id: ObjectId;

  /**
   * User id as string (ObjectId serialized).
   */
  @Column()
  userId: string;

  /**
   * References Badge.key
   */
  @Column()
  badgeKey: string;

  @Column()
  earnedAt: Date;
}
