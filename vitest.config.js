import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Full-stack UI test: renders the real React app (jsdom) against a running backend + MySQL.
// See tests/README in the project README ("Testing"). Run:  npm run test:ui
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost:5173/' } },
    include: ['tests/**/*.test.jsx'],
    css: false,
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
})
