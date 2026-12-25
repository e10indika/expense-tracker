import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { apiRequest, apiUrl, sessionToken } from '@/repositories/http/client';

export function CloudAuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'ready' | 'signin' | 'error'>(() =>
    apiUrl ? (sessionToken() ? 'checking' : 'signin') : 'ready',
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!apiUrl) return;
    let active = true;
    const expired = () => setState('signin');
    window.addEventListener('expense-session-expired', expired);
    if (sessionToken()) {
      void apiRequest('session')
        .then(() => {
          if (active) setState('ready');
        })
        .catch(() => {
          if (active) setState(sessionToken() ? 'error' : 'signin');
        });
    }
    return () => {
      active = false;
      window.removeEventListener('expense-session-expired', expired);
    };
  }, [attempt]);

  if (state === 'ready') return children;
  return (
    <Box
      sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', bgcolor: '#f4f6fa', p: 3 }}
    >
      <Paper sx={{ p: 4, maxWidth: 440 }}>
        <Stack spacing={3}>
          <Typography variant="h4" component="h1">
            Expense Tracker
          </Typography>
          {state === 'checking' ? (
            <CircularProgress aria-label="Checking sign-in" />
          ) : (
            <>
              <Typography>
                Your expenses are saved to your private cloud database. Sign in with the owner’s
                GitHub account to continue.
              </Typography>
              {state === 'error' && (
                <Alert severity="error">
                  Could not connect to the database. Check your connection and try again.
                </Alert>
              )}
              <Button variant="contained" href={`${apiUrl}/auth/login`}>
                Sign in with GitHub
              </Button>
              {state === 'error' && (
                <Button
                  onClick={() => {
                    setState('checking');
                    setAttempt((n) => n + 1);
                  }}
                >
                  Retry connection
                </Button>
              )}
            </>
          )}
        </Stack>
      </Paper>
    </Box>
  );
}
