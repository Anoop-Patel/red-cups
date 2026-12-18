import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { USE_API } from '@/services/http';
import { seedIfNeeded } from '@/services/storage';
import { getSettingsSync } from '@/services/settingsService';
import App from './App';
import './styles/main.scss';

// Mock mode only: load demo data on first visit. With an API the server owns the data.
if (!USE_API) seedIfNeeded();
document.documentElement.dataset.theme = getSettingsSync().themeMode;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
