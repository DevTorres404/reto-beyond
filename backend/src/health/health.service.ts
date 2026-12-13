import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SanitizedLoggerService } from '../common/logger/sanitized-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import type { HealthResponseDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly logger: SanitizedLoggerService,
  ) {}

  async check(): Promise<HealthResponseDto> {
    const serverTime = new Date().toISOString();
    const version = this.configService.get<string>('APP_VERSION', '0.1.0');

    try {
      await this.prisma.$queryRaw`SELECT 1`;

      return {
        status: 'ok',
        database: 'up',
        serverTime,
        version,
      };
    } catch (error) {
      this.logger.error('Database health check failed', {
        database: 'down',
        error,
      });

      return {
        status: 'degraded',
        database: 'down',
        serverTime,
        version,
      };
    }
  }
}
