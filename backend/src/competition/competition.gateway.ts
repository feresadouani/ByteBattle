import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

const ALLOWED_EMOTES = [
  'GOOD LUCK',
  'I WILL WIN',
  'NICE TRY',
  'GG',
  'WELL PLAYED',
  'WOW',
  'LOL',
  'HURRY UP',
  'RESPECT',
] as const;

type AllowedEmote = (typeof ALLOWED_EMOTES)[number];

@WebSocketGateway({
  namespace: '/competition',
  cors: {
    origin: (origin, callback) => callback(null, true),
    credentials: true,
  },
})
export class CompetitionGateway {
  @WebSocketServer()
  server: Server;

  private readonly lastEmoteAt = new Map<string, number>();
  private readonly EMOTE_COOLDOWN_MS = 2000;

  private roomId(competitionId: string) {
    return `comp:${competitionId}`;
  }

  @SubscribeMessage('join_competition')
  onJoinCompetition(
    @MessageBody() data: { competitionId?: string; userId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const competitionId = String(data?.competitionId || '').trim();
    if (!competitionId) return { status: 'error', message: 'Missing competitionId' };

    client.join(this.roomId(competitionId));
    return { status: 'joined' };
  }

  @SubscribeMessage('send_emote')
  onSendEmote(
    @MessageBody() data: { competitionId?: string; userId?: string; text?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const competitionId = String(data?.competitionId || '').trim();
    const userId = String(data?.userId || '').trim();
    const text = String(data?.text || '').trim().toUpperCase();

    if (!competitionId || !userId) return { status: 'error' };

    const key = `${competitionId}:${userId}`;
    const now = Date.now();
    const last = this.lastEmoteAt.get(key) || 0;
    const delta = now - last;
    if (delta < this.EMOTE_COOLDOWN_MS) {
      return { status: 'cooldown', retryAfterMs: this.EMOTE_COOLDOWN_MS - delta };
    }
    if (!ALLOWED_EMOTES.includes(text as AllowedEmote)) {
      return { status: 'error', message: 'Invalid emote' };
    }

    const payload = {
      competitionId,
      fromUserId: userId,
      text,
      ts: Date.now(),
    };

    this.lastEmoteAt.set(key, now);

    this.server.to(this.roomId(competitionId)).emit('emote', payload);
    return { status: 'sent' };
  }
}
