import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SubmitSoloStageDto {
  @IsString()
  @IsNotEmpty()
  solution: string;

  @IsString()
  @IsOptional()
  stdin?: string;
}

