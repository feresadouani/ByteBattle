import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rank } from './rank.entity';
import { ObjectId } from 'mongodb';
import { CreateRankDto } from './dto/create-rank.dto';
import { UpdateRankDto } from './dto/update-rank.dto';
import { UserService } from '../user/user.service';

@Injectable()
export class RankService {
    constructor(
        @InjectRepository(Rank)
        private rankRepository: Repository<Rank>,
        private userService: UserService,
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
     * Next rank_order after the current maximum (1 if there are no ranks).
     */
    async getNextRankOrder(): Promise<number> {
        const all = await this.rankRepository.find();
        const max = all.reduce((m, r) => Math.max(m, Number(r.rank_order) || 0), 0);
        return max + 1;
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

        const rankOrder =
            createDto.rank_order !== undefined && createDto.rank_order !== null
                ? createDto.rank_order
                : await this.getNextRankOrder();

        const rank = new Rank();
        rank.name_rank = createDto.name_rank;
        rank.rank_order = rankOrder;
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

        const updatedRank = await this.rankRepository.save(rank);

        // Sync updated rank properties across all users who have this rank
        await this.userService.syncRankPropertiesAcrossUsers(id, {
            name_rank: updateDto.name_rank,
            rank_order: updateDto.rank_order,
            rank_points: updateDto.rank_points,
        });

        return updatedRank;
    }

    /**
     * Reassign rank_order for all ranks (1..n) without violating unique rank_order.
     * Two-phase: temporary negative orders, then final positive sequence.
     */
    async reorderRanks(orderedIds: string[]): Promise<Rank[]> {
        const all = await this.rankRepository.find();
        if (orderedIds.length !== all.length) {
            throw new BadRequestException(
                'orderedIds must list every rank exactly once (same count as in database)',
            );
        }

        const seen = new Set<string>();
        for (const id of orderedIds) {
            if (!ObjectId.isValid(id)) {
                throw new BadRequestException(`Invalid rank id: ${id}`);
            }
            if (seen.has(id)) {
                throw new BadRequestException('Duplicate rank id in orderedIds');
            }
            seen.add(id);
        }

        const byId = new Map(all.map((r) => [r._id.toString(), r]));
        for (const id of orderedIds) {
            if (!byId.has(id)) {
                throw new BadRequestException(`Unknown rank id: ${id}`);
            }
        }

        // Phase 1: Assign temporary negative ranks
        for (let i = 0; i < orderedIds.length; i++) {
            const rank = byId.get(orderedIds[i])!;
            rank.rank_order = -(i + 1);
            rank.updatedAt = new Date();
            await this.rankRepository.save(rank);
        }

        // Phase 2: Assign final positive ranks and sync
        for (let i = 0; i < orderedIds.length; i++) {
            const rankId = orderedIds[i];
            const rank = byId.get(rankId)!;
            rank.rank_order = i + 1;
            rank.updatedAt = new Date();
            await this.rankRepository.save(rank);

            // Sync the rank_order change to all users who have this rank
            await this.userService.syncRankPropertiesAcrossUsers(rankId, {
                rank_order: i + 1,
            });
        }

        return this.findAll();
    }

    /**
     * Delete a rank
     */
    async remove(id: string): Promise<void> {
        const rank = await this.findOne(id);
        await this.rankRepository.remove(rank);
    }
}
