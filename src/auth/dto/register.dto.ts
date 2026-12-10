import { Transform, Type } from 'class-transformer';
import {
  IsStrongPassword,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Matches(/^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  fullName!: string;

  @IsEmail()
  @MaxLength(254)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  email!: string;

  @IsString()
  @Matches(/^(?=(?:\D*\d){8,})[0-9+()\s-]{8,32}$/)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  phone!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(72)
  @IsStrongPassword({
    minLength: 12,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 1,
  })
  password!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(72)
  confirmPassword!: string;

  @IsInt()
  @Min(1)
  @Type(() => Number)
  roleId!: number;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  bootstrapKey?: string;
}
