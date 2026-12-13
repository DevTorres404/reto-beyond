import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeliveryResult, OrderStatus } from '@prisma/client';

export class OrderStoreSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'STR-001' })
  code!: string;

  @ApiProperty({ example: 'Tienda El Progreso' })
  name!: string;

  @ApiProperty({ example: 'Calle 10 #25-40' })
  address!: string;

  @ApiProperty({ example: 'Zona Norte' })
  zone!: string;

  @ApiProperty({ example: 'Maria Gomez' })
  contactName!: string;

  @ApiProperty({ example: '+57 310 555 0101' })
  contactPhone!: string;
}

export class OrderItemResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  orderId!: string;

  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ example: 'SKU-ARR-001' })
  productSku!: string;

  @ApiProperty({ example: 'Premium White Rice 5kg' })
  productName!: string;

  @ApiProperty({ example: 'bag' })
  productUnit!: string;

  @ApiProperty({ example: 4 })
  quantity!: number;

  @ApiProperty({ example: 14.5 })
  unitPrice!: number;

  @ApiProperty({ example: 58 })
  lineSubtotal!: number;
}

export class OrderDeliveryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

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

export class OrderResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ORD-2026-0001' })
  orderNumber!: string;

  @ApiProperty({ format: 'uuid' })
  storeId!: string;

  @ApiProperty({ format: 'uuid' })
  assignedDriverId!: string;

  @ApiProperty({ example: '2026-04-01' })
  scheduledDate!: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PENDIENTE })
  status!: OrderStatus;

  @ApiProperty({ example: 125.5 })
  totalAmount!: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ example: '2026-04-01T10:00:00.000Z' })
  updatedAt!: string;

  @ApiProperty({ type: () => OrderStoreSummaryDto })
  store!: OrderStoreSummaryDto;

  @ApiProperty({ type: () => [OrderItemResponseDto] })
  items!: OrderItemResponseDto[];

  @ApiProperty({ type: () => [OrderDeliveryResponseDto] })
  deliveries!: OrderDeliveryResponseDto[];
}
