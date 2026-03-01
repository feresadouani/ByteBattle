import { IsString, IsNotEmpty, IsNumber, Min, IsOptional, IsArray } from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePathLevelDto {
  @IsString()
  @IsNotEmpty()
  language: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  order: number;

  @IsString()
  @IsNotEmpty()
  code: string;

  /** Multiple expected answers (one per blank ___), in order. */
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  expectedAnswers?: string[];

  /** Legacy: single expected answer (used if expectedAnswers not provided). */
  @IsString()
  @IsOptional()
  expectedAnswer?: string;

  @IsString()
  @IsOptional()
  createdBy?: string;
}
