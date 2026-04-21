import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  envPrefix: ['VITE_', 'BACKEND_'], // expose BACKEND_* (ex: BACKEND_URL) et VITE_* à l'app
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            const match = id.match(/node_modules[\\/]([^\\/]+)/);
            const pkg = match ? match[1] : '';
            if (['react', 'react-dom', 'react-router-dom'].includes(pkg)) return 'vendor';
            if (pkg === 'axios') return 'axios';
            if (pkg.includes('monaco') || pkg.includes('@monaco-editor')) return 'monaco';
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setupTests.js',
    globals: true,
    pool: 'threads',
  },
})
