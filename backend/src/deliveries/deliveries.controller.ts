import { Body, Controller, HttpStatus, Post, Res } from '@nestjs/common';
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
import { DeliveriesService } from './deliveries.service';
import { CreateDeliveryRequestDto } from './dto/create-delivery.dto';
import { DeliveryConfirmedResponseDto } from './dto/delivery-confirmed-response.dto';

@ApiTags('Deliveries')
@ApiBearerAuth()
@Controller('deliveries')
@Roles(Role.REPARTIDOR)
export class DeliveriesController {
  constructor(private readonly deliveriesService: DeliveriesService) {}

  @Post()
  @ApiOperation({
    summary: 'Confirm a delivery transactionally and idempotently',
    description:
      'Creates a delivery record, updates order status and route stop visit status inside a single PostgreSQL transaction. Replaying the same idempotencyKey with an identical payload returns HTTP 200 with idempotentReplay=true.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Delivery confirmed and persisted.',
    type: DeliveryConfirmedResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Idempotent replay of an already confirmed delivery.',
    type: DeliveryConfirmedResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Payload validation failed (missing conditional recipientName or notes, invalid UUID/ISO date).',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Missing, invalid, or expired JWT bearer token.',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Order or route stop is not assigned to the authenticated driver.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Order or route stop not found.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'Idempotency key reused with a different payload (IDEMPOTENCY_KEY_MISMATCH) or order already finalized (ORDER_ALREADY_FINALIZED).',
  })
  async create(
    @Body() dto: CreateDeliveryRequestDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<DeliveryConfirmedResponseDto> {
    const confirmation = await this.deliveriesService.create(dto, user);
    response.status(
      confirmation.idempotentReplay ? HttpStatus.OK : HttpStatus.CREATED,
    );
    return confirmation;
  }
}
