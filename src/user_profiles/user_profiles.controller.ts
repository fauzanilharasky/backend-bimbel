import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserProfilesService } from './user_profiles.service';

@UseGuards(JwtAuthGuard)
@Controller('user-profiles')
export class UserProfilesController {
  constructor(private readonly profilesService: UserProfilesService) {}

  @Get()
  findAll() {
    return this.profilesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.profilesService.findOne(id);
  }

  @Post()
  create(@Body() input: CreateProfileDto) {
    return this.profilesService.create(input);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() input: UpdateProfileDto) {
    return this.profilesService.update(id, input);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.profilesService.remove(id);
  }
}
