import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initModernWebPolyfills } from './lib/polyfills';
import './styles/index.css';
import { App } from './App';

initModernWebPolyfills();

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
