import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import type { OrderResponseDto } from './dto/order-response.dto';

const ORDER_DETAIL_INCLUDE = {
  store: {
    select: {
      id: true,
      code: true,
      name: true,
      address: true,
      zone: true,
      contactName: true,
      contactPhone: true,
    },
  },
  items: {
    include: {
      product: {
        select: {
          sku: true,
          name: true,
          unit: true,
        },
      },
    },
  },
  deliveries: {
    orderBy: {
      confirmedAt: 'desc' as const,
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_DETAIL_INCLUDE;
}>;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAssigned(user: AuthenticatedUser): Promise<OrderResponseDto[]> {
    const where =
      user.role === Role.REPARTIDOR
        ? { assignedDriverId: user.id }
        : undefined;

    const orders = await this.prisma.order.findMany({
      where,
      include: ORDER_DETAIL_INCLUDE,
      orderBy: [{ scheduledDate: 'asc' }, { orderNumber: 'asc' }],
    });

    return orders.map((order) => this.mapOrder(order));
  }

  async findOne(
    id: string,
    user: AuthenticatedUser,
  ): Promise<OrderResponseDto> {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_DETAIL_INCLUDE,
    });

    if (!order) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Order not found',
      });
    }

    if (
      user.role === Role.REPARTIDOR &&
      order.assignedDriverId !== user.id
    ) {
      throw new ForbiddenException({
        code: 'AUTH_FORBIDDEN_RESOURCE',
        message: 'You do not have access to this order',
      });
    }

    return this.mapOrder(order);
  }

  private mapOrder(order: OrderWithRelations): OrderResponseDto {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      storeId: order.storeId,
      assignedDriverId: order.assignedDriverId,
      scheduledDate: order.scheduledDate.toISOString(),
      status: order.status,
      totalAmount: toNumber(order.totalAmount),
      notes: order.notes,
      updatedAt: order.updatedAt.toISOString(),
      store: {
        id: order.store.id,
        code: order.store.code,
        name: order.store.name,
        address: order.store.address,
        zone: order.store.zone,
        contactName: order.store.contactName,
        contactPhone: order.store.contactPhone,
      },
      items: order.items.map((item) => ({
        id: item.id,
        orderId: item.orderId,
        productId: item.productId,
        productSku: item.product.sku,
        productName: item.product.name,
        productUnit: item.product.unit,
        quantity: item.quantity,
        unitPrice: toNumber(item.unitPrice),
        lineSubtotal: toNumber(item.lineSubtotal),
      })),
      deliveries: order.deliveries.map((delivery) => ({
        id: delivery.id,
        idempotencyKey: delivery.idempotencyKey,
        orderId: delivery.orderId,
        routeStopId: delivery.routeStopId,
        driverId: delivery.driverId,
        result: delivery.result,
        recipientName: delivery.recipientName,
        notes: delivery.notes,
        recordedAt: delivery.recordedAt.toISOString(),
        confirmedAt: delivery.confirmedAt.toISOString(),
      })),
    };
  }
}
