import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { AdminUser } from './entities/admin-user.entity';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let users: jest.Mocked<Partial<Repository<AdminUser>>>;
  let jwtService: jest.Mocked<Pick<JwtService, 'signAsync'>>;
  let config: jest.Mocked<Pick<ConfigService, 'getOrThrow'>>;

  beforeEach(() => {
    users = {
      findOne: jest.fn(),
      create: jest.fn((value) => value as AdminUser),
      save: jest.fn(),
    };
    jwtService = { signAsync: jest.fn() };
    config = { getOrThrow: jest.fn().mockReturnValue('valid-invite-code') };
    service = new AuthService(
      users as Repository<AdminUser>,
      jwtService as JwtService,
      config as ConfigService,
    );
    jest.clearAllMocks();
  });

  it('rejects registration with an invalid invite code', async () => {
    const input = {
      fullName: 'Miss Yuni',
      email: 'admin@example.com',
      phone: '081234567890',
      password: 'secure-password',
      inviteCode: 'wrong-code',
    } satisfies RegisterDto;

    await expect(service.register(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(users.findOne).not.toHaveBeenCalled();
  });

  it('rejects registration when the email already exists', async () => {
    const input = {
      fullName: 'Miss Yuni',
      email: 'admin@example.com',
      phone: '081234567890',
      password: 'secure-password',
      inviteCode: 'valid-invite-code',
    } satisfies RegisterDto;
    users.findOne?.mockResolvedValue({ id: 1 } as AdminUser);

    await expect(service.register(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(bcrypt.hash).not.toHaveBeenCalled();
  });

  it('hashes the password and returns no password data on registration', async () => {
    const input = {
      fullName: 'Miss Yuni',
      email: ' ADMIN@example.com ',
      phone: '081234567890',
      password: 'secure-password',
      inviteCode: 'valid-invite-code',
    } satisfies RegisterDto;
    users.findOne?.mockResolvedValue(null);
    jest.mocked(bcrypt.hash).mockResolvedValue('stored-hash');
    users.save?.mockImplementation(async (user) => ({
      ...user,
      id: 1,
    }) as AdminUser);

    await expect(service.register(input)).resolves.toEqual({
      id: 1,
      fullName: 'Miss Yuni',
      email: 'admin@example.com',
      phone: '081234567890',
      role: 'admin',
    });
    expect(bcrypt.hash).toHaveBeenCalledWith('secure-password', 12);
  });

  it('rejects invalid login credentials without issuing a token', async () => {
    users.findOne?.mockResolvedValue(null);

    await expect(
      service.login({ email: 'admin@example.com', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });
});
