import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In development the React app calls /api/... and Vite forwards it to the Django backend.
    proxy: {
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
      // book covers uploaded by the admin are served by Django from /media
      '/media': { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
})
