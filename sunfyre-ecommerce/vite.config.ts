import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import path from 'path'

export default defineConfig({
  plugins: [
    TanStackRouterVite({ target: 'react', autoCodeSplitting: true }),
    react(),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  // Fixed port: the API's CORS allow-list and the session cookie are per origin.
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
})
