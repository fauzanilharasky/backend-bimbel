import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { QueryFailedError, Repository } from 'typeorm';
import { AdminUser } from './entities/admin-user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface AuthenticatedAdmin {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: 'admin';
}

interface JwtPayload {
  sub: number;
  email: string;
  role: 'admin';
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(AdminUser)
    private readonly users: Repository<AdminUser>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(input: RegisterDto): Promise<AuthenticatedAdmin> {
    const inviteCode = this.config.getOrThrow<string>('ADMIN_REGISTRATION_KEY');
    if (input.inviteCode !== inviteCode) {
      throw new UnauthorizedException('Kode undangan tidak valid.');
    }

    if (Buffer.byteLength(input.password, 'utf8') > 72) {
      throw new BadRequestException('Kata sandi tidak boleh lebih dari 72 byte.');
    }

    const email = input.email.trim().toLowerCase();
    const existingUser = await this.users.findOne({ where: { email } });
    if (existingUser) {
      throw new ConflictException('Email sudah terdaftar.');
    }

    const user = this.users.create({
      fullName: input.fullName.trim(),
      email,
      phone: input.phone.trim(),
      passwordHash: await bcrypt.hash(input.password, 12),
      role: 'admin',
    });

    try {
      return this.toAuthenticatedAdmin(await this.users.save(user));
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError.code === '23505'
      ) {
        throw new ConflictException('Email sudah terdaftar.');
      }

      throw error;
    }
  }

  async login(input: LoginDto): Promise<{
    user: AuthenticatedAdmin;
    accessToken: string;
  }> {
    const email = input.email.trim().toLowerCase();
    const user = await this.users.findOne({
      where: { email },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        passwordHash: true,
        role: true,
      },
    });

    if (
      !user ||
      Buffer.byteLength(input.password, 'utf8') > 72 ||
      !(await bcrypt.compare(input.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Email atau kata sandi tidak valid.');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      user: this.toAuthenticatedAdmin(user),
      accessToken: await this.jwtService.signAsync(payload),
    };
  }

  toAuthenticatedAdmin(user: AdminUser): AuthenticatedAdmin {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
    };
  }
}
