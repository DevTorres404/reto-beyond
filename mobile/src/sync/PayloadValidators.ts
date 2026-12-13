import { MalformedPayloadError } from '../services/http/HttpErrors';
import type {
  AuthenticatedUserDto,
  CurrentRouteResponseDto,
  DeliveryConfirmedResponseDto,
  DeliveryResult,
  OrderDeliveryResponseDto,
  OrderItemResponseDto,
  OrderResponseDto,
  OrderStatus,
  OrderStoreSummaryDto,
  ProductResponseDto,
  RecordStatus,
  Role,
  RouteStatus,
  RouteStopOrderSummaryDto,
  RouteStopResponseDto,
  RouteStopStoreSummaryDto,
  StoreResponseDto,
  VisitStatus
} from '../repositories/types';

const ROLES: ReadonlySet<string> = new Set<Role>(['REPARTIDOR', 'ADMINISTRADOR']);
const RECORD_STATUSES: ReadonlySet<string> = new Set<RecordStatus>(['ACTIVO', 'INACTIVO']);
const ORDER_STATUSES: ReadonlySet<string> = new Set<OrderStatus>([
  'PENDIENTE',
  'ENTREGADO',
  'NO_ENTREGADO',
  'INCIDENCIA'
]);
const ROUTE_STATUSES: ReadonlySet<string> = new Set<RouteStatus>([
  'PLANIFICADA',
  'EN_PROGRESO',
  'COMPLETADA'
]);
const VISIT_STATUSES: ReadonlySet<string> = new Set<VisitStatus>([
  'PENDIENTE',
  'VISITADA',
  'OMITIDA'
]);
const DELIVERY_RESULTS: ReadonlySet<string> = new Set<DeliveryResult>([
  'ENTREGADO',
  'NO_ENTREGADO',
  'INCIDENCIA'
]);

function assertRecord(value: unknown, context: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new MalformedPayloadError(`Expected object for ${context}`);
  }
  return value as Record<string, unknown>;
}

function assertNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new MalformedPayloadError(`Expected non-empty string for ${field}`);
  }
  return value;
}

function assertString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new MalformedPayloadError(`Expected string for ${field}`);
  }
  return value;
}

function assertNullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new MalformedPayloadError(`Expected nullable string for ${field}`);
  }
  return value;
}

function assertFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new MalformedPayloadError(`Expected finite number for ${field}`);
  }
  return value;
}

function assertEnum<T extends string>(value: unknown, allowed: ReadonlySet<string>, field: string): T {
  if (typeof value !== 'string' || !allowed.has(value)) {
    throw new MalformedPayloadError(`Invalid enum value for ${field}`);
  }
  return value as T;
}

export function validateAuthenticatedUser(payload: unknown): AuthenticatedUserDto {
  const obj = assertRecord(payload, '/api/auth/me');
  return {
    id: assertNonEmptyString(obj.id, 'user.id'),
    email: assertNonEmptyString(obj.email, 'user.email'),
    fullName: assertNonEmptyString(obj.fullName, 'user.fullName'),
    phone: assertNullableString(obj.phone, 'user.phone'),
    role: assertEnum<Role>(obj.role, ROLES, 'user.role')
  };
}

export function validateStoresPayload(payload: unknown): StoreResponseDto[] {
  if (!Array.isArray(payload)) {
    throw new MalformedPayloadError('Expected array for /api/stores');
  }
  return payload.map((item, idx) => {
    const obj = assertRecord(item, `stores[${idx}]`);
    return {
      id: assertNonEmptyString(obj.id, `stores[${idx}].id`),
      code: assertNonEmptyString(obj.code, `stores[${idx}].code`),
      name: assertNonEmptyString(obj.name, `stores[${idx}].name`),
      address: assertNonEmptyString(obj.address, `stores[${idx}].address`),
      reference: assertNullableString(obj.reference, `stores[${idx}].reference`),
      contactName: assertNonEmptyString(obj.contactName, `stores[${idx}].contactName`),
      contactPhone: assertNonEmptyString(obj.contactPhone, `stores[${idx}].contactPhone`),
      zone: assertNonEmptyString(obj.zone, `stores[${idx}].zone`),
      status: assertEnum<RecordStatus>(obj.status, RECORD_STATUSES, `stores[${idx}].status`),
      updatedAt: assertNonEmptyString(obj.updatedAt, `stores[${idx}].updatedAt`)
    };
  });
}

export function validateProductsPayload(payload: unknown): ProductResponseDto[] {
  if (!Array.isArray(payload)) {
    throw new MalformedPayloadError('Expected array for /api/products');
  }
  return payload.map((item, idx) => {
    const obj = assertRecord(item, `products[${idx}]`);
    return {
      id: assertNonEmptyString(obj.id, `products[${idx}].id`),
      sku: assertNonEmptyString(obj.sku, `products[${idx}].sku`),
      name: assertNonEmptyString(obj.name, `products[${idx}].name`),
      description: assertString(obj.description, `products[${idx}].description`),
      unit: assertNonEmptyString(obj.unit, `products[${idx}].unit`),
      unitPrice: assertFiniteNumber(obj.unitPrice, `products[${idx}].unitPrice`),
      status: assertEnum<RecordStatus>(obj.status, RECORD_STATUSES, `products[${idx}].status`),
      updatedAt: assertNonEmptyString(obj.updatedAt, `products[${idx}].updatedAt`)
    };
  });
}

