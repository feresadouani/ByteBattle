import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { MongoRepository } from 'typeorm';
import { CreateHackathonDto } from './dto/create-hackathon.dto';
import { UpdateHackathonDto } from './dto/update-hackathon.dto';
import { Hackathon, HackathonParticipationKind } from './hackathon.entity';

export type HackathonSubmissionGate =
  | { canSubmit: true; closesAt: string; opensAt: string }
  | { canSubmit: false; reason: string; opensAt?: string; closesAt?: string };

@Injectable()
export class HackathonService {
  constructor(
    @InjectRepository(Hackathon)
    private readonly repo: MongoRepository<Hackathon>,
  ) {}

  toPublicDetail(h: Hackathon) {
    const gate = this.getSubmissionGate(h);
    const opensAt = 'opensAt' in gate ? gate.opensAt : undefined;
    const closesAt = 'closesAt' in gate ? gate.closesAt : undefined;
    const kind =
      h.participationKind ?? HackathonParticipationKind.EITHER;
    return {
      id: String(h._id),
      title: h.title,
      description: h.description,
      startsAt: h.startsAt,
      endsAt: h.endsAt,
      participationKind: kind,
      groupMemberCount:
        h.groupMemberCount != null ? h.groupMemberCount : null,
      canSubmit: gate.canSubmit,
      submissionOpensAt: opensAt,
      submissionClosesAt: closesAt,
      submissionReason: gate.canSubmit ? undefined : gate.reason,
    };
  }

  /**
   * Submissions allowed during the last hour before endsAt, and not before startsAt.
   * Interval: [max(startsAt, endsAt - 1h), endsAt)
   */
  getSubmissionGate(h: Hackathon): HackathonSubmissionGate {
    const starts = new Date(h.startsAt).getTime();
    const ends = new Date(h.endsAt).getTime();
    if (!Number.isFinite(starts) || !Number.isFinite(ends) || ends <= starts) {
      return { canSubmit: false, reason: 'Hackathon dates are invalid.' };
    }
    const oneHour = 60 * 60 * 1000;
    const windowStart = Math.max(starts, ends - oneHour);
    const opensAt = new Date(windowStart).toISOString();
    const closesAt = new Date(ends).toISOString();
    const now = Date.now();

    if (now < windowStart) {
      return {
        canSubmit: false,
        reason:
          'La soumission du dépôt GitHub ouvre 1 heure avant la fin du hackathon.',
        opensAt,
        closesAt,
      };
    }
    if (now >= ends) {
      return {
        canSubmit: false,
        reason: 'Ce hackathon est terminé.',
        closesAt,
      };
    }
    return { canSubmit: true, opensAt, closesAt };
  }

  assertSubmissionAllowed(h: Hackathon): void {
    const gate = this.getSubmissionGate(h);
    if (!gate.canSubmit) {
      throw new BadRequestException(gate.reason);
    }
  }

