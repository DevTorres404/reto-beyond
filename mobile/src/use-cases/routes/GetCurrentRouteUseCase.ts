import type { RouteRepository } from '../../repositories/RouteRepository';
import type { RouteWithStops } from '../../repositories/types';

export interface GetCurrentRouteUseCaseOptions {
  routeRepository: Pick<RouteRepository, 'getCurrentRoute'>;
}

/**
 * Local-first use case returning the active driver's route with stops sorted
 * strictly by stopOrder ASC from SQLite (RF07, P05).
 */
export class GetCurrentRouteUseCase {
  private readonly routeRepository: Pick<RouteRepository, 'getCurrentRoute'>;

  constructor(options: GetCurrentRouteUseCaseOptions) {
    this.routeRepository = options.routeRepository;
  }

  async execute(ownerUserId: string): Promise<RouteWithStops | null> {
    const route = await this.routeRepository.getCurrentRoute(ownerUserId);
    if (!route) {
      return null;
    }

    return {
      ...route,
      stops: [...route.stops].sort((a, b) => a.stopOrder - b.stopOrder)
    };
  }
}
