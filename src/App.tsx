import { RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { router } from '@/app/router';
import { PWAUpdatePrompt } from '@/components/feedback/PWAUpdatePrompt';

export function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
      <PWAUpdatePrompt />
    </AppProviders>
  );
}

export default App;
