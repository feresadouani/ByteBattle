import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { Response } from 'express';
import { AssistantService } from './assistant.service';
import { SendMessageDto } from './dto/send-message.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistantService: AssistantService) {}

  @Get('conversations')
  async getConversations(
    @Req() req: Request & { user?: { sub?: string } },
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });

    const conversations = await this.assistantService.listConversations(String(sub));
    return res.json({ conversations });
  }

  @Post('conversations')
  async createConversation(
    @Req() req: Request & { user?: { sub?: string } },
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });

    const convo = await this.assistantService.createConversation(String(sub));
    return res.status(201).json({
      conversation: {
        id: String(convo._id),
        title: convo.title,
        pinned: !!convo.pinned,
        updatedAt: convo.updatedAt,
        createdAt: convo.createdAt,
        preview: '',
      },
    });
  }

  @Patch('conversations/:conversationId')
  async updateConversation(
    @Req() req: Request & { user?: { sub?: string } },
    @Param('conversationId') conversationId: string,
    @Body() dto: UpdateConversationDto,
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });

    const conversation = await this.assistantService.updateConversation(
      String(sub),
      conversationId,
      dto,
    );
    return res.json({ conversation });
  }

  @Delete('conversations/:conversationId')
  async deleteConversation(
    @Req() req: Request & { user?: { sub?: string } },
    @Param('conversationId') conversationId: string,
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });

    await this.assistantService.deleteConversation(String(sub), conversationId);
    return res.status(204).send();
  }

  @Get('conversation')
  async getConversation(
    @Req() req: Request & { user?: { sub?: string } },
    @Query('conversationId') conversationId: string | undefined,
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    const convo = await this.assistantService.getConversation(String(sub), conversationId);
    return res.json({
      conversationId: String(convo._id),
      title: convo.title || 'New conversation',
      messages: convo.messages ?? [],
    });
  }

  @Post('message')
  async sendMessage(
    @Req() req: Request & { user?: { sub?: string } },
    @Body() dto: SendMessageDto,
    @Res() res: Response,
  ) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });

    const result = await this.assistantService.sendMessage(String(sub), dto.content, dto.conversationId);
    return res.json(result);
  }
}
