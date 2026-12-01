import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.tsx';

// Capture beforeinstallprompt as early as possible so React never misses it
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as Window & { __deferredPwaPrompt?: Event }).__deferredPwaPrompt = e;
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore service worker registration failures in unsupported contexts
    });
  });
}
