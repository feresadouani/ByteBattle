import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

export enum SupportTicketStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  CLOSED = 'CLOSED',
}

export class SupportTicketMessage {
  @Column()
  senderRole: 'USER' | 'ADMIN';

  @Column()
  senderId: string;

  @Column()
  senderName: string;

  @Column({ nullable: true })
  senderAvatarUrl?: string;

  @Column()
  message: string;

  @Column()
  createdAt: string; // ISO
}

@Entity('support_tickets')
export class SupportTicket {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  subject: string;

  @Column()
  contactEmail: string;

  @Column()
  createdById: string;

  @Column()
  createdByName: string;

  @Column({ nullable: true })
  createdByAvatarUrl?: string;

  @Column({ type: 'string', default: SupportTicketStatus.OPEN })
  status: SupportTicketStatus;

  @Column({ nullable: true })
  assignedAdminId?: string | null;

  @Column({ nullable: true })
  assignedAdminName?: string | null;

  @Column({ nullable: true })
  assignedAdminAvatarUrl?: string | null;

  @Column({ nullable: true })
  assignedAt?: string | null;

  @Column({ type: 'json', default: [] })
  messages: SupportTicketMessage[];

  @Column()
  createdAt: string; // ISO

  @Column({ nullable: true })
  updatedAt?: string;

  @Column({ nullable: true })
  lastMessageAt?: string;

  @Column({ nullable: true })
  triageCategory?: string | null;

  @Column({ nullable: true })
  triageSuggestedReply?: string | null;
}
