import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/v1': { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
  build: {
    manifest: true,
    sourcemap: false,
    // Sem manualChunks: o Recharts só é importado pelo quote-chart (React.lazy), então o
    // chunking automático já o deixa fora do chunk inicial. Um grupo manual capturaria também
    // as dependências compartilhadas (React) e o entry passaria a importá-lo (SC-008).
  },
});
