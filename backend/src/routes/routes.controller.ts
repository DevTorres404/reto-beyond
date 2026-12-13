import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentRouteResponseDto } from './dto/route-response.dto';
import { RoutesService } from './routes.service';

@ApiTags('Routes')
@ApiBearerAuth()
@Controller('routes')
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  @Get('current')
  @Roles(Role.REPARTIDOR)
  @ApiOperation({
    summary: 'Get active delivery route for the authenticated driver',
    description:
      'Returns the active route with stops ordered by stopOrder ASC, or null if no active route is assigned.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Current active route or null.',
    type: CurrentRouteResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Endpoint restricted to REPARTIDOR role.',
  })
  async getCurrentRoute(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    const route = await this.routesService.findCurrentRoute(user);
    res.status(HttpStatus.OK).json(route);
  }
}
