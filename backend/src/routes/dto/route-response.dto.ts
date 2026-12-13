import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, RouteStatus, VisitStatus } from '@prisma/client';

export class RouteStopStoreSummaryDto {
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
}

export class RouteStopOrderSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ORD-2026-0001' })
  orderNumber!: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PENDIENTE })
  status!: OrderStatus;
}

export class RouteStopResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  routeId!: string;

  @ApiProperty({ format: 'uuid' })
  storeId!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  orderId!: string | null;

  @ApiProperty({ example: 1 })
  stopOrder!: number;

  @ApiProperty({ enum: VisitStatus, example: VisitStatus.PENDIENTE })
  visitStatus!: VisitStatus;

  @ApiPropertyOptional({ type: String, nullable: true })
  visitNotes!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  visitedAt!: string | null;

  @ApiProperty({ example: '2026-04-01T10:00:00.000Z' })
  updatedAt!: string;

  @ApiProperty({ type: () => RouteStopStoreSummaryDto })
  store!: RouteStopStoreSummaryDto;

  @ApiPropertyOptional({ type: () => RouteStopOrderSummaryDto, nullable: true })
  order!: RouteStopOrderSummaryDto | null;
}

export class CurrentRouteResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'RT-NORTE-01' })
  code!: string;

  @ApiProperty({ example: 'Ruta Norte' })
  name!: string;

  @ApiProperty({ format: 'uuid' })
  driverId!: string;

  @ApiProperty({ example: '2026-04-01' })
  routeDate!: string;

  @ApiProperty({ enum: RouteStatus, example: RouteStatus.EN_PROGRESO })
  status!: RouteStatus;

  @ApiProperty({ example: '2026-04-01T10:00:00.000Z' })
  updatedAt!: string;

  @ApiProperty({ type: () => [RouteStopResponseDto] })
  stops!: RouteStopResponseDto[];
}
