import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { AdminGuard } from '../auth/admin.guard';
import { CreateHackathonDto } from './dto/create-hackathon.dto';
import { UpdateHackathonDto } from './dto/update-hackathon.dto';
import { HackathonService } from './hackathon.service';

@Controller('hackathons')
export class HackathonController {
  constructor(private readonly hackathons: HackathonService) {}

  @Public()
  @Get()
  browse(@Query('q') q?: string) {
    return this.hackathons.findPublishedForBrowse(q);
  }

  @UseGuards(AdminGuard)
  @Get('admin/list')
  adminList() {
    return this.hackathons.findAllForAdmin();
  }

  @Public()
  @Get(':id')
  async getOne(@Param('id') id: string) {
    const h = await this.hackathons.findPublishedByIdOrThrow(id);
    return this.hackathons.toPublicDetail(h);
  }

  @UseGuards(AdminGuard)
  @Post()
  create(@Request() req, @Body() dto: CreateHackathonDto) {
    return this.hackathons.create(dto, req.user.sub);
  }

  @UseGuards(AdminGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateHackathonDto) {
    return this.hackathons.update(id, dto);
  }

  @UseGuards(AdminGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.hackathons.remove(id);
  }
}
