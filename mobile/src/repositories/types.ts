export type Role = 'REPARTIDOR' | 'ADMINISTRADOR';
export type RecordStatus = 'ACTIVO' | 'INACTIVO';
export type OrderStatus = 'PENDIENTE' | 'ENTREGADO' | 'NO_ENTREGADO' | 'INCIDENCIA';
export type RouteStatus = 'PLANIFICADA' | 'EN_PROGRESO' | 'COMPLETADA';
export type VisitStatus = 'PENDIENTE' | 'VISITADA' | 'OMITIDA';
export type DeliveryResult = 'ENTREGADO' | 'NO_ENTREGADO' | 'INCIDENCIA';
export type SyncOrigin = 'SERVER_CONFIRMED' | 'LOCAL_PENDING';
export type SyncMetadataStatus = 'IDLE' | 'SUCCESS' | 'ERROR';

export interface AuthenticatedUserDto {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface LoginResponseDto {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  user: AuthenticatedUserDto;
}

export interface LogoutResponseDto {
  message: string;
}

export interface LocalUserProfile {
  userId: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  updatedAt: string;
}

export interface StoreResponseDto {
  id: string;
  code: string;
  name: string;
  address: string;
  reference: string | null;
  contactName: string;
  contactPhone: string;
  zone: string;
  status: RecordStatus;
  updatedAt: string;
}

export interface StoreRecord extends StoreResponseDto {
  ownerUserId: string;
}

export interface ProductResponseDto {
  id: string;
  sku: string;
  name: string;
  description: string;
  unit: string;
  unitPrice: number;
  status: RecordStatus;
  updatedAt: string;
}

export interface ProductRecord extends ProductResponseDto {
  ownerUserId: string;
}

export interface OrderStoreSummaryDto {
  id: string;
  code: string;
  name: string;
  address: string;
  zone: string;
  contactName: string;
  contactPhone: string;
}

export interface OrderItemResponseDto {
  id: string;
  orderId: string;
  productId: string;
  productSku: string;
  productName: string;
  productUnit: string;
  quantity: number;
  unitPrice: number;
  lineSubtotal: number;
}

export interface OrderDeliveryResponseDto {
  id: string;
  idempotencyKey: string;
  orderId: string;
  routeStopId: string | null;
  driverId: string;
  result: DeliveryResult;
  recipientName: string | null;
  notes: string | null;
  recordedAt: string;
  confirmedAt: string;
}

export interface OrderResponseDto {
  id: string;
  orderNumber: string;
  storeId: string;
  assignedDriverId: string;
  scheduledDate: string;
  status: OrderStatus;
  totalAmount: number;
  notes: string | null;
  updatedAt: string;
  store: OrderStoreSummaryDto;
  items: OrderItemResponseDto[];
  deliveries: OrderDeliveryResponseDto[];
}

export interface OrderRecord {
  id: string;
  ownerUserId: string;
  orderNumber: string;
  storeId: string;
  storeName: string;
  scheduledDate: string;
  status: OrderStatus;
  totalAmount: number;
  notes: string | null;
  syncOrigin: SyncOrigin;
  updatedAt: string;
}

export interface OrderItemRecord {
  id: string;
  ownerUserId: string;
  orderId: string;
  productId: string;
  productSku: string;
  productName: string;
  productUnit: string;
  quantity: number;
  unitPrice: number;
  lineSubtotal: number;
}

export interface DeliveryRecord {
  id: string;
  ownerUserId: string;
  idempotencyKey: string;
  orderId: string;
  routeStopId: string | null;
  result: DeliveryResult;
  recipientName: string | null;
  notes: string | null;
  recordedAt: string;
  confirmedAt: string;
}

export interface OrderDetail extends OrderRecord {
  store: StoreRecord | null;
  items: OrderItemRecord[];
  deliveries: DeliveryRecord[];
}

export interface OperationalSummary {
  totalOrders: number;
  pendingCount: number;
  deliveredCount: number;
  notDeliveredCount: number;
  incidentCount: number;
}

export interface RouteStopStoreSummaryDto {
  id: string;
  code: string;
  name: string;
  address: string;
  zone: string;
}

export interface RouteStopOrderSummaryDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
}

export interface RouteStopResponseDto {
  id: string;
  routeId: string;
  storeId: string;
  orderId: string | null;
  stopOrder: number;
  visitStatus: VisitStatus;
  visitNotes: string | null;
  visitedAt: string | null;
  updatedAt: string;
  store: RouteStopStoreSummaryDto;
  order: RouteStopOrderSummaryDto | null;
}

export interface CurrentRouteResponseDto {
  id: string;
  code: string;
  name: string;
  driverId: string;
  routeDate: string;
  status: RouteStatus;
  updatedAt: string;
  stops: RouteStopResponseDto[];
}

export interface RouteStopRecord {
  id: string;
  ownerUserId: string;
  routeId: string;
  storeId: string;
  storeName: string;
  storeAddress: string;
  orderId: string | null;
  orderNumber: string | null;
  orderStatus: OrderStatus | null;
  stopOrder: number;
  visitStatus: VisitStatus;
  visitNotes: string | null;
  visitedAt: string | null;
  updatedAt: string;
}

export interface RouteWithStops {
  id: string;
  ownerUserId: string;
  code: string;
  name: string;
  routeDate: string;
  status: RouteStatus;
  updatedAt: string;
  stops: RouteStopRecord[];
}

export interface CreateDeliveryInput {
  orderId: string;
  routeStopId?: string | null;
  result: DeliveryResult;
  recipientName?: string | null;
  notes?: string | null;
  recordedAt?: string;
  idempotencyKey?: string;
}

export interface CreateDeliveryRequestDto {
  idempotencyKey: string;
  orderId: string;
  routeStopId?: string;
  result: DeliveryResult;
  recipientName?: string;
  notes?: string;
  recordedAt: string;
}

export interface DeliveryConfirmedResponseDto {
  idempotentReplay: boolean;
  delivery: OrderDeliveryResponseDto;
  updatedOrder: {
    id: string;
    status: DeliveryResult;
    updatedAt: string;
  };
  updatedRouteStop: {
    id: string;
    visitStatus: VisitStatus;
    visitedAt: string;
  } | null;
}

export interface SyncMetadataRecord {
  ownerUserId: string;
  scope: string;
  lastSyncAt: string | null;
  lastAttemptAt: string | null;
  lastStatus: SyncMetadataStatus;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
}
