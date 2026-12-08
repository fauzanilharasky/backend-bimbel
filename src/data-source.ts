import 'dotenv/config';
import { DataSource } from 'typeorm';
import { AdminUser } from './auth/entities/admin-user.entity';
import { Profile } from './user_profiles/profiles.entity';
import { Role } from './roles/roles.entity';
import { User } from './users/users.entity';

function requiredEnvironmentValue(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} must be set before running database migrations.`);
  }

  return value;
}

const port = Number(requiredEnvironmentValue('DB_PORT'));
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be a valid TCP port.');
}

export default new DataSource({
  type: 'postgres',
  host: requiredEnvironmentValue('DB_HOST'),
  port,
  username: requiredEnvironmentValue('DB_USERNAME'),
  password: requiredEnvironmentValue('DB_PASSWORD'),
  database: requiredEnvironmentValue('DB_DATABASE'),
  entities: [AdminUser, User, Profile, Role],
  migrations: [`${__dirname}/migrations/*{.ts,.js}`],
  synchronize: false,
});
