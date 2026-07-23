import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ExpenseFormDialog } from '../components/ExpenseFormDialog';
import type { ExpenseFormMode } from '../components/ExpenseFormDialog';
import { ExpenseDetailsDialog } from '../components/ExpenseDetailsDialog';
import type { Expense } from '@/models/expense';

interface ExpenseDialogContextValue {
  openAdd: () => void;
  openEdit: (expense: Expense) => void;
  openDuplicate: (expense: Expense) => void;
  openView: (expense: Expense) => void;
}

const ExpenseDialogContext = createContext<ExpenseDialogContextValue | null>(null);

interface FormState {
  open: boolean;
  mode: ExpenseFormMode;
  initial?: Expense;
}

interface ViewState {
  open: boolean;
  expense: Expense | null;
}

const CLOSED_FORM: FormState = { open: false, mode: 'add' };
const CLOSED_VIEW: ViewState = { open: false, expense: null };

interface ExpenseDialogProviderProps {
  children: ReactNode;
}

export function ExpenseDialogProvider({ children }: ExpenseDialogProviderProps) {
  const [form, setForm] = useState<FormState>(CLOSED_FORM);
  const [view, setView] = useState<ViewState>(CLOSED_VIEW);

  const closeView = useCallback(() => setView((prev) => ({ ...prev, open: false })), []);
  const closeForm = useCallback(() => setForm((prev) => ({ ...prev, open: false })), []);

  const openAdd = useCallback(() => {
    setForm({ open: true, mode: 'add', initial: undefined });
  }, []);

  const openEdit = useCallback((expense: Expense) => {
    setView((prev) => ({ ...prev, open: false }));
    setForm({ open: true, mode: 'edit', initial: expense });
  }, []);

  const openDuplicate = useCallback((expense: Expense) => {
    setView((prev) => ({ ...prev, open: false }));
    setForm({ open: true, mode: 'duplicate', initial: expense });
  }, []);

  const openView = useCallback((expense: Expense) => {
    setView({ open: true, expense });
  }, []);

  const value = useMemo<ExpenseDialogContextValue>(
    () => ({ openAdd, openEdit, openDuplicate, openView }),
    [openAdd, openEdit, openDuplicate, openView],
  );

  return (
    <ExpenseDialogContext.Provider value={value}>
      {children}
      <ExpenseFormDialog
        open={form.open}
        mode={form.mode}
        initial={form.initial}
        onClose={closeForm}
      />
      <ExpenseDetailsDialog
        open={view.open}
        expense={view.expense}
        onClose={closeView}
        onEdit={openEdit}
        onDuplicate={openDuplicate}
      />
    </ExpenseDialogContext.Provider>
  );
}

export function useExpenseDialog(): ExpenseDialogContextValue {
  const context = useContext(ExpenseDialogContext);
  if (!context) {
    throw new Error('useExpenseDialog must be used within an ExpenseDialogProvider');
  }
  return context;
}
