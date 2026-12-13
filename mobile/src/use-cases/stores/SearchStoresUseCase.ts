import type { StoreRepository } from '../../repositories/StoreRepository';
import type { StoreRecord } from '../../repositories/types';

export interface SearchStoresUseCaseOptions {
  storeRepository: Pick<StoreRepository, 'search'>;
}

/**
 * Local-first use case searching stores in SQLite by name, code, or zone (RF07, P05).
 */
export class SearchStoresUseCase {
  private readonly storeRepository: Pick<StoreRepository, 'search'>;

  constructor(options: SearchStoresUseCaseOptions) {
    this.storeRepository = options.storeRepository;
  }

  execute(ownerUserId: string, query: string): Promise<StoreRecord[]> {
    return this.storeRepository.search(ownerUserId, query);
  }
}
