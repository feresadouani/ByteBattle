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
    const mode = String(offer?.mode || '1v1');
    return `lang:${lang}::diff:${diff}::mode:${mode}`;
  }

  private queueRoomName(settingsKey: string) {
    return `queue:${settingsKey}`;
  }

  private socketById(socketId: string): Socket | undefined {
    const map = (this.server as any).sockets as Map<string, Socket> | undefined;
    return map?.get(socketId);
  }

  private joinQueueRoomForSocket(socketId: string, settingsKey: string) {
    if (!socketId || !settingsKey) return;
    try {
      const sock = this.socketById(socketId);
      sock?.join(this.queueRoomName(settingsKey));
    } catch (e) {
      console.warn('[MatchGateway] joinQueueRoomForSocket', e);
    }
  }

  private leaveAllQueueRoomsBySocketId(socketId: string) {
    if (!socketId) return;
    try {
      const sock = this.socketById(socketId);
      if (!sock) return;
      for (const room of sock.rooms) {
        if (typeof room === 'string' && room.startsWith('queue:')) {
          sock.leave(room);
        }
      }
    } catch (e) {
      console.warn('[MatchGateway] leaveAllQueueRoomsBySocketId', e);
    }
  }

  private createAndDispatchOffer(other: any, clientInfo: any, settings: any, mode: string = '1v1') {
    let offer;
    if (mode === '2v2') {
      // For 2v2, other should be [player2, player3, player4]
      const players = Array.isArray(other) ? other : [other];
      if (players.length === 3) {
        offer = this.mm.createOffer(clientInfo, players[0], settings, 10_000, players[1], players[2]);
      } else {
        return null; // Not enough players
      }
    } else {
      // 1v1 mode
      offer = this.mm.createOffer(other, clientInfo, settings, 10_000);
    }

    if (!offer) return null;

    const matchedSockets =
      mode === '1v1'
        ? [clientInfo?.socketId, other?.socketId].filter(Boolean)
        : [clientInfo?.socketId, ...(Array.isArray(other) ? other.map((p: any) => p?.socketId) : [])].filter(Boolean);
    for (const sid of matchedSockets) {
      this.leaveAllQueueRoomsBySocketId(sid as string);
    }

    // For 1v1
    if (mode === '1v1') {
      const payloadA = {
        offerId: offer.id,
        opponent: { clientId: clientInfo.clientId, user: clientInfo.user },
        offerExpiresAt: offer.expiresAt,
        accepted: false,
        opponentAccepted: false,
        mode: '1v1',
      };
      const payloadB = {
        offerId: offer.id,
        opponent: { clientId: other.clientId, user: other.user },
        offerExpiresAt: offer.expiresAt,
        accepted: false,
        opponentAccepted: false,
        mode: '1v1',
      };

      this.server.to(other.socketId).emit('offer', payloadA);
      this.server.to(clientInfo.socketId).emit('offer', payloadB);
    } else {
      // For 2v2, send offer to all 4 players
      const allPlayers = [clientInfo, offer.b, offer.c, offer.d];
      for (let i = 0; i < allPlayers.length; i++) {
        const player = allPlayers[i];
        const teammates = allPlayers.filter((p, idx) => [0, 1].includes(idx) && idx !== i).map(p => ({ name: p.user?.firstname || p.clientId }));
        const opponents = allPlayers.filter((p, idx) => ![0, 1].includes(idx)).map(p => ({ name: p.user?.firstname || p.clientId }));
        
        const payload = {
          offerId: offer.id,
          mode: '2v2',
          teammates,
          opponents,
          offerExpiresAt: offer.expiresAt,
          accepted: false,
          allAccepted: false,
        };
        this.server.to(player.socketId).emit('offer', payload);
      }
    }

    const msRemaining = Math.max(0, offer.expiresAt - Date.now());
    const t = setTimeout(() => {
      const current = this.mm.getOffer(offer.id);
      if (!current) return;
      
      const allPlayers = mode === '2v2' ? [current.a, current.b, current.c, current.d].filter(Boolean) : [current.a, current.b];
      for (const p of allPlayers) {
        if (!p?.socketId) continue;
        try {
          this.server.to(p.socketId).emit('offer_cancelled', { offerId: offer.id, reason: 'timeout', mode });
        } catch (e) {}
      }
      
      this.requeueOfferParticipants(current);
      this.mm.cancelOffer(offer.id);
    }, msRemaining);

    this.mm.setOfferTimeout(offer.id, t);
    return offer;
  }

  private tryMatchQueuedClient(settingsKey: string, clientInfo: any, mode: string = '1v1'): boolean {
    if (!this.isSocketConnected(clientInfo?.socketId)) return false;

    if (mode === '2v2') {
      // For 2v2, find 3 more players
      let others = this.mm.findMatch2v2AndPop(settingsKey, [clientInfo]);
      let attempts = 0;
      while (others && attempts < 5) {
        const allPlayers = [clientInfo, ...others];
        const disconnected = allPlayers.find(p => !this.isSocketConnected(p?.socketId));
        if (disconnected) {
          // Re-enqueue all and retry
          for (const p of allPlayers) {
            this.mm.dequeueBySocket(settingsKey, p.socketId);
          }
          others = this.mm.findMatch2v2AndPop(settingsKey, [clientInfo]);
          attempts++;
        } else {
          break;
        }
      }

      if (!others || others.length !== 3) return false;

      this.createAndDispatchOffer(others, clientInfo, {
        language: clientInfo?.settings?.language || clientInfo?.language || 'ALL',
        difficulty: clientInfo?.settings?.difficulty || clientInfo?.difficulty || 'ALL',
      }, '2v2');
      return true;
    } else {
      // 1v1 mode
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
      }, '1v1');
      return true;
    }
  }

  private requeueOfferParticipants(offer: any) {
    if (!offer) return;
    const key = this.settingsKeyFromOffer(offer);
    const mode = offer.mode || '1v1';
    // For 2v2, requeue all 4 players; for 1v1, just a and b
    const players = mode === '2v2'
      ? [offer.a, offer.b, offer.c, offer.d].filter(Boolean)
      : [offer.a, offer.b].filter(Boolean);

    for (const p of players) {
      if (!p?.clientId) continue;
      this.mm.dequeueByClientId(p.clientId);
      this.mm.enqueue(key, { ...p, joinedAt: Date.now() });
      this.joinQueueRoomForSocket(p.socketId, key);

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
    const matched = this.tryMatchQueuedClient(key, syntheticClient, mode);
    if (!matched) {
      this.mm.enqueue(key, { ...trigger, joinedAt: Date.now() });
    }
  }

  private requeueSingleParticipant(offer: any, participant: any) {
    if (!offer || !participant?.clientId) return;
    const key = this.settingsKeyFromOffer(offer);

    this.mm.dequeueByClientId(participant.clientId);
    this.mm.enqueue(key, { ...participant, joinedAt: Date.now() });
    this.joinQueueRoomForSocket(participant.socketId, key);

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

  /** Broadcast live queue size to all players waiting in compatible queues */
  private notifyQueueUpdate(settingsKey: string, mode: string) {
    const sockets = this.mm.getCompatibleSockets(settingsKey);
    const count = sockets.length;
    const required = mode === '2v2' ? 4 : 2;
    for (const socketId of sockets) {
      try {
        this.server.to(socketId).emit('queue_update', { count, required, mode });
      } catch (e) {}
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
      const { language, difficulty, mode = '1v1', clientId, queueSessionId, user } = data || {};
      const settingsKey = `lang:${language}::diff:${difficulty}::mode:${mode}`;
      const clientInfo = { 
        socketId: client.id, 
        clientId, 
        queueSessionId, 
        user, 
        joinedAt: Date.now(),
        mode,
      };

      // Idempotency guard: if this client already has a pending offer, re-send it instead of re-enqueueing.
      const existingOffers = this.mm.getOffersByClientId(clientId);
      if (existingOffers.length > 0) {
        const offer = existingOffers[0];
        
        if (offer.mode === '2v2') {
          // For 2v2, send full team info
          const team1 = [offer.a, offer.b];
          const team2 = [offer.c, offer.d].filter(Boolean);
          const payload = {
            offerId: offer.id,
            mode: '2v2',
            team1: team1.map(p => ({ name: p?.user?.firstname || p?.clientId })),
            team2: team2.map(p => ({ name: p?.user?.firstname || p?.clientId })),
            offerExpiresAt: offer.expiresAt,
            allAccepted: offer.acceptances.size === 4,
          };
          this.server.to(client.id).emit('offer', payload);
        } else {
          // For 1v1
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
            mode: '1v1',
          });
        }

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
      }, mode);
      if (matched) {
        console.log('[MatchGateway] Sent offer for client', client.id, 'mode:', mode);
        return { status: 'match_created', mode };
      }

      // otherwise enqueue
      this.mm.enqueue(settingsKey, clientInfo);
      await client.join(this.queueRoomName(settingsKey));
      console.log('[MatchGateway] Enqueued', client.id, 'for', settingsKey);
      // Notify all waiting players (incl. the one who just joined) of updated count
      this.notifyQueueUpdate(settingsKey, mode);
      const count = this.mm.getCompatibleQueueCount(settingsKey);
      const required = mode === '2v2' ? 4 : 2;
      return { status: 'enqueued', mode, count, required };
    } catch (err) {
      console.error('[MatchGateway] join_queue error', err);
      return { status: 'error', error: String(err) };
    }
  }

  @SubscribeMessage('leave_queue')
  onLeaveQueue(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    const { language, difficulty, mode = '1v1', clientId, queueSessionId } = data || {};
    const settingsKey = `lang:${language}::diff:${difficulty}::mode:${mode}`;
    try {
      client.leave(this.queueRoomName(settingsKey));
    } catch (e) {}
    this.mm.markSessionCancelled(clientId, queueSessionId);
    this.mm.dequeueBySocket(settingsKey, client.id);
    this.mm.dequeueByClientId(clientId);
    // Notify remaining players that the count dropped
    this.notifyQueueUpdate(settingsKey, mode);
    return { status: 'left' };
  }

  @SubscribeMessage('accept_offer')
  async onAccept(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    const { offerId, clientId } = data || {};
    console.log('[MatchGateway] accept_offer received from', client.id, 'clientId:', clientId, 'offerId:', offerId);
    const offer = this.mm.acceptOffer(offerId, clientId);
    if (!offer) {
      console.warn('[MatchGateway] offer not found for', offerId);
      return { status: 'no_offer' };
    }
    console.log('[MatchGateway] accept recorded for clientId', clientId, 'in offer', offerId);
    
    const mode = offer.mode || '1v1';
    const requiredAcceptances = mode === '2v2' ? 4 : 2;
    
    if (mode === '2v2') {
      console.log(`[MatchGateway] 2v2 mode: ${offer.acceptances.size}/${requiredAcceptances} players accepted`);
    }
    
    const allAccepted = offer.acceptances.size === requiredAcceptances;
    
    if (allAccepted) {
      // Send match_preparing to all participants
      if (offer.timeout) clearTimeout(offer.timeout);
      
      const allPlayers = [offer.a, offer.b];
      if (offer.c) allPlayers.push(offer.c);
      if (offer.d) allPlayers.push(offer.d);
      
      for (const player of allPlayers) {
        try {
          this.server.to(player.socketId).emit('match_preparing', { offerId });
        } catch (e) {}
      }
      
      try {
        console.log('[MatchGateway] finalizing game for offer', offerId);
        const game = await this.mm.finalizeGame(offer);
        console.log('[MatchGateway] game saved:', game._id || game.id);

        let competitionId: string | null = null;
        try {
          if (mode === '2v2') {
            // For 2v2, create competition with all 4 players
            const playerIds = [offer.a, offer.b, offer.c, offer.d]
              .filter(Boolean)
              .map(p => String(p?.user?.id ?? p?.user?._id ?? ''));
            const hostId = playerIds[0];
            const matchId = String((game as any)._id ?? (game as any).id ?? '');
            
            if (playerIds.length === 4 && hostId && matchId) {
              const competition = await this.competitionService.createQueued2v2Competition({
                playerIds,
                hostId,
                language: offer.settings?.language ?? 'ALL',
                difficulty: offer.settings?.difficulty ?? 'ALL',
                matchId,
                teams: game.teams,
              });
              competitionId = String((competition as any)._id);
              console.log('[MatchGateway] queued 2v2 competition created:', competitionId);
            }
          } else {
            // 1v1 mode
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
            }
          }
        } catch (err) {
          console.error('[MatchGateway] competition creation error', err);
        }

        // Notify all participants
        for (const player of allPlayers) {
          try {
            this.server.to(player.socketId).emit('game_created', { game, competitionId });
          } catch (e) {}
        }
        console.log('[MatchGateway] game_created event sent');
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
    
    if (offer.timeout) clearTimeout(offer.timeout);
    
    const mode = offer.mode || '1v1';
    const allPlayers = [offer.a, offer.b];
    if (mode === '2v2') {
      if (offer.c) allPlayers.push(offer.c);
      if (offer.d) allPlayers.push(offer.d);
    }
    
    // Notify all players that offer was declined
    for (const player of allPlayers) {
      if (player.socketId !== client.id) {
        try {
          this.server.to(player.socketId).emit('opponent_declined', { offerId, by: client.id });
        } catch (e) {
          console.warn('[MatchGateway] failed to notify opponent_declined', e);
        }
      }
      try {
        this.server.to(player.socketId).emit('offer_cancelled', { offerId, reason: 'declined' });
      } catch (e) {}
    }

    // For 2v2, requeue all 4 players; for 1v1, requeue only the non-declining player
    if (mode === '2v2') {
      this.requeueOfferParticipants(offer);
    } else {
      const survivor = offer.a.socketId === client.id ? offer.b : offer.a;
      this.requeueSingleParticipant(offer, survivor);
    }

    this.mm.cancelOffer(offerId);
    return { status: 'declined' };
  }

  @SubscribeMessage('queue_speak')
  onQueueSpeak(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    const handshakeClientId = String(client.handshake?.query?.clientId || '').trim();
    const { clientId, text, language, difficulty, mode = '1v1', senderName } = data || {};
    const bodyClientId = String(clientId || '').trim();
    if (!handshakeClientId || handshakeClientId !== bodyClientId) {
      return { status: 'forbidden' };
    }

    const raw = String(text || '').trim();
    if (!raw || raw.length > 500) return { status: 'bad_text' };

    const isAll = /^\/all(\s|$)/i.test(raw);
    const body = isAll ? raw.replace(/^\/all\s*/i, '').trim() : raw;
    if (!body) return { status: 'empty' };

    const name = String(senderName || client.handshake?.query?.name || 'Player').slice(0, 80);
    const offers = this.mm.getOffersByClientId(bodyClientId);
    const offer = offers[0];

    const payload = {
      clientId: bodyClientId,
      senderName: name,
      channel: isAll ? 'all' : 'team',
      text: body,
      ts: Date.now(),
    };

    if (offer) {
      const offerMode = offer.mode || '1v1';
      if (offerMode === '1v1') {
        const other = offer.a?.clientId === bodyClientId ? offer.b : offer.a;
        const targets = [client.id, other?.socketId].filter(Boolean) as string[];
        const uniq = [...new Set(targets)];
        for (const sid of uniq) {
          try {
            this.server.to(sid).emit('queue_chat_message', payload);
          } catch (e) {}
        }
      } else {
        const onTeam1 =
          offer.a?.clientId === bodyClientId || offer.b?.clientId === bodyClientId;
        const everyone = [offer.a, offer.b, offer.c, offer.d].filter(Boolean);
        const recipients = isAll
          ? everyone
          : onTeam1
            ? [offer.a, offer.b]
            : [offer.c, offer.d];
        const seen = new Set<string>();
        for (const p of recipients) {
          if (!p?.socketId || seen.has(p.socketId)) continue;
          seen.add(p.socketId);
          try {
            this.server.to(p.socketId).emit('queue_chat_message', payload);
          } catch (e) {}
        }
      }
      return { status: 'ok' };
    }

    const settingsKey = `lang:${language || 'ALL'}::diff:${difficulty || 'ALL'}::mode:${mode || '1v1'}`;
    const room = this.queueRoomName(settingsKey);
    if (!client.rooms.has(room)) {
      return { status: 'not_in_queue' };
    }

    const lobbyPayload = {
      ...payload,
      channel: isAll ? 'all' : 'team',
    };
    try {
      this.server.to(room).emit('queue_chat_message', lobbyPayload);
    } catch (e) {}
    return { status: 'ok' };
  }
}
