import { Transform } from 'class-transformer';
import { IsString, IsNotEmpty, IsNumber, IsOptional, Min } from 'class-validator';

export class CreateRankDto {
    @IsString()
    @IsNotEmpty()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    name_rank: string;

    /** Optional on newer API (server assigns max+1). Always send from dashboard for older deployments. */
    @IsOptional()
    @Transform(({ value }) =>
        value === '' || value === null || value === undefined ? undefined : value,
    )
    @IsNumber()
    @Min(0)
    rank_order?: number;

    @IsNumber()
    @Min(0)
    rank_points: number;
}
