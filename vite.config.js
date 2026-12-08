import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const isDev = process.env.NODE_ENV !== 'production';

// In development we load basicSsl to enable HTTPS so getUserMedia works on mobile.
// In production (Vercel build) we skip it — Vercel serves over HTTPS natively.
const devPlugins = async () => {
  if (!isDev) return [];
  const { default: basicSsl } = await import('@vitejs/plugin-basic-ssl');
  return [basicSsl()];
};

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendTarget = env.VITE_BACKEND_URL || 'http://127.0.0.1:5000';
  // GitHub Pages serves project sites from /<repo>/; Vercel serves from the domain root.
  const base = env.VITE_BASE_PATH || '/';

  return {
    base,
    plugins: [
      react(),
      ...(await devPlugins()),
    ],
    server: {
      port: 5173,
      host: '0.0.0.0',
      https: isDev,
      // In development, proxy HTTP + WebSocket (/api/signal) to local backend
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          ws: true,
        },
        '/socket.io': {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          ws: true,
        },
      },
    },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-three': ['three'],
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  resolve: {
    // Ensure Vercel Edge Functions are included in the build
    conditions: ['module', 'import', 'browser'],
  },
  };
});
