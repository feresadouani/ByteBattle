import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Game } from './game.entity';

type QueueKey = string;
type ClientInfo = {
  socketId: string;
  clientId?: string;
  user?: any;
  joinedAt: number;
};

type Offer = {
  id: string;
  a: ClientInfo;
  b: ClientInfo;
  settings: any;
  timeout?: NodeJS.Timeout;
  acceptances: Set<string>;
};

@Injectable()
export class MatchmakingService {
  private queues: Map<QueueKey, ClientInfo[]> = new Map();
  private offers: Map<string, Offer> = new Map();

  constructor(@InjectRepository(Game) private readonly gameRepo: Repository<Game>) {}

  getQueue(key: QueueKey) {
    return this.queues.get(key) || [];
  }

  enqueue(key: QueueKey, client: ClientInfo) {
    const q = this.getQueue(key);
    q.push(client);
    this.queues.set(key, q);
  }

  dequeueBySocket(key: QueueKey, socketId: string) {
    const q = this.getQueue(key).filter((c) => c.socketId !== socketId);
    this.queues.set(key, q);
  }

  findMatchAndPop(key: QueueKey, client: ClientInfo): ClientInfo | null {
    const q = this.getQueue(key);
    // find a waiting client that is not the same socket
    const idx = q.findIndex((c) => c.socketId !== client.socketId);
    if (idx >= 0) {
      const other = q.splice(idx, 1)[0];
      // update queue
      this.queues.set(key, q);
      return other;
    }
    return null;
  }

  createOffer(a: ClientInfo, b: ClientInfo, settings: any) {
    const id = `offer_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    const offer: Offer = { id, a, b, settings, acceptances: new Set() };
    this.offers.set(id, offer);
    return offer;
  }

  getOffer(id: string) {
    return this.offers.get(id);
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

  async finalizeGame(offer: Offer) {
    const game = new Game();
    // keep minimal player info for history: clientId, userId, firstname, lastname, email, and display name
    game.players = [offer.a, offer.b].map((p) => ({
      clientId: p.clientId,
      userId: p.user?.id || p.user?._id || null,
      firstname: p.user?.firstname || null,
      lastname: p.user?.lastname || null,
      email: p.user?.email || null,
      name: p.user?.name || p.user?.firstname || p.user?.lastname || p.user?.email || p.clientId,
    }));
    game.settings = offer.settings;
    game.createdAt = Date.now();
    console.log('[MatchmakingService] saving game with players:', game.players.map(p => p.name));
    try {
      const saved = await this.gameRepo.save(game as any);
      console.log('[MatchmakingService] game saved successfully:', saved._id || saved.id);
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
