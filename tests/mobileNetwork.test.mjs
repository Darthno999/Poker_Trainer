import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseServerOrigin } from '../src/front/net/backend.js';
import { consumeEvents } from '../src/front/net/liveEvents.js';

test('mobile API only accepts an HTTPS origin', () => {
  assert.equal(parseServerOrigin('https://poker.example:8443/'), 'https://poker.example:8443');
  for (const value of ['http://poker.example', 'https://user@poker.example', 'https://poker.example/api', 'https://poker.example?x=1']) {
    assert.throws(() => parseServerOrigin(value));
  }
});

test('native SSE consumes complete events across arbitrary network chunks', async () => {
  const bytes = new TextEncoder().encode('retry: 5000\n\n: ping\n\nevent: hand\ndata: {"name":"É"}\n\nevent: friends\ndata: {}\n\n');
  const events = [];
  const body = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
  await consumeEvents(body, { hand: (data) => events.push(data.name), friends: () => events.push('friends') });
  assert.deepEqual(events, ['É', 'friends']);
});
