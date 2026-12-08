import {
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  Unique,
} from 'typeorm';
import { User } from '../users/users.entity';

@Entity({ name: 'roles' })
@Unique('UQ_roles_role_name', ['role_name'])
export class Role {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 80, name: 'role_name' })
  role_name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at!: Date;

  @OneToMany(() => User, (user) => user.role)
  users!: User[];
}
