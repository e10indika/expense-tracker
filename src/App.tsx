import { RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { router } from '@/app/router';
import { PWAUpdatePrompt } from '@/components/feedback/PWAUpdatePrompt';
import { CloudAuthGate } from '@/features/auth/CloudAuthGate';

export function App() {
  return (
    <CloudAuthGate>
      <AppProviders>
        <RouterProvider router={router} />
        <PWAUpdatePrompt />
      </AppProviders>
    </CloudAuthGate>
  );
}

export default App;
