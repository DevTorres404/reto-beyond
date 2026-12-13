import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import {
  StoreDetailResponseDto,
  StoreResponseDto,
} from './dto/store-response.dto';
import { StoresService } from './stores.service';

@ApiTags('Stores')
@ApiBearerAuth()
@Controller('stores')
@Roles(Role.REPARTIDOR, Role.ADMINISTRADOR)
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get()
  @ApiOperation({
    summary: 'List accessible stores',
    description:
      'Returns stores linked to the authenticated driver orders/routes, or all stores for administrators.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of stores.',
    type: [StoreResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Insufficient role permissions.',
  })
  findAll(@CurrentUser() user: AuthenticatedUser): Promise<StoreResponseDto[]> {
    return this.storesService.findAll(user);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get store detail by ID',
    description:
      'Returns store metadata and associated orders accessible to the authenticated user.',
  })
  @ApiParam({ name: 'id', description: 'Store UUID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Store details.',
    type: StoreDetailResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Store is not associated with the authenticated driver.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Store not found.',
  })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StoreDetailResponseDto> {
    return this.storesService.findOne(id, user);
  }
}
