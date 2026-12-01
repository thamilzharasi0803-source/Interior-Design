import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    basicSsl(), // Self-signed HTTPS cert — required for getUserMedia on mobile devices
  ],
  server: {
    port: 5173,
    host: '0.0.0.0', // Listen on all network interfaces so phone can connect
    https: true,
    proxy: {
      // Proxy /api requests to the backend so the frontend never makes
      // cross-protocol (mixed-content) requests — both sides stay HTTPS
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
      // Proxy Socket.io signaling through Vite so mobile→backend works over HTTPS
      '/socket.io': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
        ws: true, // forward WebSocket upgrades
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-three': ['three'],
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-icons': ['lucide-react']
        }
      }
    }
  }
})
