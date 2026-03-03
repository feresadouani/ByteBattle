import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class InitiateTwoFactorEnableDto {
    @IsEmail()
    @IsNotEmpty()
    email: string;
}

export class ConfirmTwoFactorEnableDto {
    @IsEmail()
    @IsNotEmpty()
    email: string;

    @IsString()
    @IsNotEmpty()
    code: string;
}

export class VerifyTwoFactorLoginDto {
    @IsString()
    @IsNotEmpty()
    userId: string;

    @IsString()
    @IsNotEmpty()
    code: string;
}

export class ConfirmTwoFactorDisableDto {
    @IsString()
    @IsNotEmpty()
    code: string;
}