function validateOrderStoreSummary(payload: unknown, context: string): OrderStoreSummaryDto {
  const obj = assertRecord(payload, context);
  return {
    id: assertNonEmptyString(obj.id, `${context}.id`),
    code: assertNonEmptyString(obj.code, `${context}.code`),
    name: assertNonEmptyString(obj.name, `${context}.name`),
    address: assertNonEmptyString(obj.address, `${context}.address`),
    zone: assertNonEmptyString(obj.zone, `${context}.zone`),
    contactName: assertNonEmptyString(obj.contactName, `${context}.contactName`),
    contactPhone: assertNonEmptyString(obj.contactPhone, `${context}.contactPhone`)
  };
}

function validateOrderItem(payload: unknown, context: string): OrderItemResponseDto {
  const obj = assertRecord(payload, context);
  return {
    id: assertNonEmptyString(obj.id, `${context}.id`),
    orderId: assertNonEmptyString(obj.orderId, `${context}.orderId`),
    productId: assertNonEmptyString(obj.productId, `${context}.productId`),
    productSku: assertNonEmptyString(obj.productSku, `${context}.productSku`),
    productName: assertNonEmptyString(obj.productName, `${context}.productName`),
    productUnit: assertNonEmptyString(obj.productUnit, `${context}.productUnit`),
    quantity: assertFiniteNumber(obj.quantity, `${context}.quantity`),
    unitPrice: assertFiniteNumber(obj.unitPrice, `${context}.unitPrice`),
    lineSubtotal: assertFiniteNumber(obj.lineSubtotal, `${context}.lineSubtotal`)
  };
}

function validateOrderDelivery(payload: unknown, context: string): OrderDeliveryResponseDto {
  const obj = assertRecord(payload, context);
  return {
    id: assertNonEmptyString(obj.id, `${context}.id`),
    idempotencyKey: assertNonEmptyString(obj.idempotencyKey, `${context}.idempotencyKey`),
    orderId: assertNonEmptyString(obj.orderId, `${context}.orderId`),
    routeStopId: assertNullableString(obj.routeStopId, `${context}.routeStopId`),
    driverId: assertNonEmptyString(obj.driverId, `${context}.driverId`),
    result: assertEnum<DeliveryResult>(obj.result, DELIVERY_RESULTS, `${context}.result`),
    recipientName: assertNullableString(obj.recipientName, `${context}.recipientName`),
    notes: assertNullableString(obj.notes, `${context}.notes`),
    recordedAt: assertNonEmptyString(obj.recordedAt, `${context}.recordedAt`),
    confirmedAt: assertNonEmptyString(obj.confirmedAt, `${context}.confirmedAt`)
  };
}

export function validateOrdersPayload(payload: unknown): OrderResponseDto[] {
  if (!Array.isArray(payload)) {
    throw new MalformedPayloadError('Expected array for /api/orders/assigned');
  }
  return payload.map((item, idx) => {
    const obj = assertRecord(item, `orders[${idx}]`);
    if (!Array.isArray(obj.items)) {
      throw new MalformedPayloadError(`Expected array for orders[${idx}].items`);
    }
    if (!Array.isArray(obj.deliveries)) {
      throw new MalformedPayloadError(`Expected array for orders[${idx}].deliveries`);
    }

    return {
      id: assertNonEmptyString(obj.id, `orders[${idx}].id`),
      orderNumber: assertNonEmptyString(obj.orderNumber, `orders[${idx}].orderNumber`),
      storeId: assertNonEmptyString(obj.storeId, `orders[${idx}].storeId`),
      assignedDriverId: assertNonEmptyString(obj.assignedDriverId, `orders[${idx}].assignedDriverId`),
      scheduledDate: assertNonEmptyString(obj.scheduledDate, `orders[${idx}].scheduledDate`),
      status: assertEnum<OrderStatus>(obj.status, ORDER_STATUSES, `orders[${idx}].status`),
      totalAmount: assertFiniteNumber(obj.totalAmount, `orders[${idx}].totalAmount`),
      notes: assertNullableString(obj.notes, `orders[${idx}].notes`),
      updatedAt: assertNonEmptyString(obj.updatedAt, `orders[${idx}].updatedAt`),
      store: validateOrderStoreSummary(obj.store, `orders[${idx}].store`),
      items: obj.items.map((line, lineIdx) =>
        validateOrderItem(line, `orders[${idx}].items[${lineIdx}]`)
      ),
      deliveries: obj.deliveries.map((deliv, delivIdx) =>
        validateOrderDelivery(deliv, `orders[${idx}].deliveries[${delivIdx}]`)
      )
    };
  });
}

