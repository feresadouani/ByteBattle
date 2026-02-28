import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { PathLevelService } from './path-level.service';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { CreatePathLevelDto } from './dto/create-path-level.dto';

@Controller('path-levels')
export class PathLevelController {
  constructor(private pathLevelService: PathLevelService) {}

  @UseGuards(AuthGuard)
  @Get()
  async getByLanguage(@Query('language') language: string) {
    return this.pathLevelService.findByLanguage(language || '');
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Post()
  async create(@Request() req: { user?: { sub?: string } }, @Body() dto: CreatePathLevelDto) {
    return this.pathLevelService.create(dto, req.user?.sub);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Delete(':id')
  async delete(@Param('id') id: string) {
    await this.pathLevelService.remove(id);
    return { message: 'Path level deleted' };
  }
}
