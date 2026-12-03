'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

/**
 * Starts a local ephemeral static HTTP server for karbaar-deploy/.
 * Never masks real 404s on missing assets or /.netlify/functions/* unless
 * an explicit mockNetlifyAi handler is passed by a test.
 */
async function startServer(options = {}) {
  const rootDir = path.resolve(options.rootDir || path.resolve(__dirname, '..'));
  const host = options.host || '127.0.0.1';
  const port = options.port || 0;
  const mockNetlifyAi = typeof options.mockNetlifyAi === 'function' ? options.mockNetlifyAi : null;
  const sockets = new Set();

  const server = http.createServer(async (req, res) => {
    try {
      const rawUrl = req.url || '/';
      const cleanPath = rawUrl.split('#')[0].split('?')[0];

      if (cleanPath.startsWith('/.netlify/functions/')) {
        if (mockNetlifyAi) {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const result = await mockNetlifyAi(req, cleanPath, body);
              const status = result && result.status ? result.status : 200;
              const payload = JSON.stringify(result && result.body !== undefined ? result.body : { ok: true });
              res.writeHead(status, {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store',
              });
              res.end(payload);
            } catch (err) {
              res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Not Found (static E2E server)' }));
        return;
      }

      let decodedPath;
      try {
        decodedPath = decodeURIComponent(cleanPath);
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('400 Bad Request');
        return;
      }

      const SPA_ROUTES = new Set(['/', '/app', '/demo-user', '/demo-admin', '/admin', '/data', '/security', '/architecture', '/presentation', '/pitchdeck', '/audit']);
      if (SPA_ROUTES.has(decodedPath.replace(/\/+$/, '') || '/')) {
        decodedPath = '/index.html';
      }

      // Normalize and enforce root boundary
      const relPath = decodedPath.replace(/^[/\\]+/, '');
      if (relPath.includes('\0')) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 Forbidden');
        return;
      }

      const resolved = path.resolve(rootDir, relPath);
      const rootPrefix = rootDir.endsWith(path.sep) ? rootDir : rootDir + path.sep;
      if (resolved !== rootDir && !resolved.startsWith(rootPrefix)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 Forbidden');
        return;
      }

      // Block dot-directories like .git or .agents
      const relParts = path.relative(rootDir, resolved).split(path.sep);
      if (relParts.some(p => p.startsWith('.'))) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
      }

      let stat;
      try {
        stat = await fs.promises.stat(resolved);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
      }

      let targetFile = resolved;
      if (stat.isDirectory()) {
        const indexCandidate = path.join(resolved, 'index.html');
        try {
          const idxStat = await fs.promises.stat(indexCandidate);
          if (!idxStat.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
          }
          targetFile = indexCandidate;
        } catch {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('404 Not Found');
          return;
        }
      } else if (!stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
      }

      const content = await fs.promises.readFile(targetFile);
      res.writeHead(200, {
        'Content-Type': getMimeType(targetFile),
        'Content-Length': content.length,
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(content);
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('500 Internal Server Error: ' + err.message);
    }
  });

  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.removeListener('error', reject);
      resolve();
    });
  });

  const addr = server.address();
  const actualPort = addr.port;
  const url = `http://${host}:${actualPort}`;

  let stopped = false;
  async function stop() {
    if (stopped) return;
    stopped = true;
    for (const sock of sockets) {
      try { sock.destroy(); } catch {}
    }
    sockets.clear();
    await new Promise((resolve) => {
      server.close(() => resolve());
    });
  }

  return {
    server,
    rootDir,
    host,
    port: actualPort,
    url,
    stop,
  };
}

module.exports = {
  startServer,
  getMimeType,
  MIME_TYPES,
};
