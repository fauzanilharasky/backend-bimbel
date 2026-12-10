import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { QueryFailedError, Repository } from 'typeorm';
import { Role } from '../roles/roles.entity';
import { User } from '../users/users.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export interface AuthenticatedAdmin {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: 'admin';
  roleName: string;
}

export interface RegistrationRole {
  id: number;
  roleName: string;
  requiresBootstrapKey: boolean;
}

export interface RegisteredAccount {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  roleId: number;
  roleName: string;
  accountStatus: 'pending' | 'active';
}

interface JwtPayload {
  sub: number;
  email: string;
  role: 'admin';
}

let dummyPasswordHash: Promise<string> | undefined;
const registrationRoleNames = new Set(['admin', 'guru']);
const bootstrapAdminLockId = 1740000001;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async getRegistrationRoles(): Promise<RegistrationRole[]> {
    const roles = await this.roles.find({
      select: { id: true, role_name: true },
      order: { role_name: 'ASC' },
    });
    const registrationRoles = roles.filter((role) =>
      registrationRoleNames.has(role.role_name.trim().toLowerCase()),
    );
    const activeAdminCount = await this.countActiveAdmins(this.users);

    return registrationRoles.map((role) => ({
      id: role.id,
      roleName: role.role_name,
      requiresBootstrapKey:
        role.role_name.trim().toLowerCase() === 'admin' &&
        activeAdminCount === 0,
    }));
  }

  async register(input: RegisterDto): Promise<RegisteredAccount> {
    if (input.password !== input.confirmPassword) {
      throw new BadRequestException('Konfirmasi kata sandi tidak cocok.');
    }

    if (
      Buffer.byteLength(input.password, 'utf8') > 72 ||
      Buffer.byteLength(input.confirmPassword, 'utf8') > 72
    ) {
      throw new BadRequestException(
        'Kata sandi tidak boleh lebih dari 72 byte.',
      );
    }

    try {
      return await this.users.manager.transaction(async (manager) => {
        const users = manager.getRepository(User);
        const roles = manager.getRepository(Role);
        const email = input.email.trim().toLowerCase();
        const existingUser = await users.findOne({ where: { email } });
        if (existingUser) {
          throw new ConflictException('Email sudah terdaftar.');
        }

        const role = await roles.findOne({ where: { id: input.roleId } });
        if (
          !role ||
          !registrationRoleNames.has(role.role_name.trim().toLowerCase())
        ) {
          throw new BadRequestException('Role yang dipilih tidak ditemukan.');
        }

        let accountStatus: RegisteredAccount['accountStatus'] = 'pending';
        if (role.role_name.trim().toLowerCase() === 'admin') {
          await manager.query('SELECT pg_advisory_xact_lock($1)', [
            bootstrapAdminLockId,
          ]);
          const activeAdminCount = await this.countActiveAdmins(users);
          if (activeAdminCount === 0) {
            this.validateBootstrapKey(input.bootstrapKey);
            accountStatus = 'active';
          }
        }

        const user = users.create({
          full_name: input.fullName.trim(),
          email,
          phone: input.phone.trim(),
          password: await bcrypt.hash(input.password, 12),
          account_status: accountStatus,
          role,
        });
        const savedUser = await users.save(user);
        return {
          id: savedUser.id,
          fullName: savedUser.full_name ?? '',
          email: savedUser.email ?? '',
          phone: savedUser.phone ?? '',
          roleId: role.id,
          roleName: role.role_name,
          accountStatus,
        };
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('Email sudah terdaftar.');
      }

      throw error;
    }
  }

  private validateBootstrapKey(providedKey: string | undefined): void {
    const configuredKey = this.config.get<string>('ADMIN_BOOTSTRAP_KEY');
    if (!configuredKey || Buffer.byteLength(configuredKey, 'utf8') < 32) {
      throw new ServiceUnavailableException(
        'Kunci bootstrap admin belum dikonfigurasi dengan aman di backend.',
      );
    }

    const provided = Buffer.from(providedKey ?? '', 'utf8');
    const configured = Buffer.from(configuredKey, 'utf8');
    if (
      provided.length !== configured.length ||
      !timingSafeEqual(provided, configured)
    ) {
      throw new UnauthorizedException('Kunci bootstrap admin tidak valid.');
    }
  }

  private countActiveAdmins(users: Repository<User>): Promise<number> {
    return users
      .createQueryBuilder('user')
      .innerJoin('user.role', 'role')
      .where('user.account_status = :status', { status: 'active' })
      .andWhere('LOWER(TRIM(role.role_name)) = :roleName', {
        roleName: 'admin',
      })
      .getCount();
  }

  async login(input: LoginDto): Promise<{
    user: AuthenticatedAdmin;
    accessToken: string;
  }> {
    const email = input.email.trim().toLowerCase();
    const user = await this.users
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();

    const passwordHash = user?.password ?? await this.getDummyPasswordHash();
    const passwordMatches =
      Buffer.byteLength(input.password, 'utf8') <= 72 &&
      (await bcrypt.compare(input.password, passwordHash));

    if (
      !user ||
      user.role?.role_name.trim().toLowerCase() !== 'admin' ||
      user.account_status !== 'active' ||
      !passwordMatches
    ) {
      throw new UnauthorizedException('Email atau kata sandi tidak valid.');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email ?? '',
      role: 'admin',
    };

    return {
      user: this.toAuthenticatedAdmin(user),
      accessToken: await this.jwtService.signAsync(payload),
    };
  }

  private toAuthenticatedAdmin(user: User): AuthenticatedAdmin {
    return {
      id: user.id,
      fullName: user.full_name ?? '',
      email: user.email ?? '',
      phone: user.phone ?? '',
      role: 'admin',
      roleName: user.role?.role_name ?? 'admin',
    };
  }

  private getDummyPasswordHash(): Promise<string> {
    dummyPasswordHash ??= bcrypt.hash(randomBytes(32).toString('base64url'), 12);
    return dummyPasswordHash;
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError && error.driverError.code === '23505'
    );
  }
}
