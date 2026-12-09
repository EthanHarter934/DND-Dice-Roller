// Builds the app once if dist/ is missing, so `npm start` works on a fresh clone.
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

if (!existsSync('dist/index.html')) {
  console.log('No build found, building the app first…');
  execSync('npx vite build', { stdio: 'inherit' });
}
