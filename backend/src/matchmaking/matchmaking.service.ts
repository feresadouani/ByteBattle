import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Game } from './game.entity';
import { RankService } from '../rank/rank.service';
import { UserService } from '../user/user.service';
import { Language } from '../language/language.entity';
import { User } from '../user/User.entity';
import { ObjectId } from 'mongodb';

type QueueKey = string;
type ClientInfo = {
  socketId: string;
  clientId?: string;
  queueSessionId?: string;
  user?: any;
  joinedAt: number;
  mode?: string; // '1v1' or '2v2'
};

type Offer = {
  id: string;
  a: ClientInfo;
  b: ClientInfo;
  c?: ClientInfo; // For 2v2
  d?: ClientInfo; // For 2v2
  mode?: string; // '1v1' or '2v2'
  settings: any;
  createdAt: number;
  expiresAt: number;
  timeout?: NodeJS.Timeout;
  acceptances: Set<string>; // clientIds that have accepted
};

@Injectable()
export class MatchmakingService {
  private queues: Map<QueueKey, ClientInfo[]> = new Map();
  private offers: Map<string, Offer> = new Map();
  // Prevent join/leave race: if a session was cancelled, ignore late join_queue for it.
  private cancelledSessions: Map<string, number> = new Map();
  private readonly CANCEL_TTL_MS = 60_000;

  constructor(
    @InjectRepository(Game) private readonly gameRepo: Repository<Game>,
    @InjectRepository(Language) private readonly languageRepository: Repository<Language>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly rankService: RankService,
    private readonly userService: UserService,
  ) { }

  getQueue(key: QueueKey) {
    return this.queues.get(key) || [];
  }

  enqueue(key: QueueKey, client: ClientInfo) {
    const q = this.getQueue(key);
    q.push(client);
    this.queues.set(key, q);
  }

  private cancelKey(clientId?: string, queueSessionId?: string) {
    if (!clientId || !queueSessionId) return null;
    return `${clientId}:${queueSessionId}`;
  }

  private pruneCancelledSessions(now = Date.now()) {
    for (const [k, t] of this.cancelledSessions.entries()) {
      if (now - t > this.CANCEL_TTL_MS) this.cancelledSessions.delete(k);
    }
  }

  markSessionCancelled(clientId?: string, queueSessionId?: string) {
    this.pruneCancelledSessions();
    const k = this.cancelKey(clientId, queueSessionId);
    if (!k) return;
    this.cancelledSessions.set(k, Date.now());
  }

  isSessionCancelled(clientId?: string, queueSessionId?: string): boolean {
    this.pruneCancelledSessions();
    const k = this.cancelKey(clientId, queueSessionId);
    if (!k) return false;
    return this.cancelledSessions.has(k);
  }

  /** Parse a settingsKey back into { language, difficulty, mode } */
  private parseKey(key: QueueKey): { language: string; difficulty: string; mode: string } {
    const langMatch = key.match(/lang:([^:]+)/);
    const diffMatch = key.match(/diff:([^:]+)/);
    const modeMatch = key.match(/mode:([^:]+)/);
    return {
      language: langMatch?.[1] ?? 'ALL',
      difficulty: diffMatch?.[1] ?? 'ALL',
      mode: modeMatch?.[1] ?? '1v1',
    };
  }

  /** Returns true if two setting values are compatible (either is ALL, or they're equal) */
  private settingMatches(a: string, b: string): boolean {
    return a === 'ALL' || b === 'ALL' || a === b;
  }

  dequeueBySocket(key: QueueKey, socketId: string) {
    // Remove from all queues, not just the given key, to handle stale entries
    for (const [k, q] of this.queues.entries()) {
      this.queues.set(k, q.filter((c) => c.socketId !== socketId));
    }
  }

  removeFromAllQueuesBySocket(socketId: string) {
    for (const [k, q] of this.queues.entries()) {
      this.queues.set(k, q.filter((c) => c.socketId !== socketId));
    }
  }

  dequeueByClientId(clientId?: string) {
    if (!clientId) return;
    for (const [k, q] of this.queues.entries()) {
      this.queues.set(k, q.filter((c) => c.clientId !== clientId));
    }
  }

  findMatchAndPop(key: QueueKey, client: ClientInfo): ClientInfo | null {
    const { language: wantLang, difficulty: wantDiff, mode: wantMode } = this.parseKey(key);

    for (const [otherKey, q] of this.queues.entries()) {
      const { language: otherLang, difficulty: otherDiff, mode: otherMode } = this.parseKey(otherKey);

      // Check compatibility: mode must match exactly, language and difficulty have wildcards
      if (wantMode !== otherMode) continue;
      
      const langOk = this.settingMatches(wantLang, otherLang);
      const diffOk = this.settingMatches(wantDiff, otherDiff);
      if (!langOk || !diffOk) continue;

      // Find a different socket in this compatible queue
      const idx = q.findIndex((c) => c.socketId !== client.socketId);
      if (idx >= 0) {
        const other = q.splice(idx, 1)[0];
        this.queues.set(otherKey, q);
        return other;
      }
    }
    return null;
  }

