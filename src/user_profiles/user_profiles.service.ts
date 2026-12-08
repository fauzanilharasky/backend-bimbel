import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/users.entity';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Profile } from './profiles.entity';

export interface ProfileResponse {
  id: string;
  userId: number;
  profilePhoto: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  address: string | null;
  bio: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class UserProfilesService {
  constructor(
    @InjectRepository(Profile)
    private readonly profiles: Repository<Profile>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async findAll(): Promise<ProfileResponse[]> {
    const profiles = await this.profiles.find({
      relations: { user: true },
      order: { id: 'ASC' },
    });
    return profiles.map((profile) => this.toResponse(profile));
  }

  async findOne(id: string): Promise<ProfileResponse> {
    return this.toResponse(await this.findEntity(id));
  }

  async create(input: CreateProfileDto): Promise<ProfileResponse> {
    const user = await this.users.findOne({ where: { id: input.userId } });
    if (!user) {
      throw new NotFoundException(`User ${input.userId} tidak ditemukan.`);
    }

    const profile = this.profiles.create({
      user,
      profile_photo: input.profilePhoto ?? null,
      gender: input.gender ?? null,
      date_of_birth: input.dateOfBirth ?? null,
      address: input.address ?? null,
      bio: input.bio ?? null,
    });

    return this.toResponse(await this.profiles.save(profile));
  }

  async update(id: string, input: UpdateProfileDto): Promise<ProfileResponse> {
    const profile = await this.findEntity(id);

    if (input.userId !== undefined) {
      const user = await this.users.findOne({ where: { id: input.userId } });
      if (!user) {
        throw new NotFoundException(`User ${input.userId} tidak ditemukan.`);
      }
      profile.user = user;
    }
    if (input.profilePhoto !== undefined) {
      profile.profile_photo = input.profilePhoto;
    }
    if (input.gender !== undefined) profile.gender = input.gender;
    if (input.dateOfBirth !== undefined) {
      profile.date_of_birth = input.dateOfBirth;
    }
    if (input.address !== undefined) profile.address = input.address;
    if (input.bio !== undefined) profile.bio = input.bio;

    return this.toResponse(await this.profiles.save(profile));
  }

  async remove(id: string): Promise<{ deleted: true }> {
    const profile = await this.findEntity(id);
    await this.profiles.remove(profile);
    return { deleted: true };
  }

  private async findEntity(id: string): Promise<Profile> {
    if (!/^[1-9]\d*$/.test(id)) {
      throw new BadRequestException('ID profil tidak valid.');
    }

    const profile = await this.profiles.findOne({
      where: { id },
      relations: { user: true },
    });
    if (!profile) throw new NotFoundException(`Profil ${id} tidak ditemukan.`);
    return profile;
  }

  private toResponse(profile: Profile): ProfileResponse {
    return {
      id: profile.id,
      userId: profile.user.id,
      profilePhoto: profile.profile_photo,
      gender: profile.gender,
      dateOfBirth: profile.date_of_birth,
      address: profile.address,
      bio: profile.bio,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    };
  }
}
