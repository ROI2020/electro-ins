// Electro Ins API - entry point.
//   PORT         port to listen on            (default 3001)
//   HOST         interface to bind            (default 127.0.0.1 = this machine only)
//   CORS_ORIGIN  origin allowed to call it    (default *)
import { createServer } from 'node:http';
import { createHandler } from './src/app.js';

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '127.0.0.1';

const server = createServer(createHandler({ corsOrigin: process.env.CORS_ORIGIN || '*' }));

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[api] Port ${PORT} is already in use. Set another one with the PORT variable.`);
  } else {
    console.error('[api]', err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`[api] Electro Ins API listening on http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}`);
});
