import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeliveryResult, VisitStatus } from '@prisma/client';

export class DeliveryRecordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  /**
   * Client-generated UUID v4 idempotency key.
   * Maps 1:1 to `client_operation_id` in mobile local SQLite.
   */
  @ApiProperty({ format: 'uuid' })
  idempotencyKey!: string;

  @ApiProperty({ format: 'uuid' })
  orderId!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  routeStopId!: string | null;

  @ApiProperty({ format: 'uuid' })
  driverId!: string;

  @ApiProperty({ enum: DeliveryResult, example: DeliveryResult.ENTREGADO })
  result!: DeliveryResult;

  @ApiPropertyOptional({ type: String, nullable: true })
  recipientName!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ example: '2026-04-01T14:30:00.000Z' })
  recordedAt!: string;

  @ApiProperty({ example: '2026-04-01T14:30:02.000Z' })
  confirmedAt!: string;
}

export class DeliveryUpdatedOrderDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: DeliveryResult, example: DeliveryResult.ENTREGADO })
  status!: DeliveryResult;

  @ApiProperty({ example: '2026-04-01T14:30:02.000Z' })
  updatedAt!: string;
}

export class DeliveryUpdatedRouteStopDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: VisitStatus, example: VisitStatus.VISITADA })
  visitStatus!: VisitStatus;

  @ApiProperty({ example: '2026-04-01T14:30:02.000Z' })
  visitedAt!: string;
}

export class DeliveryConfirmedResponseDto {
  @ApiProperty({
    description:
      'True when the request replayed an already-confirmed idempotencyKey with the same payload.',
    example: false,
  })
  idempotentReplay!: boolean;

  @ApiProperty({ type: () => DeliveryRecordDto })
  delivery!: DeliveryRecordDto;

  @ApiProperty({ type: () => DeliveryUpdatedOrderDto })
  updatedOrder!: DeliveryUpdatedOrderDto;

  @ApiPropertyOptional({
    type: () => DeliveryUpdatedRouteStopDto,
    nullable: true,
  })
  updatedRouteStop!: DeliveryUpdatedRouteStopDto | null;
}
