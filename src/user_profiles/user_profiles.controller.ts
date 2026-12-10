import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserProfilesService } from './user_profiles.service';

interface AuthenticatedRequest extends Request {
  user: { id: number };
}

@UseGuards(JwtAuthGuard)
@Controller('user-profiles')
export class UserProfilesController {
  constructor(private readonly profilesService: UserProfilesService) {}

  @Get('me')
  findMine(@Req() request: AuthenticatedRequest) {
    return this.profilesService.findMine(request.user.id);
  }

  @Patch('me')
  updateMine(
    @Req() request: AuthenticatedRequest,
    @Body() input: UpdateMyProfileDto,
  ) {
    return this.profilesService.updateMine(request.user.id, input);
  }

  @Get()
  findAll() {
    return this.profilesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.profilesService.findOne(id);
  }

  @Post()
  create(@Body() input: CreateProfileDto) {
    return this.profilesService.create(input);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() input: UpdateProfileDto,
  ) {
    return this.profilesService.update(id, input);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.profilesService.remove(id);
  }
}
