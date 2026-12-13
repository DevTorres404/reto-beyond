import type { OrderRepository } from '../../repositories/OrderRepository';
import type { StoreRepository } from '../../repositories/StoreRepository';
import type { OrderRecord, StoreRecord } from '../../repositories/types';

export interface StoreDetailView {
  store: StoreRecord;
  orders: OrderRecord[];
}

export interface GetStoreDetailUseCaseOptions {
  storeRepository: Pick<StoreRepository, 'getById'>;
  orderRepository: Pick<OrderRepository, 'listByStore'>;
}

/**
 * Local-first use case loading a store and its associated orders from SQLite (RF07, P05).
 */
export class GetStoreDetailUseCase {
  private readonly storeRepository: Pick<StoreRepository, 'getById'>;
  private readonly orderRepository: Pick<OrderRepository, 'listByStore'>;

  constructor(options: GetStoreDetailUseCaseOptions) {
    this.storeRepository = options.storeRepository;
    this.orderRepository = options.orderRepository;
  }

  async execute(ownerUserId: string, storeId: string): Promise<StoreDetailView | null> {
    const store = await this.storeRepository.getById(ownerUserId, storeId);
    if (!store) {
      return null;
    }

    const orders = await this.orderRepository.listByStore(ownerUserId, storeId);
    return { store, orders };
  }
}
