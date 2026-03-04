import { IsString, IsNotEmpty, IsNumber } from 'class-validator';

export class CreateRankDto {
    @IsString()
    @IsNotEmpty()
    name_rank: string;

    @IsNumber()
    @IsNotEmpty()
    rank_order: number;

    @IsNumber()
    @IsNotEmpty()
    rank_points: number;
}
