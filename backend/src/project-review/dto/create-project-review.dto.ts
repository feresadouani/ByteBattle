import { IsNotEmpty, IsString, IsUrl, MaxLength } from 'class-validator';

export class CreateProjectReviewDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  @IsUrl({ require_protocol: true })
  repoUrl: string;
}
