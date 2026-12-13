import type { OrderRepository } from '../../repositories/OrderRepository';
import type { OrderRecord, OrderStatus } from '../../repositories/types';

export interface ListAssignedOrdersUseCaseOptions {
  orderRepository: Pick<OrderRepository, 'listAssigned'>;
}

/**
 * Local-first use case listing assigned orders from SQLite with optional status filter (RF07, P05).
 */
export class ListAssignedOrdersUseCase {
  private readonly orderRepository: Pick<OrderRepository, 'listAssigned'>;

  constructor(options: ListAssignedOrdersUseCaseOptions) {
    this.orderRepository = options.orderRepository;
  }

  execute(ownerUserId: string, status?: OrderStatus | 'TODOS'): Promise<OrderRecord[]> {
    return this.orderRepository.listAssigned(ownerUserId, status);
  }
}
