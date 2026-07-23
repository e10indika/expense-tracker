import { useContext } from 'react';
import { RepositoryContext } from '@/contexts/RepositoryContext';
import type { Repositories } from '@/repositories';

export function useRepositories(): Repositories {
  const repositories = useContext(RepositoryContext);
  if (!repositories) {
    throw new Error('useRepositories must be used within a RepositoryProvider');
  }
  return repositories;
}
