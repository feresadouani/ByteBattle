import { IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { BadgeRuleType } from '../badge.entity';

export class UpdateSmartBadgeDto {
	@IsOptional()
	@IsString()
	@MaxLength(120)
	key?: string;

	@IsOptional()
	@IsString()
	@MaxLength(120)
	name?: string;

	@IsOptional()
	@IsString()
	@MaxLength(600)
	description?: string;

	@IsOptional()
	@IsString()
	@MaxLength(400)
	imagePath?: string;

	@IsOptional()
	@IsEnum(BadgeRuleType)
	ruleType?: BadgeRuleType;

	@IsOptional()
	@IsInt()
	@Min(1)
	ruleThreshold?: number;
}
