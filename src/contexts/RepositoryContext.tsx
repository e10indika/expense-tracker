import { createContext } from 'react';
import type { ReactNode } from 'react';
import { repositories as defaultRepositories } from '@/repositories';
import type { Repositories } from '@/repositories';

export const RepositoryContext = createContext<Repositories | null>(null);

interface RepositoryProviderProps {
  value?: Repositories;
  children: ReactNode;
}

export function RepositoryProvider({ value, children }: RepositoryProviderProps) {
  return (
    <RepositoryContext.Provider value={value ?? defaultRepositories}>
      {children}
    </RepositoryContext.Provider>
  );
}
