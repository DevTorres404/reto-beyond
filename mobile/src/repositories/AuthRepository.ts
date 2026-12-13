import type { DatabaseClient } from '../database/DatabaseClient';
import { DEFAULT_LOGOUT_TIMEOUT_MS, type HttpClient } from '../services/http/HttpClient';
import type {
  AuthenticatedUserDto,
  LocalUserProfile,
  LoginRequestDto,
  LoginResponseDto,
  LogoutResponseDto,
  Role
} from './types';

interface LocalUserProfileRow {
  user_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role;
  updated_at: string;
}

function mapProfileRow(row: LocalUserProfileRow): LocalUserProfile {
  return {
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    updatedAt: row.updated_at
  };
}

export class AuthRepository {
  private readonly db: DatabaseClient;
  private readonly httpClient: HttpClient;

  constructor(db: DatabaseClient, httpClient: HttpClient) {
    this.db = db;
    this.httpClient = httpClient;
  }

  login(credentials: LoginRequestDto): Promise<LoginResponseDto> {
    return this.httpClient.post<LoginResponseDto>('/api/auth/login', credentials, {
      authenticated: false
    });
  }

  me(): Promise<AuthenticatedUserDto> {
    return this.httpClient.get<AuthenticatedUserDto>('/api/auth/me');
  }

  logout(timeoutMs: number = DEFAULT_LOGOUT_TIMEOUT_MS): Promise<LogoutResponseDto> {
    return this.httpClient.post<LogoutResponseDto>('/api/auth/logout', undefined, {
      timeoutMs
    });
  }

  async getLocalProfile(userId: string): Promise<LocalUserProfile | null> {
    const row = await this.db.getFirstAsync<LocalUserProfileRow>(
      'SELECT * FROM local_users_profile WHERE user_id = ?',
      [userId]
    );
    return row ? mapProfileRow(row) : null;
  }

  async saveLocalProfile(
    user: AuthenticatedUserDto,
    updatedAt: string = new Date().toISOString()
  ): Promise<void> {
    await this.db.runAsync(
      'INSERT OR REPLACE INTO local_users_profile (user_id, email, full_name, phone, role, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [user.id, user.email, user.fullName, user.phone, user.role, updatedAt]
    );
  }
}
