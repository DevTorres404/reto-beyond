import type { OrderRepository } from '../../repositories/OrderRepository';
import type { OrderDetail } from '../../repositories/types';

export interface GetOrderDetailUseCaseOptions {
  orderRepository: Pick<OrderRepository, 'getById'>;
}

/**
 * Local-first use case loading full order detail (store, items, deliveries) from SQLite (RF07, P05).
 */
export class GetOrderDetailUseCase {
  private readonly orderRepository: Pick<OrderRepository, 'getById'>;

  constructor(options: GetOrderDetailUseCaseOptions) {
    this.orderRepository = options.orderRepository;
  }

  execute(ownerUserId: string, orderId: string): Promise<OrderDetail | null> {
    return this.orderRepository.getById(ownerUserId, orderId);
  }
}
