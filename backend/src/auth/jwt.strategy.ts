import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../users/users.service';
import type {
  AuthenticatedUser,
  JwtPayload,
} from './interfaces/authenticated-user.interface';

const DEFAULT_DEV_JWT_SECRET = 'rutastock-local-dev-jwt-secret-change-in-prod';

export function resolveJwtSecret(configService: ConfigService): string {
  const configuredSecret = configService.get<string>('JWT_SECRET');
  if (configuredSecret && configuredSecret.trim().length > 0) {
    return configuredSecret;
  }

  if (configService.get<string>('NODE_ENV') === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured');
  }

  return DEFAULT_DEV_JWT_SECRET;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(configService),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (!payload?.sub) {
      throw new UnauthorizedException({
        code: 'AUTH_UNAUTHORIZED',
        message: 'Invalid authentication token',
      });
    }

    const user = await this.usersService.findActiveById(payload.sub);
    if (!user) {
      throw new UnauthorizedException({
        code: 'AUTH_UNAUTHORIZED',
        message: 'Authentication required',
      });
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
    };
  }
}
