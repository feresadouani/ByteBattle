import { IsString, IsNotEmpty, IsEnum, IsNumber, Min, Max, IsOptional, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { ChallengeDifficulty } from '../challenge.entity';

export class CreateChallengeDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsEnum(ChallengeDifficulty)
    difficulty: ChallengeDifficulty;

    @Type(() => Number)
    @IsNumber()
    @Min(5)
    @Max(180)
    timeLimit: number;

    @IsString()
    @IsNotEmpty()
    problemStatement: string;

    @IsArray()
    @IsOptional()
    testCases?: Array<{ input: string; expectedOutput: string }>;

    @IsString()
    @IsNotEmpty()
    language: string;

    @IsString()
    @IsNotEmpty()
    aim: string;

    @IsString()
    @IsOptional()
    starterCode?: string;
}
