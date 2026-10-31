import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { routePreload } from './scripts/vite-route-preload.ts';

// Telas lazy por rota (src/interface/router/routes): o chunk da URL inicial é pré-carregado (SC-008).
const SCREENS = 'src/interface/screens';
const routeScreens = {
  '/': `${SCREENS}/dashboard/dashboard-screen.tsx`,
  '/deposito': `${SCREENS}/deposit/deposit-screen.tsx`,
  '/compra': `${SCREENS}/buy/buy-screen.tsx`,
  '/venda': `${SCREENS}/sell/sell-screen.tsx`,
  '/posicao': `${SCREENS}/positions/positions-screen.tsx`,
  '/extrato': `${SCREENS}/statement/statement-screen.tsx`,
  '/mercado': `${SCREENS}/market/market-screen.tsx`,
  '/login': `${SCREENS}/login/login-screen.tsx`,
  '/cadastro': `${SCREENS}/register/register-screen.tsx`,
};

export default defineConfig({
  plugins: [react(), tailwindcss(), routePreload(routeScreens)],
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
