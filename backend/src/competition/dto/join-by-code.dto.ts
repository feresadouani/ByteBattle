import { IsString, Length, Matches } from 'class-validator';

export class JoinByCodeDto {
    @IsString()
    @Length(4, 4)
    @Matches(/^\d{4}$/, { message: 'Join code must be exactly 4 digits' })
    joinCode: string;
}
