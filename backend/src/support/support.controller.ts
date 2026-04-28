import { Body, Controller, Get, Param, Patch, Post, Request } from '@nestjs/common';
import { SupportService } from './support.service';
import { CreateSupportTicketDto } from './dto/create-ticket.dto';
import { AddSupportMessageDto } from './dto/add-message.dto';

@Controller('support')
export class SupportController {
  constructor(private readonly support: SupportService) { }

  @Post('tickets')
  async createTicket(@Request() req, @Body() dto: CreateSupportTicketDto) {
    return this.support.createTicket(dto, req.user);
  }

  @Get('tickets/my')
  async myTickets(@Request() req) {
    return this.support.listMyTickets(req.user);
  }

  @Get('tickets/incoming')
  async incoming(@Request() req) {
    return this.support.listIncomingTickets(req.user);
  }

  @Get('tickets/:id')
  async getTicket(@Request() req, @Param('id') id: string) {
    return this.support.getTicket(id, req.user);
  }

  @Post('tickets/:id/messages')
  async addMessage(@Request() req, @Param('id') id: string, @Body() dto: AddSupportMessageDto) {
    return this.support.addMessage(id, dto, req.user);
  }

  @Patch('tickets/:id/claim')
  async claim(@Request() req, @Param('id') id: string) {
    return this.support.claimTicket(id, req.user);
  }

  @Patch('tickets/:id/release')
  async release(@Request() req, @Param('id') id: string) {
    return this.support.releaseTicket(id, req.user);
  }

  @Patch('tickets/:id/close')
  async close(@Request() req, @Param('id') id: string) {
    return this.support.closeTicket(id, req.user);
  }

  @Patch('tickets/:id/reopen')
  async reopen(@Request() req, @Param('id') id: string) {
    return this.support.reopenTicket(id, req.user);
  }

  @Post('tickets/:id/retriage')
  async retriage(@Request() req, @Param('id') id: string) {
    return this.support.retriageTicket(id, req.user);
  }
}
