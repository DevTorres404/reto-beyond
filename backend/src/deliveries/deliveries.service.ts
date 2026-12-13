import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DeliveryResult,
  OrderStatus,
  VisitStatus,
  type Delivery,
} from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SanitizedLoggerService } from '../common/logger/sanitized-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateDeliveryRequestDto } from './dto/create-delivery.dto';
import type {
  DeliveryConfirmedResponseDto,
  DeliveryUpdatedRouteStopDto,
} from './dto/delivery-confirmed-response.dto';

interface OrderSnapshot {
  id: string;
  status: OrderStatus;
  updatedAt: Date;
}

interface RouteStopSnapshot {
  id: string;
  visitStatus: VisitStatus;
  visitedAt: Date | null;
}

@Injectable()
export class DeliveriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: SanitizedLoggerService,
  ) {}

  async create(
    dto: CreateDeliveryRequestDto,
    user: AuthenticatedUser,
  ): Promise<DeliveryConfirmedResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const existingDelivery = await tx.delivery.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: {
          order: {
            select: {
              id: true,
              status: true,
              updatedAt: true,
            },
          },
          routeStop: {
            select: {
              id: true,
              visitStatus: true,
              visitedAt: true,
            },
          },
        },
      });

      if (existingDelivery) {
        if (!this.isMatchingReplay(existingDelivery, dto, user.id)) {
          this.logger.warn('Delivery idempotency key mismatch rejected', {
            operation: 'POST /api/deliveries',
            driverId: user.id,
            idempotencyKey: dto.idempotencyKey,
            orderId: dto.orderId,
            code: 'IDEMPOTENCY_KEY_MISMATCH',
          });
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_MISMATCH',
            message:
              'Idempotency key was already used with a different delivery payload',
          });
        }

        this.logger.log('Delivery idempotent replay returned', {
          operation: 'POST /api/deliveries',
          driverId: user.id,
          deliveryId: existingDelivery.id,
          orderId: existingDelivery.orderId,
          idempotencyKey: existingDelivery.idempotencyKey,
          idempotentReplay: true,
        });

        return this.mapConfirmedResponse(
          existingDelivery,
          existingDelivery.order,
          existingDelivery.routeStop,
          true,
        );
      }

      const order = await tx.order.findUnique({
        where: { id: dto.orderId },
      });

      if (!order) {
        this.logger.warn('Delivery rejected: order not found', {
          operation: 'POST /api/deliveries',
          driverId: user.id,
          orderId: dto.orderId,
          idempotencyKey: dto.idempotencyKey,
          code: 'RESOURCE_NOT_FOUND',
        });
        throw new NotFoundException({
          code: 'RESOURCE_NOT_FOUND',
          message: 'Order not found',
        });
      }

      if (order.assignedDriverId !== user.id) {
        this.logger.warn('Delivery rejected: order belongs to another driver', {
          operation: 'POST /api/deliveries',
          driverId: user.id,
          orderId: order.id,
          idempotencyKey: dto.idempotencyKey,
          code: 'AUTH_FORBIDDEN_RESOURCE',
        });
        throw new ForbiddenException({
          code: 'AUTH_FORBIDDEN_RESOURCE',
          message: 'You are not assigned to this order',
        });
      }

      if (order.status !== OrderStatus.PENDIENTE) {
        this.logger.warn('Delivery rejected: order already finalized', {
          operation: 'POST /api/deliveries',
          driverId: user.id,
          orderId: order.id,
          currentStatus: order.status,
          idempotencyKey: dto.idempotencyKey,
          code: 'ORDER_ALREADY_FINALIZED',
        });
        throw new ConflictException({
          code: 'ORDER_ALREADY_FINALIZED',
          message: 'Order has already been finalized',
        });
      }

      let targetRouteStopId: string | null = null;
      if (dto.routeStopId) {
        const routeStop = await tx.routeStop.findUnique({
          where: { id: dto.routeStopId },
          include: {
            route: {
              select: { driverId: true },
            },
          },
        });

        if (!routeStop) {
          this.logger.warn('Delivery rejected: route stop not found', {
            operation: 'POST /api/deliveries',
            driverId: user.id,
            orderId: order.id,
            routeStopId: dto.routeStopId,
            code: 'RESOURCE_NOT_FOUND',
          });
          throw new NotFoundException({
            code: 'RESOURCE_NOT_FOUND',
            message: 'Route stop not found',
          });
        }

        if (routeStop.route.driverId !== user.id) {
          this.logger.warn(
            'Delivery rejected: route stop belongs to another driver',
            {
              operation: 'POST /api/deliveries',
              driverId: user.id,
              orderId: order.id,
              routeStopId: dto.routeStopId,
              code: 'AUTH_FORBIDDEN_RESOURCE',
            },
          );
          throw new ForbiddenException({
            code: 'AUTH_FORBIDDEN_RESOURCE',
            message: 'You do not have access to this route stop',
          });
        }

        targetRouteStopId = routeStop.id;
      } else {
        const associatedStop = await tx.routeStop.findFirst({
          where: {
            orderId: order.id,
            route: { driverId: user.id },
          },
          select: { id: true },
        });
        targetRouteStopId = associatedStop?.id ?? null;
      }

      const delivery = await tx.delivery.create({
        data: {
          idempotencyKey: dto.idempotencyKey,
          orderId: order.id,
          routeStopId: targetRouteStopId,
          driverId: user.id,
          result: dto.result,
          recipientName: dto.recipientName ?? null,
          notes: dto.notes ?? null,
          recordedAt: new Date(dto.recordedAt),
        },
      });

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: dto.result,
        },
      });

      const updatedRouteStop = targetRouteStopId
        ? await tx.routeStop.update({
            where: { id: targetRouteStopId },
            data: {
              visitStatus: VisitStatus.VISITADA,
              visitedAt: delivery.confirmedAt,
            },
          })
        : null;

      this.logger.log('Delivery confirmed and persisted', {
        operation: 'POST /api/deliveries',
        driverId: user.id,
        deliveryId: delivery.id,
        orderId: order.id,
        routeStopId: targetRouteStopId,
        result: delivery.result,
        idempotencyKey: delivery.idempotencyKey,
        idempotentReplay: false,
      });

      return this.mapConfirmedResponse(
        delivery,
        updatedOrder,
        updatedRouteStop,
        false,
      );
    });
  }

  private isMatchingReplay(
    existing: Delivery,
    dto: CreateDeliveryRequestDto,
    driverId: string,
  ): boolean {
    return (
      existing.driverId === driverId &&
      existing.orderId === dto.orderId &&
      existing.result === dto.result &&
      (existing.recipientName ?? null) === (dto.recipientName ?? null) &&
      (existing.notes ?? null) === (dto.notes ?? null)
    );
  }

  private mapConfirmedResponse(
    delivery: Delivery,
    order: OrderSnapshot,
    routeStop: RouteStopSnapshot | null,
    idempotentReplay: boolean,
  ): DeliveryConfirmedResponseDto {
    const mappedRouteStop: DeliveryUpdatedRouteStopDto | null =
      routeStop && routeStop.visitedAt
        ? {
            id: routeStop.id,
            visitStatus: routeStop.visitStatus,
            visitedAt: routeStop.visitedAt.toISOString(),
          }
        : null;

    return {
      idempotentReplay,
      delivery: {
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
      },
      updatedOrder: {
        id: order.id,
        status: order.status as DeliveryResult,
        updatedAt: order.updatedAt.toISOString(),
      },
      updatedRouteStop: mappedRouteStop,
    };
  }
}
