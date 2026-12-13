import {
  BackendUnavailableError,
  DEFAULT_HEALTH_TIMEOUT_MS,
  HttpClient
} from '../services/http/HttpClient';

export interface HealthResponseDto {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  serverTime: string;
  version: string;
}

export interface HealthProbeResult {
  available: boolean;
  serverTime?: string;
  version?: string;
  error?: Error;
}

function isHealthyPayload(value: unknown): value is HealthResponseDto {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return candidate.status === 'ok' && candidate.database === 'up';
}

/**
 * Probes GET /api/health with a finite 5s timeout to confirm that both
 * the NestJS backend and PostgreSQL database are up (RF08, P09, P10).
 */
export class HealthProbe {
  private readonly httpClient: Pick<HttpClient, 'get'>;
  private readonly timeoutMs: number;

  constructor(httpClient: Pick<HttpClient, 'get'>, timeoutMs = DEFAULT_HEALTH_TIMEOUT_MS) {
    this.httpClient = httpClient;
    this.timeoutMs = timeoutMs;
  }

  async check(): Promise<HealthProbeResult> {
    try {
      const payload = await this.httpClient.get<HealthResponseDto>('/api/health', {
        timeoutMs: this.timeoutMs,
        authenticated: false,
        isHealthCheck: true
      });

      if (!isHealthyPayload(payload)) {
        return {
          available: false,
          error: new BackendUnavailableError('Backend health check reported degraded or down database')
        };
      }

      return {
        available: true,
        serverTime: payload.serverTime,
        version: payload.version
      };
    } catch (error) {
      return {
        available: false,
        error: error instanceof Error ? error : new Error(String(error))
      };
    }
  }
}
