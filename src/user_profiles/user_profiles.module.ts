import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { User } from '../users/users.entity';
import { Profile } from './profiles.entity';
import { UserProfilesController } from './user_profiles.controller';
import { UserProfilesService } from './user_profiles.service';

@Module({
  imports: [TypeOrmModule.forFeature([Profile, User])],
  controllers: [UserProfilesController],
  providers: [UserProfilesService, JwtAuthGuard],
  exports: [UserProfilesService],
})
export class UserProfilesModule {}
