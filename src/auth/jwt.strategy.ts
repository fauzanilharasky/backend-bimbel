import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy, type JwtFromRequestFunction } from 'passport-jwt';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { AUTH_COOKIE_NAME } from './auth.constants';
import { getJwtSecret } from './jwt-secret';
import { User } from '../users/users.entity';

interface JwtPayload {
  sub: number;
  email: string;
  role: 'admin';
}

interface AuthenticatedAdmin {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: 'admin';
  roleName: string;
}

const cookieExtractor: JwtFromRequestFunction = (request: Request): string | null => {
  const cookieHeader = request.headers.cookie;
  const tokenCookie = cookieHeader
    ?.split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${AUTH_COOKIE_NAME}=`));

  return tokenCookie
    ? tokenCookie.slice(`${AUTH_COOKIE_NAME}=`.length)
    : null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        cookieExtractor,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(config),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedAdmin> {
    if (
      payload.role !== 'admin' ||
      !Number.isSafeInteger(payload.sub) ||
      typeof payload.email !== 'string' ||
      payload.email.length === 0
    ) {
      throw new UnauthorizedException('Sesi admin tidak valid.');
    }

    const user = await this.users.findOne({
      where: { id: payload.sub },
      relations: { role: true },
    });
    if (
      !user ||
      user.account_status !== 'active' ||
      user.role?.role_name.trim().toLowerCase() !== 'admin' ||
      user.email?.trim().toLowerCase() !== payload.email.trim().toLowerCase()
    ) {
      throw new UnauthorizedException('Akun admin tidak aktif atau tidak valid.');
    }

    return {
      id: user.id,
      fullName: user.full_name ?? '',
      email: user.email ?? '',
      phone: user.phone ?? '',
      role: 'admin',
      roleName: user.role.role_name,
    };
  }
}
