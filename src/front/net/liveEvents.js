import { fetchApi, serverOrigin } from './backend.js';

// EventSource handles reconnects in browsers. Native sessions need an
// Authorization header, so consume LiveFeed's one-line JSON events via fetch.
export function liveEvents(path, handlers, onStatus) {
  if (!serverOrigin) {
    const source = new EventSource(path);
    for (const [name, handler] of Object.entries(handlers)) {
      source.addEventListener(name, (event) => handler?.(JSON.parse(event.data)));
    }
    source.addEventListener('open', () => onStatus?.(true));
    source.addEventListener('error', () => onStatus?.(false));
    return { close: () => source.close() };
  }

  const controller = new AbortController();
  const { signal } = controller;
  let retry;
  async function connect() {
    try {
      const response = await fetchApi(path, { signal });
      if (response.status === 401) {
        onStatus?.(false);
        return;
      }
      if (response.ok && response.body) {
        onStatus?.(true);
        await consumeEvents(response.body, handlers);
      }
    } catch (error) {
      if (signal.aborted) return;
      console.warn('Live stream interrupted', error.message);
    }
    if (signal.aborted) return;
    onStatus?.(false);
    retry = setTimeout(connect, 5000);
  }
  connect();
  return { close() { clearTimeout(retry); controller.abort(); } };
}

export async function consumeEvents(body, handlers) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let partial = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const frames = (partial + decoder.decode(value, { stream: true })).split(/\r?\n\r?\n/);
      partial = frames.pop();
      for (const frame of frames) {
        const event = /^event: (\w+)\r?\ndata: (.+)$/.exec(frame);
        if (event && Object.hasOwn(handlers, event[1])) handlers[event[1]]?.(JSON.parse(event[2]));
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
