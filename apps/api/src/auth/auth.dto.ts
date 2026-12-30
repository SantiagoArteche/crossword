import type { LoginRequest, RegisterRequest, UpdateUserRequest } from '@tintas/contracts';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, IsTimeZone, Length, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateUserDto implements UpdateUserRequest {
  @IsTimeZone()
  timezone: string;
}

export class LoginDto extends UpdateUserDto implements LoginRequest {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(8, 128)
  password: string;
}

export class RegisterDto extends LoginDto implements RegisterRequest {
  @Transform(trim)
  @IsString()
  @Length(2, 24)
  username: string;
}
