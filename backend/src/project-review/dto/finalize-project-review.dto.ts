import { IsInt, IsNotEmpty, IsObject, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class FinalScoresDto {
  @IsInt()
  @Min(0)
  @Max(5)
  innovation: number;

  @IsInt()
  @Min(0)
  @Max(5)
  code_quality: number;

  @IsInt()
  @Min(0)
  @Max(5)
  documentation: number;

  @IsInt()
  @Min(0)
  @Max(5)
  functionality: number;

  @IsInt()
  @Min(0)
  @Max(5)
  design: number;
}

class FinalFeedbackDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  innovation: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  code_quality: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  documentation: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  functionality: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  design: string;
}

export class FinalizeProjectReviewDto {
  @IsObject()
  @ValidateNested()
  @Type(() => FinalScoresDto)
  scores: FinalScoresDto;

  @IsObject()
  @ValidateNested()
  @Type(() => FinalFeedbackDto)
  feedback: FinalFeedbackDto;

  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  summary: string;
}
