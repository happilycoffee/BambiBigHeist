import { defineConfig } from 'vite';

// GitHub Pages serves this repo from /BambiBigHeist/, so every asset URL needs that
// prefix in the production build. Dev mode (npm run dev) is unaffected — Vite only
// applies `base` to built output and Pages deployments.
export default defineConfig({
  base: '/BambiBigHeist/',
});
