import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { seedIfNeeded } from '@/services/storage';
import { getSettingsSync } from '@/services/settingsService';
import App from './App';
import './styles/main.scss';

// Mock backend: load demo data on first visit. Remove when a real API is connected.
seedIfNeeded();
document.documentElement.dataset.theme = getSettingsSync().themeMode;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