  /** Get all socketIds of players currently waiting in compatible queues */
  getCompatibleSockets(key: QueueKey): string[] {
    const { language: wantLang, difficulty: wantDiff, mode: wantMode } = this.parseKey(key);
    const sockets: string[] = [];
    for (const [otherKey, q] of this.queues.entries()) {
      const { language: otherLang, difficulty: otherDiff, mode: otherMode } = this.parseKey(otherKey);
      if (wantMode !== otherMode) continue;
      if (!this.settingMatches(wantLang, otherLang)) continue;
      if (!this.settingMatches(wantDiff, otherDiff)) continue;
      sockets.push(...q.map((c) => c.socketId));
    }
    return sockets;
  }

  /** Count of players currently waiting in compatible queues */
  getCompatibleQueueCount(key: QueueKey): number {
    return this.getCompatibleSockets(key).length;
  }

  /** Find 3 more players for 2v2 (returns array or null) */
  findMatch2v2AndPop(key: QueueKey, clients: ClientInfo[]): ClientInfo[] | null {
    if (clients.length !== 1) return null;
    
    const client = clients[0];
    const { language: wantLang, difficulty: wantDiff, mode: wantMode } = this.parseKey(key);

    const found: ClientInfo[] = [];
    const clientSockets = new Set(clients.map(c => c.socketId));

    // Scan all queues for compatible players
    for (const [otherKey, q] of this.queues.entries()) {
      const { language: otherLang, difficulty: otherDiff, mode: otherMode } = this.parseKey(otherKey);

      if (wantMode !== otherMode) continue;
      
      const langOk = this.settingMatches(wantLang, otherLang);
      const diffOk = this.settingMatches(wantDiff, otherDiff);
      if (!langOk || !diffOk) continue;

      for (let i = 0; i < q.length && found.length < 3; i++) {
        if (!clientSockets.has(q[i].socketId)) {
          found.push(q[i]);
          clientSockets.add(q[i].socketId);
        }
      }

      if (found.length === 3) break;
    }

    if (found.length === 3) {
      // Remove the found clients from all queues
      for (const p of found) {
        this.dequeueBySocket(key, p.socketId);
      }
      return found;
    }

    return null;
  }

