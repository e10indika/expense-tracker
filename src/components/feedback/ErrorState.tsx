import { Box, Button, Typography } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlineOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router-dom';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 2,
        py: 8,
        px: 3,
      }}
    >
      <ErrorOutlineIcon color="error" sx={{ fontSize: 56 }} />
      <Typography variant="h5" component="p">
        Something went wrong
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
        {message ?? 'An unexpected error occurred. Please try again.'}
      </Typography>
      {onRetry ? (
        <Button variant="contained" startIcon={<RefreshIcon />} onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </Box>
  );
}

const describeRouteError = (error: unknown): string => {
  if (isRouteErrorResponse(error)) {
    return `${error.status} ${error.statusText}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected routing error occurred.';
};

export function RouteErrorBoundary() {
  const error = useRouteError();
  const navigate = useNavigate();
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <ErrorState message={describeRouteError(error)} onRetry={() => navigate(0)} />
    </Box>
  );
}

export default ErrorState;
