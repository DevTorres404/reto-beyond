import type { DeliveryRepository } from '../../repositories/DeliveryRepository';
import type {
  CreateDeliveryInput,
  DeliveryConfirmedResponseDto
} from '../../repositories/types';

export interface ConfirmDeliveryUseCaseOptions {
  deliveryRepository: Pick<DeliveryRepository, 'confirmDelivery'>;
}

/**
 * Confirms an order delivery strictly against the backend via DeliveryRepository (RF11, P06).
 * Preserves the 1:1 idempotencyKey <-> client_operation_id contract and rejects offline writes.
 */
export class ConfirmDeliveryUseCase {
  private readonly deliveryRepository: Pick<DeliveryRepository, 'confirmDelivery'>;

  constructor(options: ConfirmDeliveryUseCaseOptions) {
    this.deliveryRepository = options.deliveryRepository;
  }

  execute(
    ownerUserId: string,
    input: CreateDeliveryInput
  ): Promise<DeliveryConfirmedResponseDto> {
    return this.deliveryRepository.confirmDelivery(ownerUserId, input);
  }
}
