import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, /api se sirve con el mismo router que en Vercel (datos demo en memoria
// salvo que existan variables de Supabase en .env).
function apiDev() {
  return {
    name: 'gabriela-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url.startsWith('/api/')) return next();
        const { default: handler } = await server.ssrLoadModule('/server/router.js');
        handler(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiDev()],
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 900 },
});
