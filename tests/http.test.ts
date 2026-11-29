import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/app.js';
test('public HTTP API is read-only and internal files stay private', async () => {
  const app = createApp().listen(0, '127.0.0.1');
  try {
    await once(app, 'listening');
    const address = app.address(); assert.ok(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}`;
    const health = await fetch(`${url}/health`);
    assert.equal(health.status, 200); assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.ok(health.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
    for (const path of ['/.env', '/prisma/schema.prisma', '/server/config.ts', '/api/unknown']) assert.equal((await fetch(url + path)).status, 404);
    assert.equal((await fetch(url + '/api/status', { method: 'POST' })).status, 405);
  } finally { app.close(); }
});
