import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, RecordStatus } from '@prisma/client';

export class StoreOrderSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'ORD-2026-0001' })
  orderNumber!: string;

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
}

export class StoreResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'STR-001' })
  code!: string;

  @ApiProperty({ example: 'Tienda El Progreso' })
  name!: string;

  @ApiProperty({ example: 'Calle 10 #25-40' })
  address!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  reference!: string | null;

  @ApiProperty({ example: 'Maria Gomez' })
  contactName!: string;

  @ApiProperty({ example: '+57 310 555 0101' })
  contactPhone!: string;

  @ApiProperty({ example: 'Zona Norte' })
  zone!: string;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVO })
  status!: RecordStatus;

  @ApiProperty({ example: '2026-04-01T10:00:00.000Z' })
  updatedAt!: string;
}

export class StoreDetailResponseDto extends StoreResponseDto {
  @ApiProperty({ type: () => [StoreOrderSummaryDto] })
  orders!: StoreOrderSummaryDto[];
}
