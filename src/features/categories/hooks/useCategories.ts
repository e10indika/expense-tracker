import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { useRepositories } from '@/hooks/useRepositories';
import { queryKeys } from '@/lib/queryKeys';
import type { ID } from '@/models/common';
import type { Category, CreateCategory, UpdateCategory } from '@/models/category';

export interface UpdateCategoryVariables {
  id: ID;
  patch: UpdateCategory;
}

export function useCategories(): UseQueryResult<Category[]> {
  const { categories } = useRepositories();
  return useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: () => categories.getAll(),
  });
}

export function useCategoryMap(): Map<ID, Category> {
  const { data } = useCategories();
  return useMemo(() => {
    const map = new Map<ID, Category>();
    for (const category of data ?? []) {
      map.set(category.id, category);
    }
    return map;
  }, [data]);
}

export function useCreateCategory(): UseMutationResult<Category, Error, CreateCategory> {
  const { categories } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategory) => categories.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useUpdateCategory(): UseMutationResult<Category, Error, UpdateCategoryVariables> {
  const { categories } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: UpdateCategoryVariables) => categories.update(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function useDeleteCategory(): UseMutationResult<void, Error, ID> {
  const { categories } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: ID) => categories.delete(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
