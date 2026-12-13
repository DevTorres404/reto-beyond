import type { AuthRepository } from '../../repositories/AuthRepository';
import type { OrderRepository } from '../../repositories/OrderRepository';
import type { RouteRepository } from '../../repositories/RouteRepository';
import type { LocalUserProfile, OperationalSummary, RouteStatus } from '../../repositories/types';

export interface ActiveRouteSummary {
  id: string;
  code: string;
  name: string;
  routeDate: string;
  status: RouteStatus;
  totalStops: number;
  visitedStops: number;
}

export interface OperationalSummaryView {
  profile: LocalUserProfile | null;
  summary: OperationalSummary;
  activeRoute: ActiveRouteSummary | null;
}

export interface GetOperationalSummaryUseCaseOptions {
  authRepository: Pick<AuthRepository, 'getLocalProfile'>;
  orderRepository: Pick<OrderRepository, 'getOperationalSummary'>;
  routeRepository: Pick<RouteRepository, 'getCurrentRoute'>;
}

/**
 * Local-first use case aggregating the driver's profile, order counts by status,
 * and active route progress directly from SQLite (RF07, P05).
 */
export class GetOperationalSummaryUseCase {
  private readonly authRepository: Pick<AuthRepository, 'getLocalProfile'>;
  private readonly orderRepository: Pick<OrderRepository, 'getOperationalSummary'>;
  private readonly routeRepository: Pick<RouteRepository, 'getCurrentRoute'>;

  constructor(options: GetOperationalSummaryUseCaseOptions) {
    this.authRepository = options.authRepository;
    this.orderRepository = options.orderRepository;
    this.routeRepository = options.routeRepository;
  }

  async execute(ownerUserId: string): Promise<OperationalSummaryView> {
    const [profile, summary, currentRoute] = await Promise.all([
      this.authRepository.getLocalProfile(ownerUserId),
      this.orderRepository.getOperationalSummary(ownerUserId),
      this.routeRepository.getCurrentRoute(ownerUserId)
    ]);

    const activeRoute: ActiveRouteSummary | null = currentRoute
      ? {
          id: currentRoute.id,
          code: currentRoute.code,
          name: currentRoute.name,
          routeDate: currentRoute.routeDate,
          status: currentRoute.status,
          totalStops: currentRoute.stops.length,
          visitedStops: currentRoute.stops.filter((stop) => stop.visitStatus === 'VISITADA').length
        }
      : null;

    return {
      profile,
      summary,
      activeRoute
    };
  }
}
