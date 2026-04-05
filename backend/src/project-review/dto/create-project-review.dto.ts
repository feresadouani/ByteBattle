import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  Max,
  ValidateIf,
} from 'class-validator';

export enum HackathonSubmissionType {
  INDIVIDUAL = 'INDIVIDUAL',
  GROUP = 'GROUP',
}

export class CreateProjectReviewDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  @IsUrl({ require_protocol: true })
  repoUrl: string;

  @IsOptional()
  @IsString()
  hackathonId?: string;

  @ValidateIf((o) => !!o.hackathonId)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  participantCount?: number;

  @ValidateIf((o) => !!o.hackathonId)
  @IsEnum(HackathonSubmissionType)
  submissionType?: HackathonSubmissionType;

  @ValidateIf(
    (o) =>
      !!o.hackathonId && o.submissionType === HackathonSubmissionType.GROUP,
  )
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(50)
  groupMemberCount?: number;
}
