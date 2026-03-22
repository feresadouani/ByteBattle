import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export type AssistantMessageRole = 'user' | 'assistant';

export interface AssistantMessage {
  role: AssistantMessageRole;
  content: string;
  createdAt: Date;
}

@Entity()
export class AssistantConversation {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  userId: string;

  @Column()
  title: string;

  @Column()
  pinned: boolean;

  @Column()
  messages: AssistantMessage[];

  @Column()
  createdAt: Date;

  @Column()
  updatedAt: Date;
}
