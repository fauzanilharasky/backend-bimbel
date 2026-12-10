import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { QueryFailedError, Repository } from 'typeorm';
import { Profile } from '../user_profiles/profiles.entity';
import { Role } from '../roles/roles.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './users.entity';

export interface UserResponse {
  id: number;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  accountStatus: string | null;
  role: { id: number; roleName: string };
  profiles: Array<{
    id: number;
    profilePhoto: string | null;
    gender: string | null;
    dateOfBirth: string | null;
  }>;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
  ) {}

  async findAll(): Promise<UserResponse[]> {
    const users = await this.users.find({
      relations: { role: true, profiles: true },
      order: { id: 'ASC' },
    });
    return users.map((user) => this.toResponse(user));
  }

  async findPending(): Promise<UserResponse[]> {
    const users = await this.users.find({
      where: { account_status: 'pending' },
      relations: { role: true, profiles: true },
      order: { id: 'ASC' },
    });
    return users
      .filter((user) =>
        ['admin', 'guru'].includes(user.role.role_name.toLowerCase()),
      )
      .map((user) => this.toResponse(user));
  }

  async approvePending(id: number): Promise<UserResponse> {
    const user = await this.findEntity(id);
    if (user.account_status !== 'pending') {
      throw new ConflictException('Akun ini tidak sedang menunggu persetujuan.');
    }

    if (!['admin', 'guru'].includes(user.role.role_name.toLowerCase())) {
      throw new ConflictException('Role akun ini tidak dapat disetujui.');
    }

    const result = await this.users.update(
      { id, account_status: 'pending' },
      { account_status: 'active' },
    );
    if (!result.affected) {
      throw new ConflictException('Status akun telah berubah. Muat ulang daftar.');
    }

    return this.toResponse(await this.findEntity(id));
  }

  async findOne(id: number): Promise<UserResponse> {
    return this.toResponse(await this.findEntity(id));
  }

  async create(input: CreateUserDto): Promise<UserResponse> {
    this.validatePasswordLength(input.password);
    const role = await this.roles.findOne({ where: { id: input.roleId } });
    if (!role) throw new NotFoundException('Role yang dipilih tidak ditemukan.');

    const user = this.users.create({
      full_name: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone?.trim() || null,
      password: await bcrypt.hash(input.password, 12),
      account_status: input.accountStatus?.trim() || 'active',
      role,
    });

    try {
      const saved = await this.users.save(user);
      return this.toResponse(await this.findEntity(saved.id));
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('Email sudah digunakan.');
      }

      throw error;
    }
  }

  async update(id: number, input: UpdateUserDto): Promise<UserResponse> {
    const user = await this.findEntity(id);

    if (input.fullName !== undefined) user.full_name = input.fullName.trim();
    if (input.email !== undefined) user.email = input.email.trim().toLowerCase();
    if (input.phone !== undefined) user.phone = input.phone?.trim() || null;
    if (input.accountStatus !== undefined) {
      user.account_status = input.accountStatus?.trim() || null;
    }
    if (input.password !== undefined) {
      this.validatePasswordLength(input.password);
      user.password = await bcrypt.hash(input.password, 12);
    }
    if (input.roleId !== undefined) {
      const role = await this.roles.findOne({ where: { id: input.roleId } });
      if (!role) {
        throw new NotFoundException('Role yang dipilih tidak ditemukan.');
      }
      user.role = role;
    }

    try {
      await this.users.save(user);
      return this.toResponse(await this.findEntity(id));
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('Email sudah digunakan.');
      }

      throw error;
    }
  }

  async remove(id: number): Promise<{ deleted: true }> {
    const user = await this.findEntity(id);
    await this.users.remove(user);
    return { deleted: true };
  }

  private async findEntity(id: number): Promise<User> {
    const user = await this.users.findOne({
      where: { id },
      relations: { role: true, profiles: true },
    });
    if (!user) throw new NotFoundException(`User ${id} tidak ditemukan.`);
    return user;
  }

  private validatePasswordLength(password: string): void {
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Kata sandi tidak boleh lebih dari 72 byte.');
    }
  }

  private toResponse(user: User): UserResponse {
    return {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      accountStatus: user.account_status,
      role: { id: user.role.id, roleName: user.role.role_name },
      profiles: (user.profiles ?? []).map((profile: Profile) => ({
        id: profile.id,
        profilePhoto: profile.profile_photo,
        gender: profile.gender,
        dateOfBirth: profile.date_of_birth,
      })),
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError && error.driverError.code === '23505'
    );
  }
}
