import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ObjectId } from 'mongodb';
import { PathLevel } from './path-level.entity';
import { CreatePathLevelDto } from './dto/create-path-level.dto';

@Injectable()
export class PathLevelService {
  constructor(
    @InjectRepository(PathLevel)
    private pathLevelRepository: Repository<PathLevel>,
  ) {}

  async findByLanguage(language: string): Promise<PathLevel[]> {
    const normalized = language?.toLowerCase().trim() || '';
    const levels = await this.pathLevelRepository.find({
      where: { language: normalized },
      order: { order: 'ASC' },
    });
    return levels.map((l) => this.normalizeLevel(l));
  }

  private normalizeLevel(level: PathLevel): PathLevel {
    if (level.expectedAnswers?.length) return level;
    if (level.expectedAnswer != null && level.expectedAnswer !== '') {
      return { ...level, expectedAnswers: [level.expectedAnswer.trim()] };
    }
    return { ...level, expectedAnswers: [] };
  }

  async findOne(id: string): Promise<PathLevel> {
    if (!ObjectId.isValid(id)) {
      throw new NotFoundException('Invalid path level ID');
    }
    const pathLevel = await this.pathLevelRepository.findOne({
      where: { _id: new ObjectId(id) } as any,
    });
    if (!pathLevel) {
      throw new NotFoundException('Path level not found');
    }
    return this.normalizeLevel(pathLevel);
  }

  async create(dto: CreatePathLevelDto, userId?: string): Promise<PathLevel> {
    const level = new PathLevel();
    level.language = dto.language.toLowerCase().trim();
    level.order = dto.order;
    level.code = dto.code;
    const answers = (dto.expectedAnswers?.length
      ? dto.expectedAnswers
      : dto.expectedAnswer != null && String(dto.expectedAnswer).trim()
        ? [String(dto.expectedAnswer).trim()]
        : []
    ).map((a) => (a || '').trim()).filter(Boolean);
    if (answers.length === 0) {
      throw new BadRequestException('At least one expected answer is required (expectedAnswer or expectedAnswers)');
    }
    level.expectedAnswers = answers;
    level.expectedAnswer = answers[0] ?? '';
    level.createdAt = new Date();
    level.createdBy = userId;
    return this.pathLevelRepository.save(level);
  }

  async remove(id: string): Promise<void> {
    const level = await this.findOne(id);
    await this.pathLevelRepository.remove(level);
  }
}
