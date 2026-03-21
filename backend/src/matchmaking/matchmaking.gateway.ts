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

  constructor(
    private readonly mm: MatchmakingService,
    private readonly competitionService: CompetitionService,
  ) {}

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
  }

  handleDisconnect(client: Socket) {
    console.log('[MatchGateway] client disconnected', client.id);
    // remove from all queues
    // naive: iterate keys and remove
    for (const key of Array.from(this.mm['queues'].keys())) {
      this.mm.dequeueBySocket(key, client.id);
    }
  }

  @SubscribeMessage('join_queue')
  async onJoinQueue(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    try {
      const { language, difficulty, clientId, queueSessionId, user } = data || {};
      const settingsKey = `lang:${language}::diff:${difficulty}`;
      const clientInfo = { socketId: client.id, clientId, queueSessionId, user, joinedAt: Date.now() };

      // If the client already left this session, ignore late join_queue (fixes join/leave race).
      if (this.mm.isSessionCancelled(clientId, queueSessionId)) {
        console.log('[MatchGateway] Ignoring late join_queue for cancelled session', clientId, queueSessionId);
        return { status: 'ignored_cancelled' };
      }

      // try to find match
      let other = this.mm.findMatchAndPop(settingsKey, clientInfo);
      let attempts = 0;
      while (other && !this.isSocketConnected(other.socketId) && attempts < 5) {
        // Discard stale/disconnected entries and keep searching.
        this.mm.dequeueBySocket(settingsKey, other.socketId);
        other = this.mm.findMatchAndPop(settingsKey, clientInfo);
        attempts++;
      }
      if (other) {
        // found a match, create an offer and notify both
        const offer = this.mm.createOffer(other, clientInfo, { language, difficulty });

        const payloadA = { offerId: offer.id, opponent: { clientId: clientInfo.clientId, user: clientInfo.user } };
        const payloadB = { offerId: offer.id, opponent: { clientId: other.clientId, user: other.user } };

        this.server.to(other.socketId).emit('offer', payloadA);
        this.server.to(client.id).emit('offer', payloadB);

        // set timeout to cancel
        const t = setTimeout(() => {
          // cancel offer after 10s
          this.server.to(other.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'timeout' });
          this.server.to(client.id).emit('offer_cancelled', { offerId: offer.id, reason: 'timeout' });
          this.mm.cancelOffer(offer.id);
        }, 10000);
        this.mm.setOfferTimeout(offer.id, t);
        console.log('[MatchGateway] Sent offer', offer.id, 'between', other.socketId, client.id);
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
    this.mm.cancelOffer(offerId);
    return { status: 'declined' };
  }
}
