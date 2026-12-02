const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('./server');

test('knowledge API shares, protects, updates and persists entries', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'knowledge-test-'));
  const dataFile = path.join(dir, 'knowledge.json');
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  });
  async function start() {
    server = createServer({ dataFile, writeToken: 'test-write-key' });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${server.address().port}`;
  }
  let base = await start();
  const write = (method, url, body, token = 'test-write-key') => fetch(base + url, {
    method,
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  assert.deepEqual(await (await fetch(base + '/api/knowledge')).json(), []);
  assert.equal((await write('POST', '/api/knowledge', { title: 'A', content: 'B' }, 'wrong')).status, 401);
  assert.equal((await write('POST', '/api/knowledge', { title: ' ', content: 'B' })).status, 400);
  assert.equal((await write('PUT', '/api/knowledge/00000000-0000-0000-0000-000000000000', { title: 'A', content: 'B' })).status, 404);
  const responses = await Promise.all(Array.from({ length: 10 }, (_, index) =>
    write('POST', '/api/knowledge', { title: `Entry ${index}`, content: 'Shared content' })));
  assert.ok(responses.every(response => response.status === 201));
  const created = await responses[0].json();
  const updated = await write('PUT', '/api/knowledge/' + created.id, { title: 'Updated', content: 'New content' });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).id, created.id);
  await new Promise(resolve => server.close(resolve));
  base = await start();
  const entries = await (await fetch(base + '/api/knowledge')).json();
  assert.equal(entries.length, 10);
  assert.equal(entries.find(entry => entry.id === created.id).content, 'New content');
  assert.equal((await fetch(base + '/')).status, 200);
});

test('a write token is required to start the service', () => {
  assert.throws(() => createServer({ dataFile: '/unused', writeToken: '' }), /WRITE_TOKEN/);
});
