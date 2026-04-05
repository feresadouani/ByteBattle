import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { CompetitionService } from './competition.service';
import { CompetitionStatus } from './competition.entity';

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

  constructor(private readonly competitionService: CompetitionService) {}

  private readonly lastEmoteAt = new Map<string, number>();
  private readonly EMOTE_COOLDOWN_MS = 2000;

  private roomId(competitionId: string) {
    return `comp:${competitionId}`;
  }

  /** Per-user room for targeted battle chat (team / all) */
  private userRoomId(competitionId: string, userId: string) {
    return `comp:${competitionId}:u:${String(userId)}`;
  }

  @SubscribeMessage('join_competition')
  onJoinCompetition(
    @MessageBody() data: { competitionId?: string; userId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const competitionId = String(data?.competitionId || '').trim();
    const userId = String(data?.userId || '').trim();
    if (!competitionId || !userId) return { status: 'error', message: 'Missing competitionId or userId' };

    client.join(this.roomId(competitionId));
    client.join(this.userRoomId(competitionId, userId));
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

  @SubscribeMessage('code_update')
  onCodeUpdate(
    @MessageBody() data: { competitionId?: string; userId?: string; code?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const competitionId = String(data?.competitionId || '').trim();
    if (!competitionId) return;

    // Send code update to everyone else in this match room
    client.to(this.roomId(competitionId)).emit('teammate_code_update', {
      userId: data.userId,
      code: data.code,
    });
  }

  @SubscribeMessage('battle_chat')
  async onBattleChat(
    @MessageBody()
    data: { competitionId?: string; userId?: string; text?: string; senderName?: string },
    @ConnectedSocket() _client: Socket,
  ) {
    const competitionId = String(data?.competitionId || '').trim();
    const userId = String(data?.userId || '').trim();
    const raw = String(data?.text || '').trim();
    const senderName = String(data?.senderName || 'Player').slice(0, 80);

    if (!competitionId || !userId) return { status: 'error', message: 'Missing ids' };
    if (!raw || raw.length > 500) return { status: 'error', message: 'Invalid text' };

    let competition;
    try {
      competition = await this.competitionService.getCompetition(competitionId);
    } catch {
      return { status: 'error', message: 'Not found' };
    }

    if (competition.status !== CompetitionStatus.IN_PROGRESS) {
      return { status: 'error', message: 'Not in progress' };
    }

    const participantIds: string[] = (competition.participants || []).map((p) => String(p));
    if (!participantIds.includes(userId)) {
      return { status: 'error', message: 'Forbidden' };
    }

    const isAll = /^\/all(\s|$)/i.test(raw);
    const body = isAll ? raw.replace(/^\/all\s*/i, '').trim() : raw;
    if (!body) return { status: 'error', message: 'Empty' };

    const payload = {
      competitionId,
      fromUserId: userId,
      senderName,
      channel: isAll ? 'all' : 'team',
      text: body,
      ts: Date.now(),
    };

    let targetUserIds: string[];

    const teams = competition.teams;
    const teamEntries: unknown[] =
      teams && typeof teams === 'object' ? Object.values(teams as Record<string, unknown>) : [];
    const hasStructuredTeams = teamEntries.some((arr) => Array.isArray(arr) && arr.length >= 2);

    if (hasStructuredTeams) {
      let myTeam: string[] | null = null;
      for (const ids of teamEntries) {
        if (!Array.isArray(ids)) continue;
        const strIds = ids.map((x) => String(x));
        if (strIds.includes(userId)) {
          myTeam = strIds;
          break;
        }
      }
      if (isAll) {
        targetUserIds = Array.from(new Set(participantIds));
      } else if (myTeam && myTeam.length > 0) {
        targetUserIds = Array.from(new Set(myTeam));
      } else {
        targetUserIds = Array.from(new Set(participantIds));
      }
    } else {
      // 1v1 or no team split: everyone in the match sees both team and /all
      targetUserIds = Array.from(new Set(participantIds));
    }

    for (const uid of targetUserIds) {
      try {
        this.server.to(this.userRoomId(competitionId, uid)).emit('battle_chat_message', payload);
      } catch {
        /* ignore */
      }
    }

    return { status: 'ok' };
  }
}
