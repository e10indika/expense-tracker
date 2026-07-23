import type { ReactNode } from 'react';
import { QueryProvider } from './QueryProvider';
import { RepositoryProvider } from '@/contexts/RepositoryContext';
import { ThemeModeProvider } from './ThemeModeProvider';
import { SnackbarProvider } from './SnackbarProvider';
import { ExpenseDialogProvider } from '@/features/expenses/context/ExpenseDialogProvider';
import type { Repositories } from '@/repositories';

interface AppProvidersProps {
  children: ReactNode;
  repositories?: Repositories;
}

export function AppProviders({ children, repositories }: AppProvidersProps) {
  return (
    <QueryProvider>
      <RepositoryProvider value={repositories}>
        <ThemeModeProvider>
          <SnackbarProvider>
            <ExpenseDialogProvider>{children}</ExpenseDialogProvider>
          </SnackbarProvider>
        </ThemeModeProvider>
      </RepositoryProvider>
    </QueryProvider>
  );
}
