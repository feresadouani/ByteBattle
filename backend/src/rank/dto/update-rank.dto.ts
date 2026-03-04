import { IsString, IsOptional, IsNumber } from 'class-validator';

export class UpdateRankDto {
    @IsString()
    @IsOptional()
    name_rank?: string;

    @IsNumber()
    @IsOptional()
    rank_order?: number;

    @IsNumber()
    @IsOptional()
    rank_points?: number;
}
