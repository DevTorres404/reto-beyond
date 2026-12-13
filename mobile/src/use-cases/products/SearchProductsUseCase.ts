import type { ProductRepository } from '../../repositories/ProductRepository';
import type { ProductRecord } from '../../repositories/types';

export interface SearchProductsUseCaseOptions {
  productRepository: Pick<ProductRepository, 'search'>;
}

/**
 * Local-first use case searching products in SQLite by SKU or name (RF07, P05).
 */
export class SearchProductsUseCase {
  private readonly productRepository: Pick<ProductRepository, 'search'>;

  constructor(options: SearchProductsUseCaseOptions) {
    this.productRepository = options.productRepository;
  }

  execute(ownerUserId: string, query: string): Promise<ProductRecord[]> {
    return this.productRepository.search(ownerUserId, query);
  }
}
