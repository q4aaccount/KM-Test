const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const publicDir = path.join(__dirname, 'public');
const maxBodySize = 1024 * 1024;

function createServer({ dataFile, writeToken }) {
  if (!writeToken) throw new Error('WRITE_TOKEN must be set');
  let pending = Promise.resolve();

  async function readEntries() {
    try {
      return JSON.parse(await fs.readFile(dataFile, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  function send(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const match = url.pathname.match(/^\/api\/knowledge\/([0-9a-f-]{36})$/);
    if (url.pathname === '/api/knowledge' && req.method === 'GET') {
      await pending;
      return send(res, 200, await readEntries());
    }
    if ((url.pathname === '/api/knowledge' && req.method === 'POST') || (match && req.method === 'PUT')) {
      const supplied = req.headers.authorization || '';
      const expected = 'Bearer ' + writeToken;
      const suppliedHash = crypto.createHash('sha256').update(supplied).digest();
      const expectedHash = crypto.createHash('sha256').update(expected).digest();
      if (!crypto.timingSafeEqual(suppliedHash, expectedHash)) return send(res, 401, { error: 'Invalid write token' });

      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > maxBodySize) return send(res, 413, { error: 'Request is too large' });
      }
      let input;
      try {
        input = JSON.parse(raw);
      } catch {
        return send(res, 400, { error: 'Invalid JSON' });
      }
      if (!input || typeof input.title !== 'string' || typeof input.content !== 'string' ||
          !input.title.trim() || !input.content.trim() || input.title.length > 200 || input.content.length > 100000) {
        return send(res, 400, { error: 'Title and content are required (maximum 200 and 100000 characters)' });
      }

      const update = async () => {
        const entries = await readEntries();
        const index = match ? entries.findIndex(entry => entry.id === match[1]) : -1;
        if (match && index === -1) return send(res, 404, { error: 'Knowledge entry not found' });
        const entry = {
          id: match ? match[1] : crypto.randomUUID(),
          title: input.title.trim(),
          content: input.content.trim(),
          updatedAt: new Date().toISOString()
        };
        if (match) entries[index] = entry;
        else entries.unshift(entry);
        await fs.mkdir(path.dirname(dataFile), { recursive: true });
        const temporaryFile = `${dataFile}.${crypto.randomUUID()}.tmp`;
        try {
          await fs.writeFile(temporaryFile, JSON.stringify(entries, null, 2), { mode: 0o600 });
          await fs.rename(temporaryFile, dataFile);
        } finally {
          await fs.rm(temporaryFile, { force: true });
        }
        send(res, match ? 200 : 201, entry);
      };
      const operation = pending.then(update);
      pending = operation.catch(() => {});
      return operation;
    }
    const files = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
    if (req.method === 'GET' && files[url.pathname]) {
      const [name, type] = files[url.pathname];
      res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'X-Content-Type-Options': 'nosniff' });
      return res.end(await fs.readFile(path.join(publicDir, name)));
    }
    send(res, 404, { error: 'Not found' });
  }

  return http.createServer((req, res) => {
    handle(req, res).catch(error => {
      console.error(error);
      if (!res.headersSent) send(res, 500, { error: 'Internal server error' });
      else res.destroy();
    });
  });
}

if (require.main === module) {
  const dataFile = path.resolve(process.env.DATA_FILE || path.join(__dirname, 'data', 'knowledge.json'));
  createServer({ dataFile, writeToken: process.env.WRITE_TOKEN }).listen(process.env.PORT || 3000, () => {
    console.log(`Knowledge base listening on port ${process.env.PORT || 3000}`);
  });
}

module.exports = { createServer };
