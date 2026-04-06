import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { BadgeRuleType } from '../badge.entity';

export class CreateSmartBadgeDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  key?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  imagePath?: string;

  @IsEnum(BadgeRuleType)
  ruleType: BadgeRuleType;

  @IsInt()
  @Min(1)
  ruleThreshold: number;
}
