import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  DeliveryResult,
  OrderStatus,
  Role,
  VisitStatus,
} from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SanitizedLoggerService } from '../common/logger/sanitized-logger.service';
import type { PrismaService } from '../prisma/prisma.service';
import { DeliveriesService } from './deliveries.service';
import type { CreateDeliveryRequestDto } from './dto/create-delivery.dto';

describe('DeliveriesService', () => {
  const driverA: AuthenticatedUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'carlos.mendoza@rutastock.local',
    fullName: 'Carlos Mendoza',
    phone: '+51 987 654 321',
    role: Role.REPARTIDOR,
  };

  const driverBId = '22222222-2222-4222-8222-222222222222';
  const orderId = '66666666-6666-4666-8666-666666666661';
  const otherOrderId = '66666666-6666-4666-8666-666666666662';
  const routeStopId = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  const idempotencyKey = '99999999-9999-4999-8999-999999999991';
  const deliveryId = '88888888-8888-4888-8888-888888888881';

  const recordedAtIso = '2026-03-10T15:00:00.000Z';
  const confirmedAt = new Date('2026-03-10T15:00:05.000Z');
  const updatedAt = new Date('2026-03-10T15:00:05.000Z');

  let txMock: {
    delivery: {
      findUnique: jest.Mock;
      create: jest.Mock;
    };
    order: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    routeStop: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
  };

  let prismaMock: {
    $transaction: jest.Mock;
  };

  let loggerMock: {
    log: jest.Mock;
    warn: jest.Mock;
    error: jest.Mock;
  };

  let service: DeliveriesService;

  const baseDto: CreateDeliveryRequestDto = {
    idempotencyKey,
    orderId,
    routeStopId,
    result: DeliveryResult.ENTREGADO,
    recipientName: 'Maria Quispe',
    notes: 'Delivered at front desk',
    recordedAt: recordedAtIso,
  };

  beforeEach(() => {
    txMock = {
      delivery: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      routeStop: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };

    prismaMock = {
      $transaction: jest.fn(
        async <T>(callback: (tx: typeof txMock) => Promise<T>): Promise<T> =>
          callback(txMock),
      ),
    };

    loggerMock = {
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    service = new DeliveriesService(
      prismaMock as unknown as PrismaService,
      loggerMock as unknown as SanitizedLoggerService,
    );
  });

  it('creates delivery, updates order status and route stop inside $transaction with idempotentReplay false', async () => {
    txMock.delivery.findUnique.mockResolvedValue(null);
    txMock.order.findUnique.mockResolvedValue({
      id: orderId,
      assignedDriverId: driverA.id,
      status: OrderStatus.PENDIENTE,
      updatedAt,
    });
    txMock.routeStop.findUnique.mockResolvedValue({
      id: routeStopId,
      orderId,
      visitStatus: VisitStatus.PENDIENTE,
      visitedAt: null,
      route: { driverId: driverA.id },
    });
    txMock.delivery.create.mockResolvedValue({
      id: deliveryId,
      idempotencyKey,
      orderId,
      routeStopId,
      driverId: driverA.id,
      result: DeliveryResult.ENTREGADO,
      recipientName: 'Maria Quispe',
      notes: 'Delivered at front desk',
      recordedAt: new Date(recordedAtIso),
      confirmedAt,
    });
    txMock.order.update.mockResolvedValue({
      id: orderId,
      status: OrderStatus.ENTREGADO,
      updatedAt,
    });
    txMock.routeStop.update.mockResolvedValue({
      id: routeStopId,
      visitStatus: VisitStatus.VISITADA,
      visitedAt: confirmedAt,
    });

    const result = await service.create(baseDto, driverA);

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(txMock.delivery.create).toHaveBeenCalledWith({
      data: {
        idempotencyKey,
        orderId,
        routeStopId,
        driverId: driverA.id,
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Maria Quispe',
        notes: 'Delivered at front desk',
        recordedAt: new Date(recordedAtIso),
      },
    });
    expect(txMock.order.update).toHaveBeenCalledWith({
      where: { id: orderId },
      data: { status: OrderStatus.ENTREGADO },
    });
    expect(txMock.routeStop.update).toHaveBeenCalledWith({
      where: { id: routeStopId },
      data: {
        visitStatus: VisitStatus.VISITADA,
        visitedAt: confirmedAt,
      },
    });
    expect(result).toEqual({
      idempotentReplay: false,
      delivery: {
        id: deliveryId,
        idempotencyKey,
        orderId,
        routeStopId,
        driverId: driverA.id,
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Maria Quispe',
        notes: 'Delivered at front desk',
        recordedAt: recordedAtIso,
        confirmedAt: confirmedAt.toISOString(),
      },
      updatedOrder: {
        id: orderId,
        status: OrderStatus.ENTREGADO,
        updatedAt: updatedAt.toISOString(),
      },
      updatedRouteStop: {
        id: routeStopId,
        visitStatus: VisitStatus.VISITADA,
        visitedAt: confirmedAt.toISOString(),
      },
    });
    expect(loggerMock.log).toHaveBeenCalled();
  });

  it('returns idempotentReplay true without creating duplicate delivery when idempotencyKey and payload match', async () => {
    txMock.delivery.findUnique.mockResolvedValue({
      id: deliveryId,
      idempotencyKey,
      orderId,
      routeStopId,
      driverId: driverA.id,
      result: DeliveryResult.ENTREGADO,
      recipientName: 'Maria Quispe',
      notes: 'Delivered at front desk',
      recordedAt: new Date(recordedAtIso),
      confirmedAt,
      order: {
        id: orderId,
        status: OrderStatus.ENTREGADO,
        updatedAt,
      },
      routeStop: {
        id: routeStopId,
        visitStatus: VisitStatus.VISITADA,
        visitedAt: confirmedAt,
      },
    });

    const result = await service.create(baseDto, driverA);

    expect(result.idempotentReplay).toBe(true);
    expect(result.delivery.id).toBe(deliveryId);
    expect(result.updatedOrder.status).toBe(OrderStatus.ENTREGADO);
    expect(result.updatedRouteStop).toEqual({
      id: routeStopId,
      visitStatus: VisitStatus.VISITADA,
      visitedAt: confirmedAt.toISOString(),
    });
    expect(txMock.delivery.create).not.toHaveBeenCalled();
    expect(txMock.order.update).not.toHaveBeenCalled();
    expect(txMock.routeStop.update).not.toHaveBeenCalled();
    expect(loggerMock.log).toHaveBeenCalled();
  });

  it.each([
    ['different orderId', { orderId: otherOrderId }],
    ['different result', { result: DeliveryResult.INCIDENCIA }],
    ['different recipientName', { recipientName: 'Another Person' }],
    ['different notes', { notes: 'Different notes' }],
  ])(
    'throws 409 IDEMPOTENCY_KEY_MISMATCH when replaying key with %s',
    async (_label, override) => {
      txMock.delivery.findUnique.mockResolvedValue({
        id: deliveryId,
        idempotencyKey,
        orderId,
        routeStopId,
        driverId: driverA.id,
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Maria Quispe',
        notes: 'Delivered at front desk',
        recordedAt: new Date(recordedAtIso),
        confirmedAt,
        order: {
          id: orderId,
          status: OrderStatus.ENTREGADO,
          updatedAt,
        },
        routeStop: null,
      });

      const mismatchedDto: CreateDeliveryRequestDto = {
        ...baseDto,
        ...override,
      };

      await expect(service.create(mismatchedDto, driverA)).rejects.toThrow(
        ConflictException,
      );

      try {
        await service.create(mismatchedDto, driverA);
      } catch (error) {
        expect(error).toBeInstanceOf(ConflictException);
        expect((error as ConflictException).getResponse()).toMatchObject({
          code: 'IDEMPOTENCY_KEY_MISMATCH',
        });
      }

      expect(txMock.delivery.create).not.toHaveBeenCalled();
      expect(loggerMock.warn).toHaveBeenCalled();
    },
  );

  it('throws 409 ORDER_ALREADY_FINALIZED when order is not PENDIENTE', async () => {
    txMock.delivery.findUnique.mockResolvedValue(null);
    txMock.order.findUnique.mockResolvedValue({
      id: orderId,
      assignedDriverId: driverA.id,
      status: OrderStatus.ENTREGADO,
      updatedAt,
    });

    await expect(service.create(baseDto, driverA)).rejects.toThrow(
      ConflictException,
    );

    try {
      await service.create(baseDto, driverA);
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'ORDER_ALREADY_FINALIZED',
      });
    }

    expect(txMock.delivery.create).not.toHaveBeenCalled();
    expect(loggerMock.warn).toHaveBeenCalled();
  });

  it('throws 403 AUTH_FORBIDDEN_RESOURCE when order belongs to another driver', async () => {
    txMock.delivery.findUnique.mockResolvedValue(null);
    txMock.order.findUnique.mockResolvedValue({
      id: orderId,
      assignedDriverId: driverBId,
      status: OrderStatus.PENDIENTE,
      updatedAt,
    });

    await expect(service.create(baseDto, driverA)).rejects.toThrow(
      ForbiddenException,
    );

    try {
      await service.create(baseDto, driverA);
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: 'AUTH_FORBIDDEN_RESOURCE',
      });
    }

    expect(txMock.delivery.create).not.toHaveBeenCalled();
    expect(loggerMock.warn).toHaveBeenCalled();
  });

  it('throws 404 RESOURCE_NOT_FOUND when order does not exist', async () => {
    txMock.delivery.findUnique.mockResolvedValue(null);
    txMock.order.findUnique.mockResolvedValue(null);

    await expect(service.create(baseDto, driverA)).rejects.toThrow(
      NotFoundException,
    );

    try {
      await service.create(baseDto, driverA);
    } catch (error) {
      expect(error).toBeInstanceOf(NotFoundException);
      expect((error as NotFoundException).getResponse()).toMatchObject({
        code: 'RESOURCE_NOT_FOUND',
      });
    }

    expect(txMock.delivery.create).not.toHaveBeenCalled();
    expect(loggerMock.warn).toHaveBeenCalled();
  });
});
