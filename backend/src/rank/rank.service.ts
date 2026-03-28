import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rank } from './rank.entity';
import { ObjectId } from 'mongodb';
import { CreateRankDto } from './dto/create-rank.dto';
import { UpdateRankDto } from './dto/update-rank.dto';

@Injectable()
export class RankService {
    constructor(
        @InjectRepository(Rank)
        private rankRepository: Repository<Rank>,
    ) { }

    /**
     * Get all ranks
     */
    async findAll(): Promise<Rank[]> {
        return this.rankRepository.find({
            order: { createdAt: 'DESC' },
        });
    }

    /**
     * Get a specific rank by ID
     */
    async findOne(id: string): Promise<Rank> {
        if (!ObjectId.isValid(id)) {
            throw new NotFoundException('Invalid rank ID');
        }
        const rank = await this.rankRepository.findOne({
            where: { _id: new ObjectId(id) } as any,
        });
        if (!rank) {
            throw new NotFoundException('Rank not found');
        }
        return rank;
    }

    /**
     * Get a rank by name
     */
    async findByName(name_rank: string): Promise<Rank | null> {
        return this.rankRepository.findOne({
            where: { name_rank },
        });
    }

    /**
     * Create a new rank
     */
    async create(createDto: CreateRankDto): Promise<Rank> {
        // Check if rank with same name already exists
        const existing = await this.findByName(createDto.name_rank);
        if (existing) {
            throw new ConflictException(`Rank "${createDto.name_rank}" already exists`);
        }

        const rank = new Rank();
        rank.name_rank = createDto.name_rank;
        rank.rank_order = createDto.rank_order;
        rank.rank_points = createDto.rank_points;
        rank.createdAt = new Date();

        return this.rankRepository.save(rank);
    }

    /**
     * Update a rank
     */
    async update(id: string, updateDto: UpdateRankDto): Promise<Rank> {
        const rank = await this.findOne(id);

        if (updateDto.name_rank !== undefined) {
            // Check for duplicate name_rank except for the current rank
            const existing = await this.findByName(updateDto.name_rank);
            if (existing && existing._id.toString() !== id) {
                throw new ConflictException(`Rank "${updateDto.name_rank}" already exists`);
            }
            rank.name_rank = updateDto.name_rank;
        }

        if (updateDto.rank_order !== undefined) {
            rank.rank_order = updateDto.rank_order;
        }

        if (updateDto.rank_points !== undefined) {
            rank.rank_points = updateDto.rank_points;
        }

        rank.updatedAt = new Date();

        return this.rankRepository.save(rank);
    }

    /**
     * Delete a rank
     */
    async remove(id: string): Promise<void> {
        const rank = await this.findOne(id);
        await this.rankRepository.remove(rank);
    }
}
