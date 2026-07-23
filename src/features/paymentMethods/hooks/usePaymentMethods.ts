import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { useRepositories } from '@/hooks/useRepositories';
import { queryKeys } from '@/lib/queryKeys';
import type { ID } from '@/models/common';
import type {
  CreatePaymentMethod,
  PaymentMethod,
  UpdatePaymentMethod,
} from '@/models/paymentMethod';

export interface UpdatePaymentMethodVariables {
  id: ID;
  patch: UpdatePaymentMethod;
}

export function usePaymentMethods(): UseQueryResult<PaymentMethod[]> {
  const { paymentMethods } = useRepositories();
  return useQuery({
    queryKey: queryKeys.paymentMethods.all,
    queryFn: () => paymentMethods.getAll(),
  });
}

export function usePaymentMethodMap(): Map<ID, PaymentMethod> {
  const { data } = usePaymentMethods();
  return useMemo(() => {
    const map = new Map<ID, PaymentMethod>();
    for (const method of data ?? []) {
      map.set(method.id, method);
    }
    return map;
  }, [data]);
}

export function useCreatePaymentMethod(): UseMutationResult<
  PaymentMethod,
  Error,
  CreatePaymentMethod
> {
  const { paymentMethods } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePaymentMethod) => paymentMethods.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useUpdatePaymentMethod(): UseMutationResult<
  PaymentMethod,
  Error,
  UpdatePaymentMethodVariables
> {
  const { paymentMethods } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: UpdatePaymentMethodVariables) => paymentMethods.update(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useDeletePaymentMethod(): UseMutationResult<void, Error, ID> {
  const { paymentMethods } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: ID) => paymentMethods.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentMethods.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
