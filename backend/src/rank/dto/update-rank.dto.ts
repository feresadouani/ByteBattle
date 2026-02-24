import { IsString, IsOptional } from 'class-validator';

export class UpdateRankDto {
    @IsString()
    @IsOptional()
    name_rank?: string;
}
