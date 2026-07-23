import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { useRepositories } from '@/hooks/useRepositories';
import { queryKeys } from '@/lib/queryKeys';
import type { ID } from '@/models/common';
import type { CreateExpense, Expense, UpdateExpense } from '@/models/expense';
import type {
  ExpenseQuery,
  ExpenseQueryResult,
  ExpenseSuggestions,
} from '@/repositories/ExpenseRepository';

export interface UpdateExpenseVariables {
  id: ID;
  patch: UpdateExpense;
}

export function useExpenses(query: ExpenseQuery): UseQueryResult<ExpenseQueryResult> {
  const { expenses } = useRepositories();
  return useQuery({
    queryKey: queryKeys.expenses.list(query),
    queryFn: () => expenses.query(query),
    placeholderData: (previous) => previous,
  });
}

export function useExpenseSuggestions(): UseQueryResult<ExpenseSuggestions> {
  const { expenses } = useRepositories();
  return useQuery({
    queryKey: queryKeys.expenses.suggestions,
    queryFn: () => expenses.suggestValues(),
  });
}

export function useExpensesInRange(from: string, to: string): UseQueryResult<Expense[]> {
  const { expenses } = useRepositories();
  return useQuery({
    queryKey: queryKeys.expenses.range(from, to),
    queryFn: () => expenses.getByDateRange(from, to),
    placeholderData: (previous) => previous,
  });
}

export function useCreateExpense(): UseMutationResult<Expense, Error, CreateExpense> {
  const { expenses } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpense) => expenses.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}

export function useUpdateExpense(): UseMutationResult<Expense, Error, UpdateExpenseVariables> {
  const { expenses } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: UpdateExpenseVariables) => expenses.update(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}

export function useDeleteExpense(): UseMutationResult<void, Error, ID> {
  const { expenses } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: ID) => expenses.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    },
  });
}
