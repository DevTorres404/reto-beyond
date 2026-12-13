import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface';

export class AuthenticatedUserDto implements AuthenticatedUser {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'carlos.mendoza@rutastock.local' })
  email!: string;

  @ApiProperty({ example: 'Carlos Mendoza' })
  fullName!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '+57 300 111 2233' })
  phone!: string | null;

  @ApiProperty({ enum: Role, example: Role.REPARTIDOR })
  role!: Role;
}

export class LoginResponseDto {
  @ApiProperty({ description: 'Signed JWT bearer token' })
  accessToken!: string;

  @ApiProperty({ enum: ['Bearer'], example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({
    description: 'Token expiration timestamp in UTC ISO-8601 format',
    example: '2026-04-02T00:00:00.000Z',
  })
  expiresAt!: string;

  @ApiProperty({ type: () => AuthenticatedUserDto })
  user!: AuthenticatedUser;
}

export class LogoutResponseDto {
  @ApiProperty({ example: 'Session closed successfully' })
  message!: string;
}
