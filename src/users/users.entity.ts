import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';
import { Profile } from '../user_profiles/profiles.entity';
import { Role } from '../roles/roles.entity';

@Entity({ name: 'users' })
@Unique('UQ_users_email', ['email'])
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 150, name: 'full_name', nullable: true })
  full_name!: string | null;

  @Column({ type: 'varchar', length: 254, nullable: true })
  email!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  phone!: string | null;

  @Column({ type: 'text' })
  password!: string;

  @Column({
    type: 'varchar',
    length: 30,
    name: 'account_status',
    nullable: true,
  })
  account_status!: string | null;

  @CreateDateColumn({
    name: 'last_login_at',
    type: 'timestamp',
    precision: 3,
  })
  last_login_at!: Date | null;

  @CreateDateColumn({
    type: 'timestamptz',
    name: 'created_at',
  })
  created_at!: Date;

  @UpdateDateColumn({
    type: 'timestamptz',
    name: 'updated_at',
  })
  updated_at!: Date;

  @ManyToOne(() => Role, (role) => role.users, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'role_id' })
  role!: Role;

  @OneToMany(() => Profile, (profile) => profile.user)
  profiles!: Profile[];
}
