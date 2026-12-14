// Native frontends load their bundle from the device, never from the API host.
// Only these origins may use the opt-in mobile transport. Origin is not a
// credential: a mobile request must present a session, never a browser cookie.
const ORIGINS = new Set(['https://localhost', 'capacitor://localhost']);

export function enableMobileClients(app) {
  app.decorateRequest('mobileClient', false);
  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin;
    if (!ORIGINS.has(origin)) return;
    req.mobileClient = true;
    if (!req.url.startsWith('/api/')) return;
    // Both Fastify responses and hijacked SSE responses use these headers.
    reply.raw.setHeader('Access-Control-Allow-Origin', origin);
    reply.raw.setHeader('Vary', 'Origin');
    reply.raw.setHeader('Access-Control-Expose-Headers', 'X-Mobile-Session');
  });
  app.options('/api/*', async (req, reply) => {
    if (!req.mobileClient) return reply.code(403).send();
    return reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE')
      .header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
      .code(204).send();
  });
}

// A WebSocket cannot set Authorization. Read one dedicated frame instead of
// putting the bearer token in the URL or in proxy logs. A guest omits token.
export function readMobileSession(socket, queue) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => socket.close(1008, 'Authentication timeout'), 5000);
    socket.once('close', () => {
      clearTimeout(timeout);
      resolve(null);
    });
    socket.once('message', (raw) => {
      clearTimeout(timeout);
      let frame;
      try {
        if (raw.length <= 256) frame = JSON.parse(raw.toString());
      } catch {
        // Invalid frames and malformed tokens close the connection below.
      }
      if (frame?.type !== 'auth' || (frame.token !== undefined &&
          (typeof frame.token !== 'string' || !/^[\w-]{43}$/.test(frame.token)))) {
        socket.close(1008, 'Invalid authentication');
        return resolve(null);
      }
      // Join can arrive in the same packet as the auth frame.
      socket.on('message', queue);
      resolve(frame.token);
    });
  });
}
