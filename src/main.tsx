import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/gloock';
import './styles.css';
import App from './App';
import { forceRolls } from './engine/rng';

if (import.meta.env.DEV) {
  // Lets visual tests force exact faces, e.g. __forceRolls([20]) for a natural 20.
  (window as unknown as { __forceRolls: typeof forceRolls }).__forceRolls = forceRolls;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
