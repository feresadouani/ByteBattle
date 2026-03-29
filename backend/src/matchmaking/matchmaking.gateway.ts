import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MatchmakingService } from './matchmaking.service';
import { CompetitionService } from '../competition/competition.service';

@WebSocketGateway({
  namespace: '/match',
  cors: {
    origin: (origin, callback) => callback(null, true),
    credentials: true,
  },
})
export class MatchmakingGateway {
  @WebSocketServer()
  server: Server;

  private readonly disconnectGraceMs = 8000;
  private readonly disconnectTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly mm: MatchmakingService,
    private readonly competitionService: CompetitionService,
  ) {}

  private settingsKeyFromOffer(offer: any): string {
    const lang = String(offer?.settings?.language || 'ALL');
    const diff = String(offer?.settings?.difficulty || 'ALL');
    return `lang:${lang}::diff:${diff}`;
  }

  private createAndDispatchOffer(other: any, clientInfo: any, settings: any) {
    const offer = this.mm.createOffer(other, clientInfo, settings, 10_000);

    const payloadA = {
      offerId: offer.id,
      opponent: { clientId: clientInfo.clientId, user: clientInfo.user },
      offerExpiresAt: offer.expiresAt,
      accepted: false,
      opponentAccepted: false,
    };
    const payloadB = {
      offerId: offer.id,
      opponent: { clientId: other.clientId, user: other.user },
      offerExpiresAt: offer.expiresAt,
      accepted: false,
      opponentAccepted: false,
    };

    this.server.to(other.socketId).emit('offer', payloadA);
    this.server.to(clientInfo.socketId).emit('offer', payloadB);

    const msRemaining = Math.max(0, offer.expiresAt - Date.now());
    const t = setTimeout(() => {
      const current = this.mm.getOffer(offer.id);
      if (!current) return;
      this.server.to(current.a.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'timeout' });
      this.server.to(current.b.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'timeout' });
      this.requeueOfferParticipants(current);
      this.mm.cancelOffer(offer.id);
    }, msRemaining);

    this.mm.setOfferTimeout(offer.id, t);
    return offer;
  }

  private tryMatchQueuedClient(settingsKey: string, clientInfo: any): boolean {
    if (!this.isSocketConnected(clientInfo?.socketId)) return false;

    let other = this.mm.findMatchAndPop(settingsKey, clientInfo);
    let attempts = 0;
    while (other && !this.isSocketConnected(other.socketId) && attempts < 5) {
      this.mm.dequeueBySocket(settingsKey, other.socketId);
      other = this.mm.findMatchAndPop(settingsKey, clientInfo);
      attempts++;
    }

    if (!other) return false;
    this.createAndDispatchOffer(other, clientInfo, {
      language: clientInfo?.settings?.language || clientInfo?.language || 'ALL',
      difficulty: clientInfo?.settings?.difficulty || clientInfo?.difficulty || 'ALL',
    });
    return true;
  }

  private requeueOfferParticipants(offer: any) {
    if (!offer) return;
    const key = this.settingsKeyFromOffer(offer);
    const players = [offer.a, offer.b].filter(Boolean);

    for (const p of players) {
      if (!p?.clientId) continue;
      this.mm.dequeueByClientId(p.clientId);
      this.mm.enqueue(key, { ...p, joinedAt: Date.now() });

      try {
        this.server.to(p.socketId).emit('queue_requeued', {
          reason: 'offer_cancelled',
          language: offer?.settings?.language || 'ALL',
          difficulty: offer?.settings?.difficulty || 'ALL',
        });
      } catch (e) {}
    }

    // Immediately attempt a rematch so users don't need to refresh or rejoin manually.
    const trigger = players.find((p) => p?.clientId);
    if (!trigger?.clientId) return;

    const syntheticClient = {
      ...trigger,
      settings: {
        language: offer?.settings?.language || 'ALL',
        difficulty: offer?.settings?.difficulty || 'ALL',
      },
    };

    // Remove trigger from queue before matching to mimic join_queue behavior.
    this.mm.dequeueByClientId(trigger.clientId);
    const matched = this.tryMatchQueuedClient(key, syntheticClient);
    if (!matched) {
      this.mm.enqueue(key, { ...trigger, joinedAt: Date.now() });
    }
  }

  private requeueSingleParticipant(offer: any, participant: any) {
    if (!offer || !participant?.clientId) return;
    const key = this.settingsKeyFromOffer(offer);

    this.mm.dequeueByClientId(participant.clientId);
    this.mm.enqueue(key, { ...participant, joinedAt: Date.now() });

    try {
      this.server.to(participant.socketId).emit('queue_requeued', {
        reason: 'offer_cancelled',
        language: offer?.settings?.language || 'ALL',
        difficulty: offer?.settings?.difficulty || 'ALL',
      });
    } catch (e) {}

    const syntheticClient = {
      ...participant,
      settings: {
        language: offer?.settings?.language || 'ALL',
        difficulty: offer?.settings?.difficulty || 'ALL',
      },
    };

    this.mm.dequeueByClientId(participant.clientId);
    const matched = this.tryMatchQueuedClient(key, syntheticClient);
    if (!matched) {
      this.mm.enqueue(key, { ...participant, joinedAt: Date.now() });
    }
  }

  private isSocketConnected(socketId: string): boolean {
    try {
      const anyServer: any = this.server as any;
      const socketsMap = anyServer?.sockets?.sockets;
      if (socketsMap && typeof socketsMap.has === 'function') return socketsMap.has(socketId);
      if (socketsMap && typeof socketsMap.get === 'function') return !!socketsMap.get(socketId);
      // Fallback best-effort
      return true;
    } catch {
      return true;
    }
  }

  handleConnection(client: Socket) {
    // client.handshake.query may contain user info
    console.log('[MatchGateway] client connected', client.id, client.handshake.query);

    const clientId = String(client.handshake?.query?.clientId || '').trim();
    if (!clientId) return;

    const pending = this.disconnectTimers.get(clientId);
    if (pending) {
      clearTimeout(pending);
      this.disconnectTimers.delete(clientId);
    }

    const restoredOffers = this.mm.rebindClientSocket(clientId, client.id);
    for (const offer of restoredOffers) {
      const opponent = offer.a?.clientId === clientId ? offer.b : offer.a;
      const opponentClientId = opponent?.clientId;
      const accepted = !!clientId && offer.acceptances.has(clientId);
      const opponentAccepted = !!opponentClientId && offer.acceptances.has(opponentClientId);
      this.server.to(client.id).emit('offer', {
        offerId: offer.id,
        opponent: { clientId: opponent?.clientId, user: opponent?.user },
        offerExpiresAt: offer.expiresAt,
        accepted,
        opponentAccepted,
      });
    }
  }

  handleDisconnect(client: Socket) {
    console.log('[MatchGateway] client disconnected', client.id);

    const clientId = String(client.handshake?.query?.clientId || '').trim();
    if (!clientId) {
      this.mm.removeFromAllQueuesBySocket(client.id);
      const affectedOffers = this.mm.cancelOffersBySocket(client.id);
      for (const offer of affectedOffers) {
        try {
          this.server.to(offer.a.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'disconnect' });
        } catch (e) {}
        try {
          this.server.to(offer.b.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'disconnect' });
        } catch (e) {}
      }
      return;
    }

    if (this.disconnectTimers.has(clientId)) {
      clearTimeout(this.disconnectTimers.get(clientId)!);
      this.disconnectTimers.delete(clientId);
    }

    // Grace period: allow quick refresh/reconnect without killing offer/queue state.
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(clientId);

      const offers = this.mm.getOffersByClientId(clientId);
      for (const offer of offers) {
        try {
          this.server.to(offer.a.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'disconnect' });
        } catch (e) {}
        try {
          this.server.to(offer.b.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'disconnect' });
        } catch (e) {}
        this.mm.cancelOffer(offer.id);
      }

      this.mm.dequeueByClientId(clientId);
    }, this.disconnectGraceMs);

    this.disconnectTimers.set(clientId, timer);
  }

  @SubscribeMessage('join_queue')
  async onJoinQueue(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    try {
      const { language, difficulty, clientId, queueSessionId, user } = data || {};
      const settingsKey = `lang:${language}::diff:${difficulty}`;
      const clientInfo = { socketId: client.id, clientId, queueSessionId, user, joinedAt: Date.now() };

      // Idempotency guard: if this client already has a pending offer, re-send it instead of re-enqueueing.
      const existingOffers = this.mm.getOffersByClientId(clientId);
      if (existingOffers.length > 0) {
        const offer = existingOffers[0];
        const opponent = offer.a?.clientId === clientId ? offer.b : offer.a;
        const opponentClientId = opponent?.clientId;
        const accepted = !!clientId && offer.acceptances.has(clientId);
        const opponentAccepted = !!opponentClientId && offer.acceptances.has(opponentClientId);

        this.server.to(client.id).emit('offer', {
          offerId: offer.id,
          opponent: { clientId: opponent?.clientId, user: opponent?.user },
          offerExpiresAt: offer.expiresAt,
          accepted,
          opponentAccepted,
        });

        return { status: 'in_offer', offerId: offer.id };
      }

      // If the client already left this session, ignore late join_queue (fixes join/leave race).
      if (this.mm.isSessionCancelled(clientId, queueSessionId)) {
        console.log('[MatchGateway] Ignoring late join_queue for cancelled session', clientId, queueSessionId);
        return { status: 'ignored_cancelled' };
      }

      // try to find match
      const matched = this.tryMatchQueuedClient(settingsKey, {
        ...clientInfo,
        language,
        difficulty,
        settings: { language, difficulty },
      });
      if (matched) {
        console.log('[MatchGateway] Sent offer for client', client.id);
        return { status: 'match_created' };
      }

      // otherwise enqueue
      this.mm.enqueue(settingsKey, clientInfo);
      console.log('[MatchGateway] Enqueued', client.id, 'for', settingsKey);
      return { status: 'enqueued' };
    } catch (err) {
      console.error('[MatchGateway] join_queue error', err);
      return { status: 'error', error: String(err) };
    }
  }

  @SubscribeMessage('leave_queue')
  onLeaveQueue(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    const { language, difficulty, clientId, queueSessionId } = data || {};
    const settingsKey = `lang:${language}::diff:${difficulty}`;
    this.mm.markSessionCancelled(clientId, queueSessionId);
    this.mm.dequeueBySocket(settingsKey, client.id);
    this.mm.dequeueByClientId(clientId);
    return { status: 'left' };
  }

  @SubscribeMessage('accept_offer')
  async onAccept(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    const { offerId, clientId } = data || {};
    console.log('[MatchGateway] accept_offer received from', client.id, 'clientId:', clientId, 'offerId:', offerId);
    const offer = this.mm.acceptOffer(offerId, clientId); // Pass clientId instead of socket ID
    if (!offer) {
      console.warn('[MatchGateway] offer not found for', offerId);
      return { status: 'no_offer' };
    }
    console.log('[MatchGateway] accept recorded for clientId', clientId, 'in offer', offerId);
    console.log('[MatchGateway] offer.a.clientId:', offer.a.clientId, 'offer.b.clientId:', offer.b.clientId);
    console.log('[MatchGateway] acceptances set:', Array.from(offer.acceptances));
    // if both accepted (check by clientId, not socketId)
    const bothAccepted = offer.a.clientId && offer.b.clientId && 
                         offer.acceptances.has(offer.a.clientId) && 
                         offer.acceptances.has(offer.b.clientId);
    console.log('[MatchGateway] both accepted?', bothAccepted, offer.acceptances.size, 'acceptances');
    if (bothAccepted) {
      // finalize game
      if (offer.timeout) clearTimeout(offer.timeout);
      // Notify both clients immediately so UI can switch from "waiting" to "preparing" while competition is generated.
      this.server.to(offer.a.socketId).emit('match_preparing', { offerId });
      this.server.to(offer.b.socketId).emit('match_preparing', { offerId });
      try {
        console.log('[MatchGateway] finalizing game for offer', offerId);
        const game = await this.mm.finalizeGame(offer);
        console.log('[MatchGateway] game saved:', game._id || game.id);

        // Create an actual Competition automatically (same logic as Competition flow).
        let competitionId: string | null = null;
        try {
          const hostId = String(offer.a.user?.id ?? offer.a.user?._id ?? '');
          const opponentId = String(offer.b.user?.id ?? offer.b.user?._id ?? '');
          const matchId = String((game as any)._id ?? (game as any).id ?? '');
          if (hostId && opponentId && matchId) {
            const competition = await this.competitionService.createQueuedCompetition({
              hostId,
              opponentId,
              language: offer.settings?.language ?? 'ALL',
              difficulty: offer.settings?.difficulty ?? 'ALL',
              matchId,
            });
            competitionId = String((competition as any)._id);
            console.log('[MatchGateway] queued competition created:', competitionId);
          } else {
            console.warn('[MatchGateway] missing user ids; skipping competition creation', { hostId, opponentId, matchId });
          }
        } catch (err) {
          console.error('[MatchGateway] createQueuedCompetition error', err);
        }

        // notify both
        this.server.to(offer.a.socketId).emit('game_created', { game, competitionId });
        this.server.to(offer.b.socketId).emit('game_created', { game, competitionId });
        console.log('[MatchGateway] game_created event sent to both sockets');
      } catch (err) {
        console.error('[MatchGateway] finalizeGame error', err, err.stack);
      }
    }
    return { status: 'accepted' };
  }

  @SubscribeMessage('decline_offer')
  onDecline(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    const { offerId } = data || {};
    const offer = this.mm.getOffer(offerId);
    if (!offer) return { status: 'no_offer' };
    // cancel and notify both
    if (offer.timeout) clearTimeout(offer.timeout);
    // notify the other player that opponent declined
    const otherSocket = offer.a.socketId === client.id ? offer.b.socketId : offer.a.socketId;
    try {
      this.server.to(otherSocket).emit('opponent_declined', { offerId, by: client.id });
    } catch (e) {
      console.warn('[MatchGateway] failed to notify opponent_declined', e);
    }
    // emit generic offer_cancelled to both as well
    this.server.to(offer.a.socketId).emit('offer_cancelled', { offerId, reason: 'declined' });
    this.server.to(offer.b.socketId).emit('offer_cancelled', { offerId, reason: 'declined' });

    // On explicit decline, only requeue the non-declining player.
    const declinerIsA = offer.a.socketId === client.id;
    const survivor = declinerIsA ? offer.b : offer.a;
    this.requeueSingleParticipant(offer, survivor);

    this.mm.cancelOffer(offerId);
    return { status: 'declined' };
  }
}
