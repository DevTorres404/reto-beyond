import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RecordStatus, Role, type User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { SanitizedLoggerService } from '../common/logger/sanitized-logger.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: jest.Mocked<Pick<UsersService, 'findByEmail' | 'findActiveById'>>;
  let jwtService: JwtService;
  let logger: jest.Mocked<Pick<SanitizedLoggerService, 'log' | 'warn' | 'error'>>;
  let activeDriver: User;
  let inactiveDriver: User;

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash('RutaStock2026!', 10);
    const now = new Date('2026-01-15T10:00:00.000Z');

    activeDriver = {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'carlos.mendoza@rutastock.local',
      passwordHash,
      fullName: 'Carlos Mendoza',
      phone: '+51 987 654 321',
      role: Role.REPARTIDOR,
      status: RecordStatus.ACTIVO,
      createdAt: now,
      updatedAt: now,
    };

    inactiveDriver = {
      ...activeDriver,
      id: '22222222-2222-4222-8222-222222222222',
      email: 'inactive.driver@rutastock.local',
      status: RecordStatus.INACTIVO,
    };
  });

  beforeEach(() => {
    usersService = {
      findByEmail: jest.fn(),
      findActiveById: jest.fn(),
    };
    jwtService = new JwtService({
      secret: 'unit-test-jwt-secret-key-with-at-least-32-chars',
      signOptions: { expiresIn: '12h' },
    });
    logger = {
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    authService = new AuthService(
      usersService as unknown as UsersService,
      jwtService,
      logger as unknown as SanitizedLoggerService,
    );
  });

  it('returns accessToken, Bearer tokenType, ISO-8601 expiresAt, and user profile without passwordHash on valid login', async () => {
    usersService.findByEmail.mockResolvedValueOnce(activeDriver);

    const result = await authService.login({
      email: 'carlos.mendoza@rutastock.local',
      password: 'RutaStock2026!',
    });

    expect(result.tokenType).toBe('Bearer');
    expect(typeof result.accessToken).toBe('string');
    expect(result.accessToken.split('.')).toHaveLength(3);
    expect(result.expiresAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    );
    expect(new Date(result.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(result.user).toEqual({
      id: activeDriver.id,
      email: activeDriver.email,
      fullName: activeDriver.fullName,
      phone: activeDriver.phone,
      role: Role.REPARTIDOR,
    });
    expect(result.user).not.toHaveProperty('passwordHash');

    const decoded = jwtService.verify<{
      sub: string;
      email: string;
      role: Role;
      exp: number;
    }>(result.accessToken);
    expect(decoded.sub).toBe(activeDriver.id);
    expect(decoded.email).toBe(activeDriver.email);
    expect(decoded.role).toBe(Role.REPARTIDOR);
    expect(new Date(decoded.exp * 1000).toISOString()).toBe(result.expiresAt);
  });

  it('throws 401 AUTH_INVALID_CREDENTIALS when email is unknown', async () => {
    usersService.findByEmail.mockResolvedValueOnce(null);

    await expect(
      authService.login({
        email: 'unknown@rutastock.local',
        password: 'RutaStock2026!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws 401 AUTH_INVALID_CREDENTIALS when password is invalid', async () => {
    usersService.findByEmail.mockResolvedValueOnce(activeDriver);

    await expect(
      authService.login({
        email: activeDriver.email,
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws 401 AUTH_INVALID_CREDENTIALS when user is INACTIVO', async () => {
    usersService.findByEmail.mockResolvedValueOnce(inactiveDriver);

    await expect(
      authService.login({
        email: inactiveDriver.email,
        password: 'RutaStock2026!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('logs out idempotently without exposing sensitive credentials', () => {
    const first = authService.logout({
      id: activeDriver.id,
      email: activeDriver.email,
      fullName: activeDriver.fullName,
      phone: activeDriver.phone,
      role: activeDriver.role,
    });
    const second = authService.logout({
      id: activeDriver.id,
      email: activeDriver.email,
      fullName: activeDriver.fullName,
      phone: activeDriver.phone,
      role: activeDriver.role,
    });

    expect(first).toEqual({ message: 'Session closed successfully' });
    expect(second).toEqual({ message: 'Session closed successfully' });
    expect(logger.log).toHaveBeenCalledTimes(2);
  });
});
