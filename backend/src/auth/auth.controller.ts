import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { LoginRequestDto } from './dto/login-request.dto';
import {
  AuthenticatedUserDto,
  LoginResponseDto,
  LogoutResponseDto,
} from './dto/login-response.dto';
import type { AuthenticatedUser } from './interfaces/authenticated-user.interface';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Authenticate user and issue JWT access token',
    description:
      'Validates user credentials against PostgreSQL and returns a signed JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Authentication succeeded.',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Validation failed for email or password payload.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Invalid credentials or inactive account.',
  })
  async login(@Body() dto: LoginRequestDto): Promise<LoginResponseDto> {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get authenticated user profile',
    description: 'Returns the currently authenticated user extracted from the JWT token.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Authenticated user profile.',
    type: AuthenticatedUserDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return this.authService.getProfile(user);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Close current user session',
    description:
      'Idempotent session sign-out endpoint acknowledging client-side token disposal.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Session closed successfully.',
    type: LogoutResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  logout(@CurrentUser() user: AuthenticatedUser): LogoutResponseDto {
    return this.authService.logout(user);
  }
}
