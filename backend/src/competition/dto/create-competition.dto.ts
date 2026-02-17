import { IsString, IsNotEmpty, IsEnum, IsNumber, IsArray, ValidateNested, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { Difficulty } from '../competition.entity';

class TestCaseDto {
    @IsString()
    @IsNotEmpty()
    input: string;

    @IsString()
    @IsNotEmpty()
    expectedOutput: string;
}

export class CreateCompetitionDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsEnum(Difficulty)
    difficulty: Difficulty;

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
    testCases: TestCaseDto[];

    @IsString()
    @IsNotEmpty()
    language: string;
}
