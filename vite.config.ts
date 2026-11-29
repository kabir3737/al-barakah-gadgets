import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves a project site from /<repo>/, so relative asset
// paths (`base: './'`) keep the build working on any repo name and
// on a custom domain alike. No server rewrites are available on
// Pages, which is why the app uses HashRouter (see src/App.tsx).
export default defineConfig({
  plugins: [react()],
  base: './',
})
