import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { mkdirSync } from 'fs';
import * as multer from 'multer';
import * as path from 'path';
import { BadgeService } from './badge.service';
import { AdminGuard } from '../auth/admin.guard';
import { CreateSmartBadgeDto } from './dto/create-smart-badge.dto';
import { UpdateSmartBadgeDto } from './dto/update-smart-badge.dto';

@Controller('badges')
export class BadgeController {
  constructor(private readonly badgeService: BadgeService) { }

  @UseGuards(AdminGuard)
  @Get()
  async getAllBadges() {
    return this.badgeService.getAllBadgeDefinitions();
  }

  @UseGuards(AdminGuard)
  @Get('users-stats')
  async getUsersBadgeStats() {
    return this.badgeService.getUsersBadgeStats();
  }

  @UseGuards(AdminGuard)
  @Get('admin/image-options')
  async getBadgeImageOptions() {
    return this.badgeService.listBadgeImageOptions();
  }

  @UseGuards(AdminGuard)
  @Post('admin/definitions')
  async createSmartBadge(@Body() dto: CreateSmartBadgeDto) {
    return this.badgeService.createSmartBadgeDefinition(dto);
  }

  @UseGuards(AdminGuard)
  @Patch('admin/definitions/:key')
  async updateSmartBadge(@Param('key') key: string, @Body() dto: UpdateSmartBadgeDto) {
    return this.badgeService.updateSmartBadgeDefinition(key, dto);
  }

  @UseGuards(AdminGuard)
  @Delete('admin/definitions/:key')
  async deleteSmartBadge(@Param('key') key: string) {
    return this.badgeService.deleteSmartBadgeDefinition(key);
  }

  @UseGuards(AdminGuard)
  @Post('admin/upload-image')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: multer.diskStorage({
        destination: (_req, _file, cb) => {
          const uploadDir = path.join(process.cwd(), 'public', 'Badges');
          mkdirSync(uploadDir, { recursive: true });
          cb(null, uploadDir);
        },
        filename: (_req, file, cb) => {
          const baseName = path
            .basename(file.originalname, path.extname(file.originalname))
            .replace(/[^a-zA-Z0-9_-]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 80);
          const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
          const safeExt = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].includes(ext)
            ? ext
            : '.png';
          const finalName = `${Date.now()}_${baseName || 'badge'}${safeExt}`;
          cb(null, finalName);
        },
      }),
      fileFilter: (_req, file, cb) => {
        const ok = /^image\/(png|jpe?g|gif|webp|svg\+xml)$/i.test(file.mimetype || '');
        if (!ok) {
          cb(new BadRequestException('Only image files are allowed.'), false);
          return;
        }
        cb(null, true);
      },
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  async uploadBadgeImage(@UploadedFile() file?: multer.File) {
    if (!file?.filename) {
      throw new BadRequestException('Image upload failed.');
    }
    return {
      imagePath: `/public/Badges/${file.filename}`,
    };
  }

  @Get('me')
  async getMyBadges(@Req() req: Request & { user?: { sub?: string } }, @Res() res: Response) {
    const sub = req.user?.sub;
    if (!sub) return res.status(401).send({ message: 'Not authenticated' });
    const badges = await this.badgeService.getBadgesForUser(sub);
    return res.status(200).json(badges);
  }
}
