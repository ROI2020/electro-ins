// HTTP request handler (no framework: Node's built-in http module only).
//   GET  /api/health      liveness check
//   GET  /api/reference   option lists, defaults and sample data for the forms
//   POST /api/calculate   project inputs -> results
import { calculate } from './engine/calculate.js';
import { validateProject } from './validation.js';
import { getReference } from './reference.js';

const MAX_BODY_BYTES = 1024 * 1024;

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'The request body is too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'));
      } catch {
        reject(new HttpError(400, 'The request body is not valid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(payload);
}

const routes = {
  'GET /api/health': async () => ({ status: 'ok' }),
  'GET /api/reference': async () => getReference(),
  'POST /api/calculate': async (req) => {
    const { project, errors } = validateProject(await readJson(req));
    if (errors.length > 0) throw new HttpError(400, 'Some inputs are not valid', errors);
    return { input: project, results: calculate(project) };
  },
};

export function createHandler({ corsOrigin = '*' } = {}) {
  const cors = {
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
  };

  return async function handler(req, res) {
    const { pathname } = new URL(req.url, 'http://localhost');
    const path = pathname.replace(/\/+$/, '') || '/';
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, cors);
        res.end();
        return;
      }
      const route = routes[`${req.method} ${path}`];
      if (!route) {
        const known = Object.keys(routes).some((key) => key.endsWith(` ${path}`));
        throw new HttpError(known ? 405 : 404, known ? 'Method not allowed' : 'Not found');
      }
      send(res, 200, await route(req), cors);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      send(
        res,
        status,
        { error: status === 500 ? 'Internal server error' : err.message, details: err.details },
        cors,
      );
    }
  };
}
