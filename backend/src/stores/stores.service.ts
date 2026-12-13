import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import type {
  StoreDetailResponseDto,
  StoreResponseDto,
} from './dto/store-response.dto';

@Injectable()
export class StoresService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(user: AuthenticatedUser): Promise<StoreResponseDto[]> {
    const where =
      user.role === Role.REPARTIDOR
        ? {
            OR: [
              { orders: { some: { assignedDriverId: user.id } } },
              { routeStops: { some: { route: { driverId: user.id } } } },
            ],
          }
        : undefined;

    const stores = await this.prisma.store.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    return stores.map((store) => ({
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
    }));
  }

  async findOne(
    id: string,
    user: AuthenticatedUser,
  ): Promise<StoreDetailResponseDto> {
    const store = await this.prisma.store.findUnique({
      where: { id },
      include: {
        orders: {
          orderBy: { scheduledDate: 'desc' },
        },
        routeStops: {
          include: {
            route: {
              select: { driverId: true },
            },
          },
        },
      },
    });

    if (!store) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Store not found',
      });
    }

    if (user.role === Role.REPARTIDOR) {
      const hasOrderAccess = store.orders.some(
        (order) => order.assignedDriverId === user.id,
      );
      const hasRouteStopAccess = store.routeStops.some(
        (stop) => stop.route.driverId === user.id,
      );

      if (!hasOrderAccess && !hasRouteStopAccess) {
        throw new ForbiddenException({
          code: 'AUTH_FORBIDDEN_RESOURCE',
          message: 'You do not have access to this store',
        });
      }
    }

    const visibleOrders =
      user.role === Role.REPARTIDOR
        ? store.orders.filter((order) => order.assignedDriverId === user.id)
        : store.orders;

    return {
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
      orders: visibleOrders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        scheduledDate: order.scheduledDate.toISOString(),
        status: order.status,
        totalAmount: toNumber(order.totalAmount),
        notes: order.notes,
        updatedAt: order.updatedAt.toISOString(),
      })),
    };
  }
}
