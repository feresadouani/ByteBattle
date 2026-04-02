import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MongoRepository } from 'typeorm';
import { Badge } from './badge.entity';
import { UserBadge } from './user-badge.entity';
import { User } from '../user/User.entity';

export const BADGE_KEYS = {
  TWO_FACTOR_ENABLED: 'two_factor_enabled',
  FIRST_QUIZ_COMPLETED: 'first_quiz_completed',
  FIRST_COMPETITION_WIN: 'first_competition_win',
} as const;

@Injectable()
export class BadgeService {
  constructor(
    @InjectRepository(Badge)
    private readonly badgeRepository: MongoRepository<Badge>,
    @InjectRepository(UserBadge)
    private readonly userBadgeRepository: MongoRepository<UserBadge>,
    @InjectRepository(User)
    private readonly userRepository: MongoRepository<User>,
  ) {}

  async ensureBadgeDefinition(def: {
    key: string;
    name: string;
    description?: string | null;
    imagePath?: string | null;
  }): Promise<Badge> {
    const existing = await this.badgeRepository.findOne({ where: { key: def.key } });
    if (existing) {
      // Keep the stored definition fresh (safe for future edits)
      const next: Partial<Badge> = {
        name: def.name,
        description: def.description ?? null,
        imagePath: def.imagePath ?? null,
      };
      Object.assign(existing, next);
      return this.badgeRepository.save(existing);
    }

    const created = this.badgeRepository.create({
      key: def.key,
      name: def.name,
      description: def.description ?? null,
      imagePath: def.imagePath ?? null,
      createdAt: new Date(),
    });
    return this.badgeRepository.save(created);
  }

  async getAllBadgeDefinitions(): Promise<Badge[]> {
    const badges = await this.badgeRepository.find();
    return badges.sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });
  }

  async awardBadgeToUser(userId: string, badgeKey: string): Promise<{ awarded: boolean; userBadge?: UserBadge }> {
    const existing = await this.userBadgeRepository.findOne({ where: { userId, badgeKey } });
    if (existing) return { awarded: false, userBadge: existing };

    const created = this.userBadgeRepository.create({
      userId,
      badgeKey,
      earnedAt: new Date(),
    });
    const saved = await this.userBadgeRepository.save(created);
    return { awarded: true, userBadge: saved };
  }

  async revokeBadgeFromUser(userId: string, badgeKey: string): Promise<{ revoked: boolean }> {
    const existing = await this.userBadgeRepository.findOne({ where: { userId, badgeKey } });
    if (!existing) return { revoked: false };

    await this.userBadgeRepository.delete({ userId, badgeKey } as any);
    return { revoked: true };
  }

  async getBadgesForUser(userId: string): Promise<
    Array<{
      key: string;
      name: string;
      description?: string | null;
      imagePath?: string | null;
      earnedAt: Date;
    }>
  > {
    const earned = await this.userBadgeRepository.find({ where: { userId } });
    if (!earned.length) return [];

    const keys = Array.from(new Set(earned.map((e) => e.badgeKey)));
    const defs = await this.badgeRepository.find({ where: { key: { $in: keys } as any } as any });
    const map = new Map(defs.map((d) => [d.key, d]));

    return earned
      .map((e) => {
        const def = map.get(e.badgeKey);
        return {
          key: e.badgeKey,
          name: def?.name ?? e.badgeKey,
          description: def?.description ?? null,
          imagePath: def?.imagePath ?? null,
          earnedAt: e.earnedAt,
        };
      })
      .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime());
  }

  async getUsersBadgeStats(): Promise<
    Array<{
      userId: string;
      firstname: string;
      lastname: string;
      email: string;
      badgesCount: number;
      badges: Array<{
        key: string;
        name: string;
        imagePath?: string | null;
        earnedAt: Date;
      }>;
    }>
  > {
    const [users, earned, defs] = await Promise.all([
      this.userRepository.find(),
      this.userBadgeRepository.find(),
      this.badgeRepository.find(),
    ]);

    const badgeDefMap = new Map(defs.map((d) => [d.key, d]));
    const earnedByUser = new Map<string, UserBadge[]>();

    for (const e of earned) {
      const list = earnedByUser.get(e.userId) ?? [];
      list.push(e);
      earnedByUser.set(e.userId, list);
    }

    return users
      .map((u) => {
        const userId = u?._id?.toString?.() ?? '';
        const userEarned = userId ? earnedByUser.get(userId) ?? [] : [];

        const badges = userEarned
          .map((entry) => {
            const def = badgeDefMap.get(entry.badgeKey);
            return {
              key: entry.badgeKey,
              name: def?.name ?? entry.badgeKey,
              imagePath: def?.imagePath ?? null,
              earnedAt: entry.earnedAt,
            };
          })
          .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime());

        return {
          userId,
          firstname: u.firstname ?? '',
          lastname: u.lastname ?? '',
          email: u.email ?? '',
          badgesCount: badges.length,
          badges,
        };
      })
      .sort((a, b) => {
        if (b.badgesCount !== a.badgesCount) return b.badgesCount - a.badgesCount;
        return a.email.localeCompare(b.email);
      });
  }
}
