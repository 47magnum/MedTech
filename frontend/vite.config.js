import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// /api/* ide na FastAPI (uvicorn backend.main:app, port 8000), bez CORS-a u dev-u
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': { target: 'http://127.0.0.1:8000', rewrite: (p) => p.replace(/^\/api/, '') } },
  },
})