  /** La date de début ne doit pas être antérieure au moment présent (serveur). */
  private assertStartNotInPast(startsAt: Date): void {
    if (startsAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'La date de début du hackathon ne peut pas être dans le passé.',
      );
    }
  }

  private normalizeParticipation(
    kind: HackathonParticipationKind,
    groupMemberCount?: number,
  ): { kind: HackathonParticipationKind; groupMemberCount: number | null } {
    if (kind === HackathonParticipationKind.INDIVIDUAL_ONLY) {
      return { kind, groupMemberCount: null };
    }
    if (kind === HackathonParticipationKind.GROUP_ONLY) {
      const n = groupMemberCount;
      if (n == null || n < 2 || n > 50) {
        throw new BadRequestException(
          'Pour un hackathon en groupe uniquement, indiquez le nombre de membres (entre 2 et 50).',
        );
      }
      return { kind, groupMemberCount: n };
    }
    if (groupMemberCount != null) {
      if (groupMemberCount < 2 || groupMemberCount > 50) {
        throw new BadRequestException(
          'Le nombre de membres du groupe doit être entre 2 et 50.',
        );
      }
      return { kind, groupMemberCount };
    }
    return { kind, groupMemberCount: null };
  }

  async create(dto: CreateHackathonDto, createdById: string): Promise<Hackathon> {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (endsAt.getTime() <= startsAt.getTime()) {
      throw new BadRequestException('endsAt must be after startsAt');
    }
    this.assertStartNotInPast(startsAt);
    const kind =
      dto.participationKind ?? HackathonParticipationKind.EITHER;
    const { kind: k, groupMemberCount } = this.normalizeParticipation(
      kind,
      dto.groupMemberCount,
    );
    const now = new Date();
    const doc = this.repo.create({
      title: dto.title.trim(),
      description: dto.description.trim(),
      startsAt,
      endsAt,
      published: dto.published !== false,
      participationKind: k,
      groupMemberCount,
      createdById,
      createdAt: now,
      updatedAt: now,
    });
    return this.repo.save(doc as any);
  }

  async findPublishedForBrowse(search?: string) {
    const items = await this.repo.find({ where: { published: true } } as any);
    const q = (search || '').trim().toLowerCase();
    const filtered = q
      ? items.filter(
          (h) =>
            h.title.toLowerCase().includes(q) ||
            h.description.toLowerCase().includes(q),
        )
      : items;
    filtered.sort(
      (a, b) =>
        new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime(),
    );
    return filtered.map((h) => this.toPublicDetail(h));
  }

  async findPublishedByIdOrThrow(id: string): Promise<Hackathon> {
    if (!ObjectId.isValid(id)) throw new NotFoundException('Hackathon not found');
    const h = await this.repo.findOne({
      where: { _id: new ObjectId(id), published: true } as any,
    });
    if (!h) throw new NotFoundException('Hackathon not found');
    return h;
  }

  async findByIdForAdminOrThrow(id: string): Promise<Hackathon> {
    if (!ObjectId.isValid(id)) throw new NotFoundException('Hackathon not found');
    const h = await this.repo.findOne({ where: { _id: new ObjectId(id) } as any });
    if (!h) throw new NotFoundException('Hackathon not found');
    return h;
  }

  async findAllForAdmin() {
    const items = await this.repo.find({
      order: { createdAt: 'DESC' as any },
    } as any);
    return items.map((h) => ({
      id: String(h._id),
      title: h.title,
      description: h.description,
      startsAt: h.startsAt,
      endsAt: h.endsAt,
      published: h.published,
      participationKind:
        h.participationKind ?? HackathonParticipationKind.EITHER,
      groupMemberCount:
        h.groupMemberCount != null ? h.groupMemberCount : null,
      createdById: h.createdById,
      createdAt: h.createdAt,
      updatedAt: h.updatedAt,
      ...this.getSubmissionGate(h),
    }));
  }

  async update(id: string, dto: UpdateHackathonDto): Promise<Hackathon> {
    const h = await this.findByIdForAdminOrThrow(id);
    if (dto.title !== undefined) h.title = dto.title.trim();
    if (dto.description !== undefined) h.description = dto.description.trim();
    if (dto.startsAt !== undefined) h.startsAt = new Date(dto.startsAt);
    if (dto.endsAt !== undefined) h.endsAt = new Date(dto.endsAt);
    if (dto.published !== undefined) h.published = dto.published;

    const nextKind =
      dto.participationKind !== undefined
        ? dto.participationKind
        : (h.participationKind ?? HackathonParticipationKind.EITHER);
    let nextGmc =
      dto.groupMemberCount !== undefined
        ? dto.groupMemberCount
        : h.groupMemberCount;
    if (dto.participationKind !== undefined || dto.groupMemberCount !== undefined) {
      const norm = this.normalizeParticipation(nextKind, nextGmc ?? undefined);
      h.participationKind = norm.kind;
      h.groupMemberCount = norm.groupMemberCount;
    }

    if (dto.startsAt !== undefined) {
      this.assertStartNotInPast(h.startsAt);
    }

    if (h.endsAt.getTime() <= h.startsAt.getTime()) {
      throw new BadRequestException('endsAt must be after startsAt');
    }
    h.updatedAt = new Date();
    return this.repo.save(h as any);
  }

  async remove(id: string): Promise<{ deleted: boolean; id: string }> {
    const h = await this.findByIdForAdminOrThrow(id);
    await this.repo.deleteOne({ _id: h._id } as any);
    return { deleted: true, id: String(h._id) };
  }
}
