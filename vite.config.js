import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/* Локал хөгжүүлэлтэд (`npm run dev`) /api/chat, /api/fields, /api/ndvi serverless функцийг
   Vite дотор ажиллуулна — `vercel dev` шаардлагагүй. AI түлхүүрийг .env.local файлд
   ANTHROPIC_API_KEY=... гэж тавина (.gitignore-д орсон). Талбайн хил болон NDVI-д түлхүүр хэрэггүй.
   Production-д Vercel өөрөө api/*.js-ийг ажиллуулдаг тул энэ залгаас нөлөөлөхгүй. */
function devApi(env) {
  return {
    name: 'dev-api-chat',
    apply: 'serve',
    configureServer(server) {
      if (env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY) process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY;
      const mount = (urlPath, modulePath) => {
        server.middlewares.use(urlPath, async (req, res) => {
          res.status = (code) => { res.statusCode = code; return res; };
          res.json = (obj) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
          try {
            const chunks = [];
            for await (const c of req) chunks.push(c);
            const raw = Buffer.concat(chunks).toString('utf8');
            req.body = raw ? JSON.parse(raw) : {};
            const { default: handler } = await server.ssrLoadModule(modulePath);
            await handler(req, res);
          } catch (e) {
            res.status(500).json({ error: `Локал ${urlPath} алдаа: ` + e.message });
          }
        });
      };
      mount('/api/chat', '/api/chat.js');
      mount('/api/fields', '/api/fields.js');
      mount('/api/ndvi', '/api/ndvi.js');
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
