import type {
  DeliveryRepository,
  DeliverySubmissionResult
} from '../../repositories/DeliveryRepository';
import type {
  CreateDeliveryInput,
  DeliveryConfirmedResponseDto
} from '../../repositories/types';

export interface ConfirmDeliveryUseCaseOptions {
  deliveryRepository: Pick<DeliveryRepository, 'confirmDelivery' | 'isOfflineQueueEnabled'> &
    Partial<Pick<DeliveryRepository, 'submitDelivery'>>;
}

/**
 * Confirms an order delivery strictly against the backend via DeliveryRepository (RF11, P06),
 * or enqueues it offline when optional Level 3 queue is explicitly enabled (16.2).
 * Preserves the 1:1 idempotencyKey <-> client_operation_id contract.
 */
export class ConfirmDeliveryUseCase {
  private readonly deliveryRepository: ConfirmDeliveryUseCaseOptions['deliveryRepository'];

  constructor(options: ConfirmDeliveryUseCaseOptions) {
    this.deliveryRepository = options.deliveryRepository;
  }

  execute(
    ownerUserId: string,
    input: CreateDeliveryInput
  ): Promise<DeliveryConfirmedResponseDto> {
    return this.deliveryRepository.confirmDelivery(ownerUserId, input);
  }

  async executeSubmission(
    ownerUserId: string,
    input: CreateDeliveryInput
  ): Promise<DeliverySubmissionResult> {
    if (this.deliveryRepository.submitDelivery) {
      return this.deliveryRepository.submitDelivery(ownerUserId, input);
    }
    const confirmed = await this.deliveryRepository.confirmDelivery(ownerUserId, input);
    return { mode: 'SERVER_CONFIRMED', confirmed };
  }
}
