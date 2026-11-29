import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { cycle, probe } from '../server/monitor.js';
import { deliverAlerts } from '../server/mail.js';
import { db } from '../server/db.js';
test('PostgreSQL persists incident transitions; SMTP retries deliver only to a local test sink', { skip: process.env.PULSE_INTEGRATION !== '1' }, async () => {
  assert.ok(new URL(process.env.DATABASE_URL!).pathname.endsWith('/pulse_test'), 'Integration requires isolated pulse_test database');
  const originalFetch = globalThis.fetch;
  const originalSmtp = Object.fromEntries(['SMTP_HOST', 'SMTP_PORT', 'SMTP_FROM', 'ALERT_TO', 'SMTP_USER', 'SMTP_PASSWORD'].map(key => [key, process.env[key]]));
  const received: string[] = [];
  const smtp = createServer(socket => {
    socket.write('220 localhost test SMTP\r\n'); let buffer = ''; let data = false; let message = '';
    socket.on('data', chunk => {
      buffer += chunk.toString(); let end: number;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        if (data) { if (line === '.') { data = false; received.push(message); message = ''; socket.write('250 accepted\r\n'); } else message += line + '\n'; }
        else if (/^(EHLO|HELO)/i.test(line)) socket.write('250 localhost\r\n');
        else if (/^DATA/i.test(line)) { data = true; socket.write('354 send data\r\n'); }
        else if (/^QUIT/i.test(line)) { socket.end('221 bye\r\n'); }
        else socket.write('250 OK\r\n');
      }
    });
  });
  try {
    delete process.env.SMTP_HOST; delete process.env.SMTP_FROM; delete process.env.ALERT_TO;
    process.env.MONITOR_ENABLED = 'true';
    await db.alert.deleteMany(); await db.incident.deleteMany(); await db.check.deleteMany(); await db.service.deleteMany();
    let responseCode = 200;
    globalThis.fetch = (async (_url, init) => { assert.equal(init?.redirect, 'manual'); return new Response('', { status: responseCode }); }) as typeof fetch;
    await assert.rejects(() => probe('http://127.0.0.1/private'), /Sitio no permitido/);
    await Promise.all([cycle(), cycle()]); assert.equal(await db.check.count(), 3, 'overlapping cycle is skipped');
    responseCode = 503; await cycle(); assert.equal(await db.incident.count(), 0);
    await cycle(); assert.equal(await db.incident.count(), 3);
    await cycle(); assert.equal(await db.incident.count(), 3, 'no duplicate open incidents');
    responseCode = 200; await cycle(); assert.equal(await db.incident.count({ where: { resolvedAt: null } }), 3);
    await cycle(); assert.equal(await db.incident.count({ where: { resolvedAt: null } }), 0);
    assert.equal(await db.alert.count({ where: { state: 'pending' } }), 6);
    assert.equal(await db.check.count(), 18);
    // No external recipient or network: deliberately fail against a closed local port first.
    process.env.SMTP_HOST = '127.0.0.1'; process.env.SMTP_PORT = '1'; process.env.SMTP_FROM = 'pulse@example.test'; process.env.ALERT_TO = 'owner@example.test';
    delete process.env.SMTP_USER; delete process.env.SMTP_PASSWORD;
    await deliverAlerts(); assert.equal(await db.alert.count({ where: { attempts: 1, state: 'pending' } }), 6);
    smtp.listen(0, '127.0.0.1'); await once(smtp, 'listening'); const address = smtp.address(); assert.ok(address && typeof address !== 'string');
    process.env.SMTP_PORT = String(address.port);
    await deliverAlerts(); assert.equal(received.length, 6); assert.equal(await db.alert.count({ where: { state: 'sent' } }), 6);
    await deliverAlerts(); assert.equal(received.length, 6, 'sent notifications are not repeated');
    assert.ok(received.every(message => message.includes('owner@example.test')));
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalSmtp)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    smtp.close(); await db.$disconnect();
  }
});
