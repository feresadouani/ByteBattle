import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PathLevel } from './path-level.entity';
import { PathLevelService } from './path-level.service';
import { PathLevelController } from './path-level.controller';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
      signOptions: { expiresIn: '1d' },
    }),
    TypeOrmModule.forFeature([PathLevel]),
  ],
  controllers: [PathLevelController],
  providers: [PathLevelService],
  exports: [PathLevelService],
})
export class PathLevelModule {}
