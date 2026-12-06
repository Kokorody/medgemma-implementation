/**
 * ArisMom Cloudflare Edge Proxy Worker (`aris.mom` / `staging.aris.mom` -> Jakarta Cloud Run)
 *
 * Security & Streaming Guarantees:
 * 1. Fails closed (HTTP 500) if `CLOUD_RUN_ORIGIN` or `EDGE_AUTH_SECRET` is unset.
 * 2. Canonical 301 redirect from `www.aris.mom` -> `https://aris.mom`.
 * 3. Strips any client-forged `X-Edge-Auth` header and injects the Worker secret `X-Edge-Auth`
 *    so `backend/main.py:get_real_client_ip()` trusts `CF-Connecting-IP` ONLY from this Worker.
 * 4. Preserves Cloudflare's edge-verified `CF-Connecting-IP` to the external `*.run.app` origin.
 * 5. Streams `upstream.body` directly without buffering so `/api/chat` SSE tokens arrive immediately.
 * 6. Rewrites upstream `Location` headers on 3xx redirects so `*.run.app` hostnames never leak.
 */

export default {
  async fetch(request, env) {
    if (!env.CLOUD_RUN_ORIGIN || !env.EDGE_AUTH_SECRET) {
      return new Response(
        JSON.stringify({
          error: true,
          status_code: 500,
          detail: "Edge proxy misconfigured: CLOUD_RUN_ORIGIN or EDGE_AUTH_SECRET missing.",
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    const incomingUrl = new URL(request.url);

    if (incomingUrl.hostname === "www.aris.mom") {
      incomingUrl.hostname = "aris.mom";
      incomingUrl.protocol = "https:";
      return Response.redirect(incomingUrl.toString(), 301);
    }

    const origin = new URL(env.CLOUD_RUN_ORIGIN);
    const targetUrl = new URL(incomingUrl.pathname + incomingUrl.search, origin);

    const headers = new Headers(request.headers);
    // Strip any incoming spoofed auth/host headers before setting trusted edge headers
    headers.delete("x-edge-auth");
    headers.delete("host");

    const verifiedClientIp = request.headers.get("CF-Connecting-IP");
    if (verifiedClientIp) {
      headers.set("CF-Connecting-IP", verifiedClientIp);
    } else {
      headers.delete("cf-connecting-ip");
    }

    headers.set("X-Edge-Auth", env.EDGE_AUTH_SECRET);
    headers.set("X-Forwarded-Host", incomingUrl.host);
    headers.set("X-Forwarded-Proto", "https");

    const isBodyless = request.method === "GET" || request.method === "HEAD";
    const upstream = await fetch(targetUrl.toString(), {
      method: request.method,
      headers,
      body: isBodyless ? undefined : request.body,
      redirect: "manual",
    });

    const respHeaders = new Headers(upstream.headers);
    const location = respHeaders.get("Location");
    if (location) {
      try {
        const locUrl = new URL(location, origin);
        if (locUrl.hostname === origin.hostname) {
          locUrl.hostname = incomingUrl.hostname;
          locUrl.protocol = "https:";
          respHeaders.set("Location", locUrl.toString());
        }
      } catch {
        // Relative Location header; leave untouched
      }
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: respHeaders,
    });
  },
};
