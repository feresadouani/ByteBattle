import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './User.entity';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { Language } from '../language/language.entity';
import { Rank } from '../rank/rank.entity';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User, Language, Rank])],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}