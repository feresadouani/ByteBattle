import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSupportTicketDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  subject: string;

  @IsEmail()
  @IsOptional()
  contactEmail?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  message: string;
}
