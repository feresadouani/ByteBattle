import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Game } from './game.entity';

type QueueKey = string;
type ClientInfo = {
  socketId: string;
  clientId?: string;
  queueSessionId?: string;
  user?: any;
  joinedAt: number;
};

type Offer = {
  id: string;
  a: ClientInfo;
  b: ClientInfo;
  settings: any;
  createdAt: number;
  expiresAt: number;
  timeout?: NodeJS.Timeout;
  acceptances: Set<string>;
};

@Injectable()
export class MatchmakingService {
  private queues: Map<QueueKey, ClientInfo[]> = new Map();
  private offers: Map<string, Offer> = new Map();
  // Prevent join/leave race: if a session was cancelled, ignore late join_queue for it.
  private cancelledSessions: Map<string, number> = new Map();
  private readonly CANCEL_TTL_MS = 60_000;

  constructor(@InjectRepository(Game) private readonly gameRepo: Repository<Game>) { }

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

  /** Parse a settingsKey back into { language, difficulty } */
  private parseKey(key: QueueKey): { language: string; difficulty: string } {
    const langMatch = key.match(/lang:([^:]+)/);
    const diffMatch = key.match(/diff:([^:]+)/);
    return {
      language: langMatch?.[1] ?? 'ALL',
      difficulty: diffMatch?.[1] ?? 'ALL',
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
    const { language: wantLang, difficulty: wantDiff } = this.parseKey(key);

    for (const [otherKey, q] of this.queues.entries()) {
      const { language: otherLang, difficulty: otherDiff } = this.parseKey(otherKey);

      // Check compatibility both ways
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

  createOffer(a: ClientInfo, b: ClientInfo, settings: any, ttlMs = 10_000) {
    const id = `offer_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = Date.now();
    const offer: Offer = {
      id,
      a,
      b,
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
    return Array.from(this.offers.values()).filter((o) => o.a?.socketId === socketId || o.b?.socketId === socketId);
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
    return Array.from(this.offers.values()).filter((o) => o.a?.clientId === clientId || o.b?.clientId === clientId);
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
    }

    return affected;
  }

  async finalizeGame(offer: Offer) {
    const game = new Game();

    // Build player display names directly from the offer (do not persist full player objects)
    const names = [offer.a, offer.b].map((p) => {
      const firstname = p.user?.firstname || null;
      const lastname = p.user?.lastname || null;
      const email = p.user?.email || null;
      const fullName = [firstname, lastname].filter(Boolean).join(' ').trim() || email || p.clientId || 'Unknown';
      return fullName;
    });

    // Flat list of display names — visible directly in the DB viewer
    game.playerNames = names;

    game.settings = offer.settings;

    // Store as readable ISO string for MongoDB and proper display
    game.createdAt = new Date().toISOString();

    console.log('[MatchmakingService] Before saving:');
    console.log('  - playerNames:', JSON.stringify(game.playerNames));
    console.log('  - settings:', JSON.stringify(game.settings));
    console.log('  - createdAt:', game.createdAt);
    
    try {
      const saved = await this.gameRepo.save(game as any);
      console.log('[MatchmakingService] game saved successfully:', saved._id || saved.id);
      console.log('[MatchmakingService] Saved data:');
      console.log('  - playerNames:', JSON.stringify(saved.playerNames));
      // saved.players intentionally omitted
      this.offers.delete(offer.id);
      return saved;
    } catch (err) {
      console.error('[MatchmakingService] game save failed:', err.message, err);
      throw err;
    }
  }

  // helper to set a timeout on an offer
  setOfferTimeout(id: string, t: NodeJS.Timeout) {
    const offer = this.offers.get(id);
    if (!offer) return;
    offer.timeout = t;
  }
}
