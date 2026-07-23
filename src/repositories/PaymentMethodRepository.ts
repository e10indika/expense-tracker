import type { CrudRepository } from './types';
import type { ID } from '@/models/common';
import type {
  CreatePaymentMethod,
  PaymentMethod,
  UpdatePaymentMethod,
} from '@/models/paymentMethod';

export interface PaymentMethodRepository extends CrudRepository<
  PaymentMethod,
  CreatePaymentMethod,
  UpdatePaymentMethod
> {
  existsByName(name: string, exceptId?: ID): Promise<boolean>;
  search(term: string): Promise<PaymentMethod[]>;
}
