import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  roleName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;
}
