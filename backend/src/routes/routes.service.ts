import { Injectable } from '@nestjs/common';
import { RouteStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { PrismaService } from '../prisma/prisma.service';
import type { CurrentRouteResponseDto } from './dto/route-response.dto';

@Injectable()
export class RoutesService {
  constructor(private readonly prisma: PrismaService) {}

  async findCurrentRoute(
    user: AuthenticatedUser,
  ): Promise<CurrentRouteResponseDto | null> {
    const route = await this.prisma.route.findFirst({
      where: {
        driverId: user.id,
        status: {
          in: [RouteStatus.EN_PROGRESO, RouteStatus.PLANIFICADA],
        },
      },
      orderBy: [{ routeDate: 'desc' }, { updatedAt: 'desc' }],
      include: {
        stops: {
          orderBy: { stopOrder: 'asc' },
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
      },
    });

    if (!route) {
      return null;
    }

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
