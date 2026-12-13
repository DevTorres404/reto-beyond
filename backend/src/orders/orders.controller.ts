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
import { OrderResponseDto } from './dto/order-response.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@Roles(Role.REPARTIDOR, Role.ADMINISTRADOR)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('assigned')
  @ApiOperation({
    summary: 'List orders assigned to the authenticated user',
    description:
      'Returns orders assigned to the authenticated driver (with store summary, items, and deliveries), or all orders for administrators.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of assigned orders.',
    type: [OrderResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Insufficient role permissions.',
  })
  findAssigned(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrderResponseDto[]> {
    return this.ordersService.findAssigned(user);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get order detail by ID',
    description:
      'Returns order details including store summary, line items, and delivery history. Enforces driver ownership isolation.',
  })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Order details.',
    type: OrderResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Order belongs to another driver.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Order not found.',
  })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrderResponseDto> {
    return this.ordersService.findOne(id, user);
  }
}
