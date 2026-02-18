import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { LanguageController } from './language.controller';
import { LanguageService } from './language.service';
import { Language } from './language.entity';

@Module({
    imports: [
        JwtModule.register({
            secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
            signOptions: { expiresIn: '1d' },
        }),
        TypeOrmModule.forFeature([Language]),
    ],
    controllers: [LanguageController],
    providers: [LanguageService],
    exports: [LanguageService],
})
export class LanguageModule { }
