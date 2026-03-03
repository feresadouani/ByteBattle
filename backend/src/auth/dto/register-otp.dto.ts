import { IsEmail, IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';

export class SendRegistrationOtpDto {
    @IsEmail()
    @IsNotEmpty()
    email: string;

    @IsString()
    @IsNotEmpty({ message: 'Le prénom est requis' })
    firstname: string;

    @IsString()
    @IsNotEmpty({ message: 'Le nom est requis' })
    lastname: string;

    @IsString()
    @IsNotEmpty()
    @MinLength(6, { message: 'Le mot de passe doit contenir au moins 6 caractères' })
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{6,}$/, {
        message: 'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character',
    })
    password: string;
}

export class VerifyRegistrationOtpDto {
    @IsEmail()
    @IsNotEmpty()
    email: string;

    @IsString()
    @IsNotEmpty()
    firstname: string;

    @IsString()
    @IsNotEmpty()
    lastname: string;

    @IsString()
    @IsNotEmpty()
    @MinLength(6)
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{6,}$/, {
        message: 'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character',
    })
    password: string;

    @IsString()
    @IsNotEmpty()
    otp: string;
}
