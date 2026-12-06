/**
 * 流放PoB2 — Cloudflare Worker entry for Workers Static Assets.
 *
 * The deployed site (liufangpob2.workers.dev) served static assets only, so
 * `apps/web/functions/api/proxy.ts` (a Cloudflare *Pages* Function) never ran and
 * /api/proxy either fell through to the SPA fallback or was rejected by the asset
 * layer. This Worker restores the /api/proxy?url=... contract the front-end
 * already calls.
 *
 * Upstream WebPoB: https://github.com/zhnpeng/WebPoB — MIT License (see LICENSE).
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
  // JSON forwarder, and accepting POST lets out-of-band probes exercise the same
  // handler as the browser does. The body is ignored.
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
    const { pathname } = new URL(request.url);
    if (pathname === '/api/proxy' || pathname === '/api/proxy/') return handleProxy(request);
    if (pathname === '/api/health' || pathname === '/api/health/') {
      return jsonResponse({ ok: true, service: 'liufangpob2', proxy: 'poe2-proxy-v1' });
    }
    if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('assets binding missing', { status: 500 });
  },
};