function validateRouteStopStore(payload: unknown, context: string): RouteStopStoreSummaryDto {
  const obj = assertRecord(payload, context);
  return {
    id: assertNonEmptyString(obj.id, `${context}.id`),
    code: assertNonEmptyString(obj.code, `${context}.code`),
    name: assertNonEmptyString(obj.name, `${context}.name`),
    address: assertNonEmptyString(obj.address, `${context}.address`),
    zone: assertNonEmptyString(obj.zone, `${context}.zone`)
  };
}

function validateRouteStopOrder(payload: unknown, context: string): RouteStopOrderSummaryDto | null {
  if (payload === null || payload === undefined) {
    return null;
  }
  const obj = assertRecord(payload, context);
  return {
    id: assertNonEmptyString(obj.id, `${context}.id`),
    orderNumber: assertNonEmptyString(obj.orderNumber, `${context}.orderNumber`),
    status: assertEnum<OrderStatus>(obj.status, ORDER_STATUSES, `${context}.status`)
  };
}

function validateRouteStop(payload: unknown, context: string): RouteStopResponseDto {
  const obj = assertRecord(payload, context);
  return {
    id: assertNonEmptyString(obj.id, `${context}.id`),
    routeId: assertNonEmptyString(obj.routeId, `${context}.routeId`),
    storeId: assertNonEmptyString(obj.storeId, `${context}.storeId`),
    orderId: assertNullableString(obj.orderId, `${context}.orderId`),
    stopOrder: assertFiniteNumber(obj.stopOrder, `${context}.stopOrder`),
    visitStatus: assertEnum<VisitStatus>(obj.visitStatus, VISIT_STATUSES, `${context}.visitStatus`),
    visitNotes: assertNullableString(obj.visitNotes, `${context}.visitNotes`),
    visitedAt: assertNullableString(obj.visitedAt, `${context}.visitedAt`),
    updatedAt: assertNonEmptyString(obj.updatedAt, `${context}.updatedAt`),
    store: validateRouteStopStore(obj.store, `${context}.store`),
    order: validateRouteStopOrder(obj.order, `${context}.order`)
  };
}

export function validateCurrentRoutePayload(payload: unknown): CurrentRouteResponseDto | null {
  if (payload === null || payload === undefined) {
    return null;
  }
  const obj = assertRecord(payload, '/api/routes/current');
  if (!Array.isArray(obj.stops)) {
    throw new MalformedPayloadError('Expected array for route.stops');
  }
  return {
    id: assertNonEmptyString(obj.id, 'route.id'),
    code: assertNonEmptyString(obj.code, 'route.code'),
    name: assertNonEmptyString(obj.name, 'route.name'),
    driverId: assertNonEmptyString(obj.driverId, 'route.driverId'),
    routeDate: assertNonEmptyString(obj.routeDate, 'route.routeDate'),
    status: assertEnum<RouteStatus>(obj.status, ROUTE_STATUSES, 'route.status'),
    updatedAt: assertNonEmptyString(obj.updatedAt, 'route.updatedAt'),
    stops: obj.stops.map((stop, idx) => validateRouteStop(stop, `route.stops[${idx}]`))
  };
}

export function validateDeliveryConfirmedResponse(payload: unknown): DeliveryConfirmedResponseDto {
  const obj = assertRecord(payload, '/api/deliveries response');
  if (typeof obj.idempotentReplay !== 'boolean') {
    throw new MalformedPayloadError('Expected boolean for deliveryResponse.idempotentReplay');
  }

  const updatedOrderObj = assertRecord(obj.updatedOrder, 'deliveryResponse.updatedOrder');
  let updatedRouteStop: DeliveryConfirmedResponseDto['updatedRouteStop'] = null;
  if (obj.updatedRouteStop !== null && obj.updatedRouteStop !== undefined) {
    const stopObj = assertRecord(obj.updatedRouteStop, 'deliveryResponse.updatedRouteStop');
    updatedRouteStop = {
      id: assertNonEmptyString(stopObj.id, 'deliveryResponse.updatedRouteStop.id'),
      visitStatus: assertEnum<VisitStatus>(
        stopObj.visitStatus,
        VISIT_STATUSES,
        'deliveryResponse.updatedRouteStop.visitStatus'
      ),
      visitedAt: assertNonEmptyString(
        stopObj.visitedAt,
        'deliveryResponse.updatedRouteStop.visitedAt'
      )
    };
  }

  return {
    idempotentReplay: obj.idempotentReplay,
    delivery: validateOrderDelivery(obj.delivery, 'deliveryResponse.delivery'),
    updatedOrder: {
      id: assertNonEmptyString(updatedOrderObj.id, 'deliveryResponse.updatedOrder.id'),
      status: assertEnum<DeliveryResult>(
        updatedOrderObj.status,
        DELIVERY_RESULTS,
        'deliveryResponse.updatedOrder.status'
      ),
      updatedAt: assertNonEmptyString(
        updatedOrderObj.updatedAt,
        'deliveryResponse.updatedOrder.updatedAt'
      )
    },
    updatedRouteStop
  };
}
