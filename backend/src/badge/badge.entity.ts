import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

@Entity()
export class Badge {
  @ObjectIdColumn()
  _id: ObjectId;

  /**
   * Stable identifier (e.g. "two_factor_enabled").
   * Used to reference the badge from other collections.
   */
  @Column()
  key: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description?: string | null;

  /**
   * Public static asset path (served by ServeStaticModule), e.g. "/public/Badges/2FAbadge.png".
   */
  @Column({ nullable: true })
  imagePath?: string | null;

  @Column({ nullable: true })
  createdAt?: Date | null;
}
