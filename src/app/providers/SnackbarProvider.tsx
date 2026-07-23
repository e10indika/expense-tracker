import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Snackbar } from '@mui/material';

export type SnackbarSeverity = 'success' | 'error' | 'info' | 'warning';

export interface SnackbarOptions {
  message: string;
  severity?: SnackbarSeverity;
}

interface SnackbarContextValue {
  notify: (options: SnackbarOptions) => void;
}

const SnackbarContext = createContext<SnackbarContextValue | null>(null);

interface SnackbarState {
  open: boolean;
  message: string;
  severity: SnackbarSeverity;
}

const INITIAL_STATE: SnackbarState = { open: false, message: '', severity: 'info' };

interface SnackbarProviderProps {
  children: ReactNode;
}

export function SnackbarProvider({ children }: SnackbarProviderProps) {
  const [state, setState] = useState<SnackbarState>(INITIAL_STATE);

  const notify = useCallback((options: SnackbarOptions) => {
    setState({ open: true, message: options.message, severity: options.severity ?? 'info' });
  }, []);

  const handleClose = useCallback((_event?: unknown, reason?: string) => {
    if (reason === 'clickaway') return;
    setState((prev) => ({ ...prev, open: false }));
  }, []);

  const value = useMemo<SnackbarContextValue>(() => ({ notify }), [notify]);

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      <Snackbar
        open={state.open}
        autoHideDuration={4000}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => handleClose()}
          severity={state.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {state.message}
        </Alert>
      </Snackbar>
    </SnackbarContext.Provider>
  );
}

export function useSnackbar(): SnackbarContextValue {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error('useSnackbar must be used within a SnackbarProvider');
  }
  return context;
}
