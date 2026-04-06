import { Column, Entity, ObjectId, ObjectIdColumn } from 'typeorm';

/** Règles de participation fixées par l’admin. */
export enum HackathonParticipationKind {
  INDIVIDUAL_ONLY = 'INDIVIDUAL_ONLY',
  GROUP_ONLY = 'GROUP_ONLY',
  EITHER = 'EITHER',
}

@Entity('hackathons')
export class Hackathon {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column()
  startsAt: Date;

  @Column()
  endsAt: Date;

  /** If false, hidden from public browse (admin drafts). */
  @Column({ default: true })
  published: boolean;

  @Column({ type: 'string', default: HackathonParticipationKind.EITHER })
  participationKind: HackathonParticipationKind;

  /**
   * Taille imposée pour un groupe (2–50). Obligatoire si GROUP_ONLY.
   * Si EITHER et renseigné, les soumissions en groupe doivent respecter ce nombre.
   */
  @Column({ type: 'int', nullable: true })
  groupMemberCount?: number | null;

  @Column()
  createdById: string;

  @Column()
  createdAt: Date;

  @Column()
  updatedAt: Date;
}
