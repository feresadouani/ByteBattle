import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { RankService } from './rank.service';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { CreateRankDto } from './dto/create-rank.dto';
import { UpdateRankDto } from './dto/update-rank.dto';

@Controller('ranks')
export class RankController {
    constructor(private rankService: RankService) { }

    /**
     * Get all ranks
     */
    @UseGuards(AuthGuard)
    @Get()
    async getAllRanks() {
        return this.rankService.findAll();
    }

    /**
     * Get a specific rank by ID
     */
    @UseGuards(AuthGuard)
    @Get(':id')
    async getRank(@Param('id') id: string) {
        return this.rankService.findOne(id);
    }

    /**
     * Create a new rank - Admin only
     */
    @UseGuards(AuthGuard, AdminGuard)
    @Post()
    async createRank(@Body() createDto: CreateRankDto) {
        return this.rankService.create(createDto);
    }

    /**
     * Update a rank - Admin only
     */
    @UseGuards(AuthGuard, AdminGuard)
    @Put(':id')
    async updateRank(@Param('id') id: string, @Body() updateDto: UpdateRankDto) {
        return this.rankService.update(id, updateDto);
    }

    /**
     * Delete a rank - Admin only
     */
    @UseGuards(AuthGuard, AdminGuard)
    @Delete(':id')
    async deleteRank(@Param('id') id: string) {
        await this.rankService.remove(id);
        return { message: 'Rank deleted successfully' };
    }
}
