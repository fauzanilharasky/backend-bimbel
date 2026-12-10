import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Role } from '../roles/roles.entity';
import { User } from './users.entity';
import { AdminRoleGuard } from './admin-role.guard';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role])],
  controllers: [UsersController],
  providers: [UsersService, JwtAuthGuard, AdminRoleGuard],
  exports: [UsersService],
})
export class UsersModule {}
