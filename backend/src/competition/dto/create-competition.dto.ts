import { IsString, IsNotEmpty, IsEnum, IsNumber, IsArray, ValidateNested, Min, Max, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { Difficulty, CompetitionMode, GradingType } from '../competition.entity';

class TestCaseDto {
    @IsString()
    @IsNotEmpty()
    input: string;

    @IsString()
    @IsNotEmpty()
    expectedOutput: string;
}

class GradingCriteriaDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsNumber()
    @Min(0)
    @Max(100)
    weight: number;
}

export class CreateCompetitionDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsEnum(Difficulty)
    difficulty: Difficulty;

    @IsEnum(CompetitionMode)
    @IsOptional()
    mode?: CompetitionMode;

    @IsEnum(GradingType)
    @IsOptional()
    gradingType?: GradingType;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => GradingCriteriaDto)
    @IsOptional()
    gradingCriteria?: GradingCriteriaDto[];

    @Type(() => Number)
    @IsNumber()
    @Min(5)
    @Max(180)
    timeLimit: number; // in minutes

    @IsString()
    @IsNotEmpty()
    problemStatement: string;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => TestCaseDto)
    @IsOptional()
    testCases?: TestCaseDto[];

    @IsString()
    @IsNotEmpty()
    language: string;

    @IsString()
    @IsNotEmpty()
    aim: string; // What the competition is about, e.g., "Learn tables", "Learn loops"

    @IsString()
    @IsOptional()
    starterCode?: string; // Initial code template, e.g., "main{ ... }"

    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(50)
    @IsOptional()
    maxParticipants?: number; // 0 = no limit, default 2
}
