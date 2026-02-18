import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompetitionController } from './competition.controller';
import { CompetitionService } from './competition.service';
import { Competition } from './competition.entity';
import { JwtModule } from '@nestjs/jwt';

@Module({
    imports: [
        JwtModule.register({
            secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
            signOptions: { expiresIn: '1d' },
        }),
        TypeOrmModule.forFeature([Competition])],
    controllers: [CompetitionController],
    providers: [CompetitionService],
    exports: [CompetitionService],
})
export class CompetitionModule { }
