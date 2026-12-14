import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import WebSocket from 'ws';
import { buildApp } from '../src/app.js';

const android = 'https://localhost';
const ios = 'capacitor://localhost';
const registration = { username: 'testPlayer', email: 'mobile@test.invalid', password: 'a-test-passphrase' };

// Keep real session generation, hashing, validation and revocation without
// depending on a running Postgres cluster for these transport tests.
async function setup(t, mobileClients = true) {
  const rows = new Map();
  const user = { id: 1, ...registration, createdAt: new Date(), tag: 1234 };
  const prisma = {
    user: { create: async () => user },
    session: {
      create: async ({ data }) => rows.set(data.tokenHash, { ...data, user }),
      findUnique: async ({ where }) => rows.get(where.tokenHash),
      deleteMany: async ({ where }) => rows.delete(where.tokenHash),
    },
  };
  const app = await buildApp({
    mobileClients, production: true, secureCookies: true, sessionDays: 7, tableReconnectMs: 25,
    wsAllowedOrigins: [], wsMaxMessageBytes: 16384, wsMaxMessagesPerMinute: 120,
  }, { logger: false, prisma });
  t.after(() => app.close());
  return app;
}

test('mobile CORS is opt-in and limited to the native origins', async (t) => {
  const preflight = (app, origin) => app.inject({ method: 'OPTIONS', url: '/api/auth/login', headers: { origin } });
  const standard = await setup(t, false);
  assert.equal((await preflight(standard, ios)).headers['access-control-allow-origin'], undefined);
  const app = await setup(t);
  for (const origin of [ios, android]) {
    const res = await preflight(app, origin);
    assert.equal(res.statusCode, 204);
    assert.equal(res.headers['access-control-allow-origin'], origin);
    assert.equal(res.headers['access-control-allow-credentials'], undefined);
  }
  for (const origin of ['null', 'https://localhost.invalid', 'http://localhost']) {
    assert.equal((await preflight(app, origin)).statusCode, 403);
  }
});

test('mobile session is isolated from cookies, works for SSE and is revoked at logout', async (t) => {
  const app = await setup(t);
  const url = await app.listen({ port: 0, host: '127.0.0.1' });
  const res = await app.inject({ method: 'POST', url: '/api/auth/register', payload: registration, headers: { origin: ios } });
  assert.equal(res.statusCode, 201);
  const token = res.headers['x-mobile-session'];
  assert.ok(token);
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers['set-cookie'], undefined);
  const headers = { origin: ios, authorization: `Bearer ${token}` };
  const me = async (headers) => (await app.inject({ method: 'GET', url: '/api/auth/me', headers })).json().user;
  assert.equal((await me(headers)).id, 1);
  assert.equal(await me({ origin: ios, cookie: `sid=${token}` }), null);
  assert.equal(await me({ authorization: headers.authorization }), null);
  const stream = await fetch(url + '/api/stats/live', { headers, signal: AbortSignal.timeout(3000) });
  await stream.body.cancel();
  assert.equal(stream.status, 200);
  assert.equal(stream.headers.get('access-control-allow-origin'), ios);
  assert.equal((await app.inject({ method: 'POST', url: '/api/auth/logout', headers })).statusCode, 204);
  assert.equal(await me(headers), null);
});

test('mobile table authenticates before processing a join, including back-to-back frames', async (t) => {
  const app = await setup(t);
  const base = await app.listen({ port: 0, host: '127.0.0.1' });
  const { token } = await app.sessions.create(1);
  async function join(auth) {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/ws/table', { origin: android });
    try {
      await once(ws, 'open');
      const reply = new Promise((resolve, reject) => {
        ws.on('message', (raw) => {
          const message = JSON.parse(raw);
          if (message.type !== 'hello') resolve(message.code);
        });
        ws.once('close', (code) => reject(new Error(`Closed: ${code}`)));
      });
      ws.send(JSON.stringify({ type: 'auth', token: auth }));
      ws.send(JSON.stringify({ type: 'joinShared', tableId: 'ABC123' }));
      return await reply;
    } finally {
      ws.close();
    }
  }
  assert.equal(await join(token), 'UNKNOWN_TABLE');
  assert.equal(await join(undefined), 'LOGIN_REQUIRED');
});
