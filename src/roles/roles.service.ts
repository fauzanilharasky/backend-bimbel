import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from '../users/users.entity';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { Role } from './roles.entity';

export interface RoleResponse {
  id: number;
  roleName: string;
  description: string | null;
  createdAt: Date;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async findAll(): Promise<RoleResponse[]> {
    const roles = await this.roles.find({ order: { id: 'ASC' } });
    return roles.map((role) => this.toResponse(role));
  }

  async findOne(id: number): Promise<RoleResponse> {
    return this.toResponse(await this.findEntity(id));
  }

  async create(input: CreateRoleDto): Promise<RoleResponse> {
    const role = this.roles.create({
      role_name: input.roleName.trim(),
      description: input.description?.trim() || null,
    });

    try {
      return this.toResponse(await this.roles.save(role));
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('Nama role sudah digunakan.');
      }

      throw error;
    }
  }

  async update(id: number, input: UpdateRoleDto): Promise<RoleResponse> {
    const role = await this.findEntity(id);
    if (input.roleName !== undefined) role.role_name = input.roleName.trim();
    if (input.description !== undefined) {
      role.description = input.description?.trim() || null;
    }

    try {
      return this.toResponse(await this.roles.save(role));
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('Nama role sudah digunakan.');
      }

      throw error;
    }
  }

  async remove(id: number): Promise<{ deleted: true }> {
    const role = await this.findEntity(id);
    const assignedUsers = await this.users.count({ where: { role: { id } } });
    if (assignedUsers > 0) {
      throw new ConflictException(
        'Role masih digunakan oleh user dan tidak dapat dihapus.',
      );
    }

    try {
      await this.roles.remove(role);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError.code === '23503'
      ) {
        throw new ConflictException(
          'Role masih digunakan oleh user dan tidak dapat dihapus.',
        );
      }

      throw error;
    }

    return { deleted: true };
  }

  private async findEntity(id: number): Promise<Role> {
    const role = await this.roles.findOne({ where: { id } });
    if (!role) throw new NotFoundException(`Role ${id} tidak ditemukan.`);
    return role;
  }

  private toResponse(role: Role): RoleResponse {
    return {
      id: role.id,
      roleName: role.role_name,
      description: role.description,
      createdAt: role.created_at,
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof QueryFailedError && error.driverError.code === '23505'
    );
  }
}
