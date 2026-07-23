import { Alert, Button, Snackbar } from '@mui/material';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function PWAUpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const dismissOfflineReady = () => setOfflineReady(false);
  const dismissNeedRefresh = () => setNeedRefresh(false);

  return (
    <>
      <Snackbar
        open={offlineReady}
        autoHideDuration={5000}
        onClose={dismissOfflineReady}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={dismissOfflineReady}
          sx={{ width: '100%' }}
        >
          App ready to work offline
        </Alert>
      </Snackbar>

      <Snackbar open={needRefresh} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
        <Alert
          severity="info"
          variant="filled"
          sx={{ width: '100%' }}
          action={
            <>
              <Button
                color="inherit"
                size="small"
                onClick={() => void updateServiceWorker(true)}
              >
                Reload
              </Button>
              <Button color="inherit" size="small" onClick={dismissNeedRefresh}>
                Dismiss
              </Button>
            </>
          }
        >
          A new version is available
        </Alert>
      </Snackbar>
    </>
  );
}

export default PWAUpdatePrompt;
