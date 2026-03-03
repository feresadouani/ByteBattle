import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

@Entity()
export class PathLevel {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  language: string; // e.g. "javascript", "python" – matches Language.name

  @Column({ type: 'number' })
  order: number; // 1-based display order for this language

  @Column({ type: 'text' })
  code: string; // snippet with ___ as placeholder

  /** One answer per blank (order). Legacy: single expectedAnswer stored as first element. */
  @Column({ type: 'array' })
  expectedAnswers: string[] = [];

  @Column({ nullable: true })
  expectedAnswer?: string; // legacy, use expectedAnswers when present

  @Column()
  createdAt: Date;

  @Column({ nullable: true })
  createdBy?: string;
}
