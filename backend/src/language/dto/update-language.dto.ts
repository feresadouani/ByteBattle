import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class UpdateLanguageDto {
    @IsString()
    @IsOptional()
    name?: string;

    @IsString()
    @IsOptional()
    displayName?: string;

    @IsString()
    @IsOptional()
    version?: string;

    @IsBoolean()
    @IsOptional()
    isActive?: boolean;
}
