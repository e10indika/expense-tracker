import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from '@/App';
import { ensureSeeded } from '@/storage/seed';
import { acceptSignIn, apiUrl } from '@/repositories/http/client';

if (apiUrl) acceptSignIn();
else void ensureSeeded().catch(console.error);

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
