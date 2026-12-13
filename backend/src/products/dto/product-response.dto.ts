import { ApiProperty } from '@nestjs/swagger';
import { RecordStatus } from '@prisma/client';

export class ProductResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'SKU-ARR-001' })
  sku!: string;

  @ApiProperty({ example: 'Premium White Rice 5kg' })
  name!: string;

  @ApiProperty({ example: 'Long-grain white rice bag, 5 kg retail pack' })
  description!: string;

  @ApiProperty({ example: 'bag' })
  unit!: string;

  @ApiProperty({ example: 14.5 })
  unitPrice!: number;

  @ApiProperty({ enum: RecordStatus, example: RecordStatus.ACTIVO })
  status!: RecordStatus;

  @ApiProperty({ example: '2026-04-01T10:00:00.000Z' })
  updatedAt!: string;
}
