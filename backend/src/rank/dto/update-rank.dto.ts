import { Transform } from 'class-transformer';
import { IsString, IsOptional, IsNumber, Min } from 'class-validator';

export class UpdateRankDto {
    @IsString()
    @IsOptional()
    @Transform(({ value }) =>
        value === undefined || value === null ? value : typeof value === 'string' ? value.trim() : value,
    )
    name_rank?: string;

    @IsOptional()
    @Transform(({ value }) => (value === '' || value === null || value === undefined ? undefined : value))
    @IsNumber()
    @Min(0)
    rank_order?: number;

    @IsOptional()
    @Transform(({ value }) => (value === '' || value === null || value === undefined ? undefined : value))
    @IsNumber()
    @Min(0)
    rank_points?: number;
}
