import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeliveryResult } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
} from 'class-validator';

export class CreateDeliveryRequestDto {
  /**
   * Client-generated UUID v4 idempotency key.
   * Maps 1:1 to `client_operation_id` in mobile local SQLite
   * (`deliveries.idempotency_key` and `pending_operations.client_operation_id`).
   */
  @ApiProperty({
    format: 'uuid',
    description:
      'Client-generated UUID v4 idempotency key (maps 1:1 to client_operation_id in mobile SQLite).',
    example: '7f1b4c2d-8a3e-4f91-b2e5-6d8a9c1e2f3a',
  })
  @IsUUID('4')
  idempotencyKey!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Identifier of the assigned order being confirmed.',
    example: '11111111-1111-4111-8111-111111111111',
  })
  @IsUUID()
  orderId!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Optional route stop identifier associated with the delivery.',
    example: '22222222-2222-4222-8222-222222222222',
  })
  @IsOptional()
  @IsUUID()
  routeStopId?: string;

  @ApiProperty({
    enum: DeliveryResult,
    description: 'Delivery outcome reported by the driver.',
    example: DeliveryResult.ENTREGADO,
  })
  @IsEnum(DeliveryResult)
  result!: DeliveryResult;

  @ApiPropertyOptional({
    description: 'Name of the recipient (required when result is ENTREGADO).',
    example: 'Maria Gomez',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf(
    (dto: CreateDeliveryRequestDto) =>
      dto.result === DeliveryResult.ENTREGADO ||
      dto.recipientName !== undefined,
  )
  @IsString()
  @IsNotEmpty({
    message: 'recipientName is required when result is ENTREGADO',
  })
  recipientName?: string;

  @ApiPropertyOptional({
    description:
      'Delivery notes or incident details (required when result is NO_ENTREGADO or INCIDENCIA).',
    example: 'Delivered complete order at the store entrance.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf(
    (dto: CreateDeliveryRequestDto) =>
      dto.result === DeliveryResult.NO_ENTREGADO ||
      dto.result === DeliveryResult.INCIDENCIA ||
      dto.notes !== undefined,
  )
  @IsString()
  @IsNotEmpty({
    message: 'notes is required when result is NO_ENTREGADO or INCIDENCIA',
  })
  notes?: string;

  @ApiProperty({
    description: 'Client-side ISO-8601 timestamp when the delivery was recorded.',
    example: '2026-04-01T14:30:00.000Z',
  })
  @IsISO8601()
  recordedAt!: string;
}
