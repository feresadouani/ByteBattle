import { Body, Controller, Post, Put, UseGuards } from '@nestjs/common';
import { RankService } from './rank.service';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../auth/admin.guard';
import { ReorderRanksDto } from './dto/reorder-ranks.dto';

/** Dedicated controller so paths are never matched by `@Put(':id')` on `RankController`. */
@Controller('ranks/reorder')
export class RankReorderController {
    constructor(private readonly rankService: RankService) { }

    @UseGuards(AuthGuard, AdminGuard)
    @Post()
    reorderPost(@Body() dto: ReorderRanksDto) {
        return this.rankService.reorderRanks(dto.orderedIds);
    }

    @UseGuards(AuthGuard, AdminGuard)
    @Put()
    reorderPut(@Body() dto: ReorderRanksDto) {
        return this.rankService.reorderRanks(dto.orderedIds);
    }
}
