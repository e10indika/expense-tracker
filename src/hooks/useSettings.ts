import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { useRepositories } from '@/hooks/useRepositories';
import { queryKeys } from '@/lib/queryKeys';
import type { AppSettings, SettingsInput } from '@/models/settings';

export function useSettings(): UseQueryResult<AppSettings> {
  const { settings } = useRepositories();
  return useQuery({
    queryKey: queryKeys.settings.all,
    queryFn: () => settings.get(),
  });
}

export function useUpdateSettings(): UseMutationResult<
  AppSettings,
  Error,
  Partial<SettingsInput>
> {
  const { settings } = useRepositories();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<SettingsInput>) => settings.update(patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.settings.all, updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.all });
    },
  });
}
