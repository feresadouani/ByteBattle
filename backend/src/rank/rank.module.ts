import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { Rank } from './rank.entity';
import { RankService } from './rank.service';
import { RankController } from './rank.controller';
import { RankReorderController } from './rank-reorder.controller';
import { UserModule } from '../user/user.module';

@Module({
    imports: [
        JwtModule.register({
            secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
            signOptions: { expiresIn: '1d' },
        }),
        TypeOrmModule.forFeature([Rank]),
        forwardRef(() => UserModule),
    ],
    controllers: [RankController, RankReorderController],
    providers: [RankService],
    exports: [RankService],
})
export class RankModule { }
