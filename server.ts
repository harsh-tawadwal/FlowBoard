import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApp } from './server/app.ts';
import { env } from './server/config/env.ts';
import { attachSocketServer } from './server/sockets/index.ts';

async function bootstrap() {
  const app = createApp();
  const httpServer = http.createServer(app);

  // Attach tenant-isolated Socket.IO server to same HTTP port
  attachSocketServer(httpServer);

  const distDir = path.resolve(process.cwd(), 'dist');
  if (!env.IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.log(`FlowBoard server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start FlowBoard server:', err);
  process.exit(1);
});
