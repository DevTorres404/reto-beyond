import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { SyncChangesQueryDto } from './dto/sync-changes-query.dto';
import { SyncChangesResponseDto } from './dto/sync-changes-response.dto';
import { SyncService } from './sync.service';

@ApiTags('Sync')
@ApiBearerAuth()
@Controller('sync')
@Roles(Role.REPARTIDOR, Role.ADMINISTRADOR)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Get('changes')
  @ApiOperation({
    summary: 'Fetch incremental changes since a given UTC timestamp',
    description:
      'Returns driver-scoped stores, products, orders, routes, and deliveries changed after the provided ISO-8601 timestamp, along with the current UTC serverTime.',
  })
  @ApiQuery({
    name: 'since',
    required: true,
    type: String,
    description: 'UTC ISO-8601 timestamp (exclusive lower bound).',
    example: '2026-03-10T12:00:00.000Z',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Incremental delta payload for the authenticated user.',
    type: SyncChangesResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Missing or invalid ISO-8601 since query parameter.',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Insufficient role permissions.',
  })
  getChanges(
    @Query() query: SyncChangesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SyncChangesResponseDto> {
    return this.syncService.getChanges(query.since, user);
  }
}