  createOffer(a: ClientInfo, b: ClientInfo, settings: any, ttlMs = 10_000, c?: ClientInfo, d?: ClientInfo) {
    const id = `offer_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = Date.now();
    const mode = c && d ? '2v2' : '1v1';
    const offer: Offer = {
      id,
      a,
      b,
      c,
      d,
      mode,
      settings,
      createdAt,
      expiresAt: createdAt + Math.max(1000, ttlMs),
      acceptances: new Set(),
    };
    this.offers.set(id, offer);
    return offer;
  }

  getOffer(id: string) {
    return this.offers.get(id);
  }

  getOffersBySocket(socketId: string): Offer[] {
    if (!socketId) return [];
    return Array.from(this.offers.values()).filter(
      (o) =>
        o.a?.socketId === socketId ||
        o.b?.socketId === socketId ||
        o.c?.socketId === socketId ||
        o.d?.socketId === socketId,
    );
  }

  acceptOffer(id: string, clientId: string) {
    const offer = this.offers.get(id);
    if (!offer) return null;
    offer.acceptances.add(clientId); // Track by clientId instead of socketId to be stable across reconnects
    return offer;
  }

  cancelOffer(id: string) {
    const offer = this.offers.get(id);
    if (!offer) return;
    if (offer.timeout) clearTimeout(offer.timeout);
    this.offers.delete(id);
  }

  cancelOffersBySocket(socketId: string): Offer[] {
    const affected = this.getOffersBySocket(socketId);
    affected.forEach((o) => this.cancelOffer(o.id));
    return affected;
  }

  getOffersByClientId(clientId?: string): Offer[] {
    if (!clientId) return [];
    return Array.from(this.offers.values()).filter(
      (o) =>
        o.a?.clientId === clientId ||
        o.b?.clientId === clientId ||
        o.c?.clientId === clientId ||
        o.d?.clientId === clientId,
    );
  }

  rebindClientSocket(clientId: string, newSocketId: string): Offer[] {
    if (!clientId || !newSocketId) return [];

    // Update queued entries so this client remains eligible after refresh/reconnect.
    for (const [k, q] of this.queues.entries()) {
      this.queues.set(
        k,
        q.map((c) => (c.clientId === clientId ? { ...c, socketId: newSocketId } : c)),
      );
    }

    // Update pending offers to point to the new socket.
    const affected = this.getOffersByClientId(clientId);
    for (const offer of affected) {
      if (offer.a?.clientId === clientId) {
        offer.a.socketId = newSocketId;
      }
      if (offer.b?.clientId === clientId) {
        offer.b.socketId = newSocketId;
      }
      if (offer.c?.clientId === clientId) {
        offer.c.socketId = newSocketId;
      }
      if (offer.d?.clientId === clientId) {
        offer.d.socketId = newSocketId;
      }
    }

    return affected;
  }

  async finalizeGame(offer: Offer) {
    const game = new Game();

    // Determine if 1v1 or 2v2
    const mode = offer.mode || '1v1';
    game.mode = mode;

    const players = [offer.a, offer.b];
    if (offer.c) players.push(offer.c);
    if (offer.d) players.push(offer.d);

    // Build player display names
    const names = players.map((p) => {
      const firstname = p.user?.firstname || null;
      const lastname = p.user?.lastname || null;
      const email = p.user?.email || null;
      const fullName = [firstname, lastname].filter(Boolean).join(' ').trim() || email || p.clientId || 'Unknown';
      return fullName;
    });

    game.playerNames = names;

    // For 2v2, store team assignments using USER IDs (used by frontend to identify teammates)
    if (mode === '2v2' && offer.c && offer.d) {
      const getUid = (p: any) => String(p?.user?.id ?? p?.user?._id ?? p?.clientId ?? '');
      game.teams = {
        team1: [getUid(offer.a), getUid(offer.b)],
        team2: [getUid(offer.c), getUid(offer.d)],
      };
    }

    game.settings = offer.settings;
    game.createdAt = new Date().toISOString();

    console.log('[MatchmakingService] Before saving:');
    console.log('  - mode:', game.mode);
    console.log('  - playerNames:', JSON.stringify(game.playerNames));
    console.log('  - teams:', JSON.stringify(game.teams));
    console.log('  - settings:', JSON.stringify(game.settings));
    console.log('  - createdAt:', game.createdAt);
    
    try {
      const saved = await this.gameRepo.save(game as any);
      console.log('[MatchmakingService] game saved successfully:', saved._id || saved.id);
      this.offers.delete(offer.id);
      return saved;
    } catch (err) {
      console.error('[MatchmakingService] game save failed:', (err as any).message, err);
      throw err;
    }
  }

  // helper to set a timeout on an offer
  setOfferTimeout(id: string, t: NodeJS.Timeout) {
    const offer = this.offers.get(id);
    if (!offer) return;
    offer.timeout = t;
  }

  /**
   * Report game result from matchmaking and apply rank updates.
   * This method applies the EXACT SAME ranking logic as the competition system.
   * 
   * @param gameId - The ID of the game (match) from the database
   * @param winnerId - The user ID of the winner
   * @param loserId - The user ID of the loser (for 1v1) or null (for team-based)
   * @param language - The programming language for the match
   * @param loserIds - For 2v2 mode, the IDs of the losing team members
   * @param isCheat - Whether this was a cheating-related forfeit
   */
  async reportGameResult(
    gameId: string,
    winnerId: string | null,
    loserId: string | null,
    language: string,
    loserIds?: string[],
    isCheat: boolean = false,
  ): Promise<void> {
    try {
      if (isCheat && winnerId) {
        // Cheating case: penalize cheater, no reward for winner
        await this.applyCheatPenalty(winnerId, language);
      } else if (winnerId && loserId) {
        // Normal win/loss: apply rank updates
        await this.applyRankUpdatesForGame(winnerId, loserId, language);
      } else if (winnerId && loserIds && loserIds.length > 0) {
        // 2v2 case: update all team members
        for (const loserId of loserIds) {
          await this.applyRankUpdatesForGame(winnerId, loserId, language);
        }
      }
    } catch (err) {
      console.error('[MatchmakingService] Failed to report game result:', (err as any).message);
      // Non-fatal: don't throw - game result is recorded even if rank update fails
    }
  }

  /**
   * Apply rank updates for a 1v1 game result using the EXACT SAME logic as competition system.
   * Rules from CompetitionService.updateUserRankPoints:
   * 1. First time: assign lowest rank with 0 points
   * 2. Winner gains +25, loser loses -15
   * 3. Rank UP: if points >= rank_points, move to next rank, keep remaining
   * 4. Rank DOWN: if points < 0, move to previous rank, set points = 75
   * 5. Lowest rank: points cannot go below 0
   */
  private async applyRankUpdatesForGame(
    winnerId: string,
    loserId: string,
    languageName: string,
  ): Promise<void> {
    try {
      const winner = await this.userRepository.findOne({ where: { _id: new ObjectId(winnerId) } as any });
      const loser = await this.userRepository.findOne({ where: { _id: new ObjectId(loserId) } as any });

      if (!winner || !loser) return;

      // Find the language document
      const languageDoc = await this.languageRepository.findOne({
        where: { name: languageName } as any,
      });
      if (!languageDoc) return;

      const languageId = languageDoc._id.toString();

      // Get all ranks sorted by order
      const allRanks = await this.rankService.findAll();
      const sortedRanks = allRanks.sort((a, b) => a.rank_order - b.rank_order);
      const lowestRank = sortedRanks[0];

      if (!lowestRank) return;

      // Apply ranking logic: +25 for winner, -15 for loser
      await this.updateGamePlayerRankPoints(winner, languageId, languageName, lowestRank, sortedRanks, 25); // +25
      await this.updateGamePlayerRankPoints(loser, languageId, languageName, lowestRank, sortedRanks, -15); // -15

      await this.userRepository.save(winner);
      await this.userRepository.save(loser);
    } catch (err) {
      console.error('[MatchmakingService] Failed to apply rank updates:', (err as any).message);
    }
  }

  /**
   * Update a single player's rank points (mirror of CompetitionService.updateUserRankPoints)
   * Handles all edge cases: rank progression, demotion, carry-over points, etc.
   */
  private async updateGamePlayerRankPoints(
    user: User,
    languageId: string,
    languageName: string,
    lowestRank: any,
    allRanks: any[],
    pointsChange: number,
  ): Promise<void> {
    if (!user.ranks) {
      user.ranks = [];
    }

    // Find or create user rank for this language (by languageId)
    let userRank = user.ranks.find((r) => r.languageId === languageId);

    if (!userRank) {
      // First time playing this language: assign lowest rank with 0 points
      userRank = {
        languageId,
        languageName,
        rankId: lowestRank._id.toString(),
        rankName: lowestRank.name_rank,
        rank_order: lowestRank.rank_order,
        rank_points: lowestRank.rank_points,
        current_points: 0,
      };
      user.ranks.push(userRank);
    }

    // Ensure current_points is a valid number
    if (typeof userRank.current_points !== 'number' || isNaN(userRank.current_points)) {
      userRank.current_points = 0;
    }

    // Update points
    let newPoints = userRank.current_points + pointsChange;
    let currentRankOrder = userRank.rank_order;
    let currentRank = allRanks.find((r) => r.rank_order === currentRankOrder);

    if (!currentRank) return;

    // RANK UP: if points >= rank's rank_points
    while (newPoints >= currentRank.rank_points && currentRankOrder < allRanks[allRanks.length - 1].rank_order) {
      const nextRank = allRanks.find((r) => r.rank_order === currentRankOrder + 1);
      if (!nextRank) break;

      newPoints = newPoints - currentRank.rank_points;
      currentRankOrder = nextRank.rank_order;
      currentRank = nextRank;
    }

    // RANK DOWN: if points < 0
    while (newPoints < 0 && currentRankOrder > 1) {
      const prevRank = allRanks.find((r) => r.rank_order === currentRankOrder - 1);
      if (!prevRank) break;

      currentRankOrder = prevRank.rank_order;
      currentRank = prevRank;
      newPoints = 75; // Set points after demotion
    }

    // Lowest rank rule: cannot go below 0
    if (currentRankOrder === 1 && newPoints < 0) {
      newPoints = 0;
    }

    // Update user rank
    userRank.rankId = currentRank._id.toString();
    userRank.rankName = currentRank.name_rank;
    userRank.rank_order = currentRank.rank_order;
    userRank.rank_points = currentRank.rank_points;
    userRank.current_points = newPoints;
  }

  /**
   * Apply cheating penalty to a player (-25 LP without rewarding opponent)
   * Mirror of CompetitionService.updateCheaterRanks
   */
  private async applyCheatPenalty(cheaterUserId: string, languageName: string): Promise<void> {
    try {
      const cheater = await this.userRepository.findOne({ where: { _id: new ObjectId(cheaterUserId) } as any });
      if (!cheater) return;

      const languageDoc = await this.languageRepository.findOne({
        where: { name: languageName } as any,
      });
      if (!languageDoc) return;

      const languageId = languageDoc._id.toString();
      const allRanks = await this.rankService.findAll();
      const sortedRanks = allRanks.sort((a, b) => a.rank_order - b.rank_order);
      const lowestRank = sortedRanks[0];

      if (!lowestRank) return;

      // Apply -25 penalty (same as losing)
      await this.updateGamePlayerRankPoints(cheater, languageId, languageName, lowestRank, sortedRanks, -25);
      await this.userRepository.save(cheater);
    } catch (err) {
      console.error('[MatchmakingService] Failed to apply cheat penalty:', (err as any).message);
    }
  }
}
