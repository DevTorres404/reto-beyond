import { ApiProperty } from '@nestjs/swagger';
import {
  OrderDeliveryResponseDto,
  OrderResponseDto,
} from '../../orders/dto/order-response.dto';
import { ProductResponseDto } from '../../products/dto/product-response.dto';
import { CurrentRouteResponseDto } from '../../routes/dto/route-response.dto';
import { StoreResponseDto } from '../../stores/dto/store-response.dto';

export class SyncChangesResponseDto {
  @ApiProperty({
    description: 'Current server UTC timestamp in ISO-8601 format.',
    example: '2026-03-10T15:00:00.000Z',
  })
  serverTime!: string;

  @ApiProperty({
    description: 'Normalized UTC ISO-8601 lower bound applied to the delta query.',
    example: '2026-03-10T12:00:00.000Z',
  })
  since!: string;

  @ApiProperty({
    type: () => [StoreResponseDto],
    description: 'Driver-scoped stores updated after the requested timestamp.',
  })
  stores!: StoreResponseDto[];

  @ApiProperty({
    type: () => [ProductResponseDto],
    description: 'Visible catalog products updated after the requested timestamp.',
  })
  products!: ProductResponseDto[];

  @ApiProperty({
    type: () => [OrderResponseDto],
    description: 'Driver-scoped orders updated after the requested timestamp.',
  })
  orders!: OrderResponseDto[];

  @ApiProperty({
    type: () => [CurrentRouteResponseDto],
    description: 'Driver-scoped routes (or routes with stops) updated after the requested timestamp.',
  })
  routes!: CurrentRouteResponseDto[];

  @ApiProperty({
    type: () => [OrderDeliveryResponseDto],
    description: 'Driver-scoped deliveries confirmed after the requested timestamp.',
  })
  deliveries!: OrderDeliveryResponseDto[];
}
