import { IsArray, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { SoloStageDifficulty } from '../solo-stage.entity';

export class CreateSoloStageDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsEnum(SoloStageDifficulty)
  difficulty: SoloStageDifficulty;

  @IsString()
  @IsNotEmpty()
  language: string;

  @IsNumber()
  @Min(1)
  timeLimit: number;

  @IsInt()
  @Min(0)
  orderIndex: number;

  @IsString()
  @IsNotEmpty()
  problemStatement: string;

  @IsArray()
  @IsOptional()
  testCases?: Array<{ input: string; expectedOutput: string }>;

  @IsString()
  @IsOptional()
  starterCode?: string;
}

