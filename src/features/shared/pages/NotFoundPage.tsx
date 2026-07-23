import { Box, Button, Stack, Typography } from '@mui/material';
import SentimentDissatisfiedIcon from '@mui/icons-material/SentimentDissatisfied';
import HomeIcon from '@mui/icons-material/Home';
import { Link as RouterLink } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

export function NotFoundPage() {
  return (
    <Box
      sx={{
        flexGrow: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 3,
        py: 8,
      }}
    >
      <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center' }}>
        <SentimentDissatisfiedIcon color="disabled" sx={{ fontSize: 72 }} />
        <Typography variant="h2" component="h1">
          404
        </Typography>
        <Typography variant="h5" component="p">
          Page not found
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 420 }}>
          The page you are looking for does not exist or may have moved.
        </Typography>
        <Button
          component={RouterLink}
          to={ROUTES.dashboard}
          variant="contained"
          startIcon={<HomeIcon />}
        >
          Back to Dashboard
        </Button>
      </Stack>
    </Box>
  );
}

export default NotFoundPage;
