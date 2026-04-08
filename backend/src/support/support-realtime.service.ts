import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import { SupportTicket } from './support-ticket.entity';

const ticketRoom = (ticketId: string) => `support-ticket:${ticketId}`;
const incomingRoom = 'support-incoming';

function normalizeTicketForWire(ticket: SupportTicket): any {
  const plain: any = { ...(ticket as any) };
  if (plain?._id != null) plain._id = String(plain._id);
  return plain;
}

@Injectable()
export class SupportRealtimeService {
  private server?: Server;

  setServer(server: Server) {
    this.server = server;
  }

  joinTicketRoom(clientId: string, ticketId: string) {
    // no-op placeholder (rooms are joined in gateway)
    return { clientId, room: ticketRoom(ticketId) };
  }

  emitTicketUpdated(ticket: SupportTicket) {
    const id = String((ticket as any)?._id ?? '');
    if (!id) return;
    const payload = normalizeTicketForWire(ticket);
    // eslint-disable-next-line no-console
    console.log('[SupportRealtime] emit support:ticket_updated', id);
    this.server?.to(ticketRoom(id)).emit('support:ticket_updated', payload);
  }

  emitNewIncomingTicket(ticket: SupportTicket) {
    const id = String((ticket as any)?._id ?? '');
    if (!id) return;
    const payload = normalizeTicketForWire(ticket);
    // eslint-disable-next-line no-console
    console.log('[SupportRealtime] emit support:new_ticket', id);
    this.server?.to(incomingRoom).emit('support:new_ticket', payload);
  }
}
