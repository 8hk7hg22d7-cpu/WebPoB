/**
 * 流放PoB2 — Cloudflare Workers entry (Workers Static Assets).
 *
 * Why this file exists: the deployed site (liufangpob2.workers.dev) is a
 * Workers Static Assets deployment, so `apps/web/functions/api/proxy.ts`
 * (a Cloudflare *Pages* Function) never executed and /api/proxy fell through
 * to the SPA fallback. This Worker restores the `/api/proxy?url=...` contract
 * the front-end already calls, and serves the static build via ASSETS.
 *
 * Upstream WebPoB: https://github.com/zhnpeng/WebPoB — MIT License, see LICENSE.
 */
const ALLOWED_SUFFIXES = ['poe.ninja', 'pobb.in', 'pathofexile.com'];
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-max-age': '86400',
};

function jsonResponse(payload, status, extraHeaders) {
  const headers = new Headers(CORS_HEADERS);
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  if (extraHeaders) {
    for (const key of Object.keys(extraHeaders)) headers.set(key, extraHeaders[key]);
  }
  return new Response(JSON.stringify(payload), { status: status || 200, headers });
}

function hostAllowed(hostname) {
  const host = String(hostname || '').toLowerCase();
  return ALLOWED_SUFFIXES.some((suffix) => host === suffix || host.endsWith('.' + suffix));
}

function normalizeTarget(raw) {
  if (!raw) return null;
  let value = String(raw).trim();
  if (value.startsWith('//')) value = 'https:' + value;
  if (!/^https?:\/\//i.test(value)) value = 'https://' + value;
  let parsed;
  try {
    parsed = new URL(value);
  } catch (err) {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (!hostAllowed(parsed.hostname)) return null;
  return parsed;
}

function looksLikeJson(buffer) {
  if (!buffer || buffer.byteLength === 0) return false;
  const head = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 64));
  for (let i = 0; i < head.length; i += 1) {
    const code = head[i];
    if (code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) continue;
    return code === 0x7b || code === 0x5b;
  }
  return false;
}

async function handleProxy(request) {
  const requestUrl = new URL(request.url);
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  // POST is accepted and handled exactly like GET: this endpoint is a read-only
  // JSON forwarder, and accepting POST lets out-of-band probes (GitHub webhook
  // deliveries, which can only POST) exercise the very same handler the browser does.
  if (method !== 'GET' && method !== 'HEAD' && method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }
  const target = normalizeTarget(requestUrl.searchParams.get('url'));
  if (!target) {
    return jsonResponse(
      { error: 'invalid_url', detail: 'url param missing, malformed, or outside the allowlist', allowlist: ALLOWED_SUFFIXES },
      400,
    );
  }
  let upstream;
  try {
    upstream = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'user-agent': BROWSER_UA,
        accept: 'application/json, text/plain, */*',
        'accept-language': 'en-US,en;q=0.9,zh-CN;q=0.8',
      },
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    return jsonResponse(
      { error: 'upstream_unreachable', target: target.hostname, detail: String((err && err.message) || err) },
      502,
    );
  }
  let body = new ArrayBuffer(0);
  try {
    body = await upstream.arrayBuffer();
  } catch (err) {
    body = new ArrayBuffer(0);
  }
  const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
  const jsonish = looksLikeJson(body);
  if (!upstream.ok && !jsonish) {
    let text = '';
    try {
      text = new TextDecoder().decode(body).slice(0, 400);
    } catch (err) {
      text = '';
    }
    return jsonResponse(
      { error: 'upstream_error', status: upstream.status, target: target.hostname, body: text },
      502,
    );
  }
  const headers = new Headers(CORS_HEADERS);
  headers.set('content-type', jsonish ? 'application/json; charset=utf-8' : upstreamType || 'application/octet-stream');
  headers.set('cache-control', 'public, max-age=60');
  headers.set('x-webpob-proxy', 'poe2-proxy-v1');
  headers.set('x-webpob-target', target.hostname);
  headers.set('x-webpob-upstream-status', String(upstream.status));
  return new Response(method === 'HEAD' ? null : body, { status: upstream.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/proxy' || url.pathname === '/api/proxy/') return handleProxy(request);
    if (url.pathname === '/api/health' || url.pathname === '/api/health/') {
      return jsonResponse({ ok: true, service: 'liufangpob2', proxy: 'poe2-proxy-v1' });
    }
    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'not_found', path: url.pathname }, 404);
    }
    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
      return new Response('assets binding missing', { status: 500 });
    }
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) return assetResponse;
    // SPA fallback, handled here instead of via assets.not_found_handling so the
    // config only uses the long-standing fields (main + assets.directory + binding).
    const acceptsHtml = (request.headers.get('accept') || '').includes('text/html');
    if (request.method === 'GET' && acceptsHtml) {
      const indexUrl = new URL('/', url);
      return env.ASSETS.fetch(new Request(indexUrl.toString(), { method: 'GET', headers: request.headers }));
    }
    return assetResponse;
  },
};
