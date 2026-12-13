import { Injectable } from '@nestjs/common';
import { Prisma, RecordStatus, Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { toNumber } from '../common/utils/decimal.util';
import type {
  OrderDeliveryResponseDto,
  OrderResponseDto,
} from '../orders/dto/order-response.dto';
import { PrismaService } from '../prisma/prisma.service';
import type { ProductResponseDto } from '../products/dto/product-response.dto';
import type { CurrentRouteResponseDto } from '../routes/dto/route-response.dto';
import type { StoreResponseDto } from '../stores/dto/store-response.dto';
import type { SyncChangesResponseDto } from './dto/sync-changes-response.dto';

const SYNC_ORDER_INCLUDE = {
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

const SYNC_ROUTE_INCLUDE = {
  stops: {
    orderBy: { stopOrder: 'asc' as const },
    include: {
      store: {
        select: {
          id: true,
          code: true,
          name: true,
          address: true,
          zone: true,
        },
      },
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.RouteInclude;

type SyncOrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof SYNC_ORDER_INCLUDE;
}>;

type SyncRouteWithRelations = Prisma.RouteGetPayload<{
  include: typeof SYNC_ROUTE_INCLUDE;
}>;

@Injectable()
export class SyncService {
  constructor(private readonly prisma: PrismaService) {}

  async getChanges(
    since: string,
    user: AuthenticatedUser,
  ): Promise<SyncChangesResponseDto> {
    const sinceDate = new Date(since);
    const serverTime = new Date().toISOString();
    const isDriver = user.role === Role.REPARTIDOR;

    const [stores, products, orders, routes, deliveries] = await Promise.all([
      this.prisma.store.findMany({
        where: isDriver
          ? {
              updatedAt: { gt: sinceDate },
              OR: [
                { orders: { some: { assignedDriverId: user.id } } },
                { routeStops: { some: { route: { driverId: user.id } } } },
              ],
            }
          : { updatedAt: { gt: sinceDate } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.product.findMany({
        where: isDriver
          ? {
              updatedAt: { gt: sinceDate },
              OR: [
                { status: RecordStatus.ACTIVO },
                {
                  orderItems: {
                    some: {
                      order: { assignedDriverId: user.id },
                    },
                  },
                },
              ],
            }
          : { updatedAt: { gt: sinceDate } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.order.findMany({
        where: isDriver
          ? {
              assignedDriverId: user.id,
              updatedAt: { gt: sinceDate },
            }
          : { updatedAt: { gt: sinceDate } },
        include: SYNC_ORDER_INCLUDE,
        orderBy: [{ scheduledDate: 'asc' }, { orderNumber: 'asc' }],
      }),
      this.prisma.route.findMany({
        where: isDriver
          ? {
              driverId: user.id,
              OR: [
                { updatedAt: { gt: sinceDate } },
                { stops: { some: { updatedAt: { gt: sinceDate } } } },
              ],
            }
          : {
              OR: [
                { updatedAt: { gt: sinceDate } },
                { stops: { some: { updatedAt: { gt: sinceDate } } } },
              ],
            },
        include: SYNC_ROUTE_INCLUDE,
        orderBy: [{ routeDate: 'desc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.delivery.findMany({
        where: isDriver
          ? {
              driverId: user.id,
              confirmedAt: { gt: sinceDate },
            }
          : { confirmedAt: { gt: sinceDate } },
        orderBy: { confirmedAt: 'desc' },
      }),
    ]);

    return {
      serverTime,
      since: sinceDate.toISOString(),
      stores: stores.map((store): StoreResponseDto => ({
        id: store.id,
        code: store.code,
        name: store.name,
        address: store.address,
        reference: store.reference,
        contactName: store.contactName,
        contactPhone: store.contactPhone,
        zone: store.zone,
        status: store.status,
        updatedAt: store.updatedAt.toISOString(),
      })),
      products: products.map((product): ProductResponseDto => ({
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        unit: product.unit,
        unitPrice: toNumber(product.unitPrice),
        status: product.status,
        updatedAt: product.updatedAt.toISOString(),
      })),
      orders: orders.map((order) => this.mapOrder(order)),
      routes: routes.map((route) => this.mapRoute(route)),
      deliveries: deliveries.map((delivery): OrderDeliveryResponseDto => ({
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

  private mapOrder(order: SyncOrderWithRelations): OrderResponseDto {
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

  private mapRoute(route: SyncRouteWithRelations): CurrentRouteResponseDto {
    const orderedStops = [...route.stops].sort(
      (a, b) => a.stopOrder - b.stopOrder,
    );

    return {
      id: route.id,
      code: route.code,
      name: route.name,
      driverId: route.driverId,
      routeDate: route.routeDate.toISOString(),
      status: route.status,
      updatedAt: route.updatedAt.toISOString(),
      stops: orderedStops.map((stop) => ({
        id: stop.id,
        routeId: stop.routeId,
        storeId: stop.storeId,
        orderId: stop.orderId,
        stopOrder: stop.stopOrder,
        visitStatus: stop.visitStatus,
        visitNotes: stop.visitNotes,
        visitedAt: stop.visitedAt ? stop.visitedAt.toISOString() : null,
        updatedAt: stop.updatedAt.toISOString(),
        store: {
          id: stop.store.id,
          code: stop.store.code,
          name: stop.store.name,
          address: stop.store.address,
          zone: stop.store.zone,
        },
        order: stop.order
          ? {
              id: stop.order.id,
              orderNumber: stop.order.orderNumber,
              status: stop.order.status,
            }
          : null,
      })),
    };
  }
}
