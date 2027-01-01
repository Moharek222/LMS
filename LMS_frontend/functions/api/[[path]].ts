// Cloudflare Pages Function: proxies /api/* on the Pages domain to the Render backend.
// Place at: <Pages project root>/functions/api/[[path]].ts
//   - if the Pages project root is LMS_frontend  ->  LMS_frontend/functions/api/[[path]].ts
//   - if it builds from the repo root            ->  functions/api/[[path]].ts
//
// The browser then only talks to elsadek-platform.pages.dev, so the blocked
// onrender.com host is never contacted from the phone, and there is no CORS hop.

type Env = { API_ORIGIN?: string };

const DEFAULT_ORIGIN = 'https://lms-1ji4.onrender.com';
const TIMEOUT_MS = 25_000;

export const onRequest = async (context: any): Promise<Response> => {
  const { request, params, env } = context;
  const origin = (env?.API_ORIGIN || DEFAULT_ORIGIN).replace(/\/+$/, '');

  const incoming = new URL(request.url);
  const rest = Array.isArray(params?.path) ? params.path.join('/') : (params?.path || '');
  const target = new URL(`${origin}/api/${rest}`);
  target.search = incoming.search;

  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('origin');
  headers.delete('referer');
  headers.delete('accept-encoding');
  headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');
  headers.set('X-Forwarded-Proto', incoming.protocol.replace(':', ''));

  const init: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
    init.duplex = 'half';
  }

  let upstream: Response;
  try {
    upstream = await fetch(target.toString(), init);
  } catch {
    return new Response(
      JSON.stringify({ message: 'The API is not reachable right now. Please try again.' }),
      { status: 504, headers: { 'content-type': 'application/json; charset=utf-8' } }
    );
  }

  const outHeaders = new Headers(upstream.headers);
  outHeaders.delete('content-encoding');
  outHeaders.delete('content-length');
  outHeaders.delete('transfer-encoding');
  outHeaders.delete('connection');
  outHeaders.delete('access-control-allow-origin');
  outHeaders.delete('access-control-allow-credentials');

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders,
  });
};
