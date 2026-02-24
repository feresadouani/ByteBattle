import { IsEmail, IsString, MinLength, IsNotEmpty } from 'class-validator';

export class InitiatePasswordChangeDto {
    @IsNotEmpty()
    @IsEmail()
    email: string;
}

export class VerifyAndChangePasswordDto {
    @IsNotEmpty()
    @IsString()
    userId: string;

    @IsNotEmpty()
    @IsEmail()
    email: string;

    @IsNotEmpty()
    @IsString()
    verificationCode: string;

    @IsNotEmpty()
    @MinLength(6)
    newPassword: string;
}

export class VerifyCodeDto {
    @IsNotEmpty()
    @IsString()
    userId: string;

    @IsNotEmpty()
    @IsEmail()
    email: string;

    @IsNotEmpty()
    @IsString()
    verificationCode: string;
}

export class ChangePasswordAfterVerificationDto {
    @IsNotEmpty()
    @IsString()
    userId: string;

    @IsNotEmpty()
    @IsEmail()
    email: string;

    @IsNotEmpty()
    @MinLength(6)
    newPassword: string;
}
