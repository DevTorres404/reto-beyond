import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RecordStatus, type User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { SanitizedLoggerService } from '../common/logger/sanitized-logger.service';
import { UsersService } from '../users/users.service';
import type { LoginRequestDto } from './dto/login-request.dto';
import type {
  LoginResponseDto,
  LogoutResponseDto,
} from './dto/login-response.dto';
import type {
  AuthenticatedUser,
  JwtPayload,
} from './interfaces/authenticated-user.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly logger: SanitizedLoggerService,
  ) {}

  async login(dto: LoginRequestDto): Promise<LoginResponseDto> {
    const user = await this.usersService.findByEmail(dto.email);

    if (!user || user.status !== RecordStatus.ACTIVO) {
      throw new UnauthorizedException({
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException({
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = this.jwtService.sign(payload);
    const decoded = this.jwtService.decode(accessToken) as JwtPayload | null;
    const expiresAt =
      decoded?.exp !== undefined
        ? new Date(decoded.exp * 1000).toISOString()
        : new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

    this.logger.log('User authenticated successfully', {
      userId: user.id,
      role: user.role,
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresAt,
      user: this.toAuthenticatedUser(user),
    };
  }

  getProfile(user: AuthenticatedUser): AuthenticatedUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
    };
  }

  logout(user: AuthenticatedUser): LogoutResponseDto {
    this.logger.log('User logged out', {
      userId: user.id,
      role: user.role,
    });

    return {
      message: 'Session closed successfully',
    };
  }

  private toAuthenticatedUser(user: User): AuthenticatedUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
    };
  }
}
