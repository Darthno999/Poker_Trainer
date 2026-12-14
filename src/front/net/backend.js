// Native builds bundle the game. A server is optional and must be an
// explicit HTTPS origin. Regular browser builds always use the web proxy.
const mobile = import.meta.env?.MODE === 'mobile';
const configured = mobile && import.meta.env.VITE_MOBILE_SERVER_URL?.trim();
export const offlineMode = mobile && !configured;
export const serverOrigin = configured ? parseServerOrigin(configured) : '';

export function parseServerOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_MOBILE_SERVER_URL must be an HTTPS origin without a path or credentials.');
  }
  return url.origin;
}

// WebViews cannot rely on cross-site cookies. Keep the opaque session in
// memory only, and send it exclusively to the configured backend.
let session;

export function fetchApi(path, options = {}) {
  if (!serverOrigin) return fetch(path, options);
  const url = new URL(path, serverOrigin);
  if (url.origin !== serverOrigin || !url.pathname.startsWith('/api/')) throw new Error('Invalid API path');
  const headers = new Headers(options.headers);
  if (session) headers.set('Authorization', `Bearer ${session}`);
  if (path === '/api/auth/logout') session = undefined;
  return fetch(url, { ...options, headers, credentials: 'omit', redirect: 'error' });
}

export function acceptSession(response) {
  session = response.headers.get('X-Mobile-Session');
  return Boolean(session);
}

export const tableUrl = serverOrigin && `${serverOrigin.replace('https:', 'wss:')}/ws/table`;

export function authenticateTable(socket) {
  if (tableUrl && socket.url === tableUrl) {
    socket.send(JSON.stringify({ type: 'auth', token: session }));
  }
}
