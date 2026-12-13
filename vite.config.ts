import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: GitHub Pages liegt unter /<repo>/
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH ?? '/',
  server: { host: false },
})
