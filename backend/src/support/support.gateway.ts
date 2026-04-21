import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { SupportService } from './support.service';
import { SupportRealtimeService } from './support-realtime.service';
import { UserRole } from '../user/User.entity';

const ticketRoom = (ticketId: string) => `support-ticket:${ticketId}`;
const incomingRoom = 'support-incoming';

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(val);
  }
  return out;
}

@WebSocketGateway({
  namespace: '/support',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class SupportGateway implements OnGatewayInit {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly support: SupportService,
    private readonly realtime: SupportRealtimeService,
  ) {}

  afterInit(server: Server) {
    this.realtime.setServer(server);
  }

  async handleConnection(client: Socket) {
    try {
      const cookies = parseCookies(client.handshake.headers?.cookie as any);
      const token = cookies['access_token'];
      if (!token) {
        // eslint-disable-next-line no-console
        console.log('[SupportGateway] missing access_token cookie; disconnecting', client.id);
        client.disconnect(true);
        return;
      }
      const secret = process.env.JWT_SECRET;
      const payload = await this.jwtService.verifyAsync(token, { secret });
      client.data.user = payload;
      // eslint-disable-next-line no-console
      console.log('[SupportGateway] connected', client.id, 'sub:', payload?.sub);
    } catch {
      // eslint-disable-next-line no-console
      console.log('[SupportGateway] auth failed; disconnecting', client.id);
      client.disconnect(true);
    }
  }

  @SubscribeMessage('support:join_incoming')
  async onJoinIncoming(@ConnectedSocket() client: Socket) {
    const user = client.data.user;
    if (!user) throw new WsException('Unauthorized');
    if (String(user?.role) !== UserRole.ADMIN) throw new WsException('Admin access required');
    client.join(incomingRoom);
    // eslint-disable-next-line no-console
    console.log('[SupportGateway] joined room', incomingRoom, 'client', client.id);
    return { status: 'joined', room: incomingRoom };
  }

  @SubscribeMessage('support:leave_incoming')
  async onLeaveIncoming(@ConnectedSocket() client: Socket) {
    client.leave(incomingRoom);
    return { status: 'left', room: incomingRoom };
  }

  @SubscribeMessage('support:join_ticket')
  async onJoinTicket(
    @MessageBody() body: { ticketId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const ticketId = String(body?.ticketId || '').trim();
    if (!ticketId) throw new WsException('ticketId required');

    const user = client.data.user;
    if (!user) throw new WsException('Unauthorized');

    // Access check (owner or admin)
    try {
      await this.support.getTicket(ticketId, user);
    } catch {
      throw new WsException('Access denied');
    }

    client.join(ticketRoom(ticketId));
    // eslint-disable-next-line no-console
    console.log('[SupportGateway] joined room', ticketRoom(ticketId), 'client', client.id);
    return { status: 'joined', ticketId };
  }

  @SubscribeMessage('support:leave_ticket')
  async onLeaveTicket(
    @MessageBody() body: { ticketId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const ticketId = String(body?.ticketId || '').trim();
    if (!ticketId) return { status: 'ok' };
    client.leave(ticketRoom(ticketId));
    return { status: 'left', ticketId };
  }
}
