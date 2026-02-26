import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AddSupportMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  message: string;
}
