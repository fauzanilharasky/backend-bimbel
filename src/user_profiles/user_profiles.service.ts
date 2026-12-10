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
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { Profile } from './profiles.entity';

export interface MyProfileResponse {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  roleName: string;
  profile: {
    id: number | null;
    profilePhoto: string | null;
    gender: string | null;
    dateOfBirth: string | null;
    address: string | null;
    bio: string | null;
  };
}

export interface ProfileResponse {
  id: number;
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

  async findOne(id: number): Promise<ProfileResponse> {
    return this.toResponse(await this.findEntity(id));
  }

  async findMine(userId: number): Promise<MyProfileResponse> {
    const user = await this.users.findOne({
      where: { id: userId },
      relations: { role: true, profiles: true },
    });
    if (!user) throw new NotFoundException('Akun tidak ditemukan.');

    return this.toMyProfileResponse(user, user.profiles?.[0] ?? null);
  }

  async updateMine(
    userId: number,
    input: UpdateMyProfileDto,
  ): Promise<MyProfileResponse> {
    const user = await this.users.findOne({
      where: { id: userId },
      relations: { role: true, profiles: true },
    });
    if (!user) throw new NotFoundException('Akun tidak ditemukan.');

    if (input.fullName !== undefined) user.full_name = input.fullName;
    if (input.phone !== undefined) user.phone = input.phone || null;

    let profile = user.profiles?.[0];
    if (!profile) {
      profile = this.profiles.create({
        user,
        profile_photo: null,
        gender: null,
        date_of_birth: null,
        address: null,
        bio: null,
      });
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

    await this.users.save(user);
    profile = await this.profiles.save(profile);
    return this.toMyProfileResponse(user, profile);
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

  async update(id: number, input: UpdateProfileDto): Promise<ProfileResponse> {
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

  async remove(id: number): Promise<{ deleted: true }> {
    const profile = await this.findEntity(id);
    await this.profiles.remove(profile);
    return { deleted: true };
  }

  private async findEntity(id: number): Promise<Profile> {
    if (!Number.isSafeInteger(id) || id < 1) {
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

  private toMyProfileResponse(
    user: User,
    profile: Profile | null,
  ): MyProfileResponse {
    return {
      id: user.id,
      fullName: user.full_name ?? '',
      email: user.email ?? '',
      phone: user.phone ?? '',
      roleName: user.role.role_name,
      profile: {
        id: profile?.id ?? null,
        profilePhoto: profile?.profile_photo ?? null,
        gender: profile?.gender ?? null,
        dateOfBirth: profile?.date_of_birth ?? null,
        address: profile?.address ?? null,
        bio: profile?.bio ?? null,
      },
    };
  }
}
