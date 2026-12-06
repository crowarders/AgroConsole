import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/* Локал хөгжүүлэлтэд (`npm run dev`) /api/chat serverless функцийг Vite дотор ажиллуулна —
   `vercel dev` шаардлагагүй. Түлхүүрийг .env.local файлд ANTHROPIC_API_KEY=... гэж тавина
   (.gitignore-д орсон). Production-д Vercel өөрөө api/chat.js-ийг ажиллуулдаг тул нөлөөлөхгүй. */
function devApi(env) {
  return {
    name: 'dev-api-chat',
    apply: 'serve',
    configureServer(server) {
      if (env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY;
      server.middlewares.use('/api/chat', async (req, res) => {
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (obj) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
        try {
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const raw = Buffer.concat(chunks).toString('utf8');
          req.body = raw ? JSON.parse(raw) : {};
          const { default: handler } = await server.ssrLoadModule('/api/chat.js');
          await handler(req, res);
        } catch (e) {
          res.status(500).json({ error: 'Локал /api/chat алдаа: ' + e.message });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), devApi(env)],
    build: { outDir: 'dist' },
  };
});
