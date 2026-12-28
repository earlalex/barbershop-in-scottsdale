/**
 * functions/api/place-photo.js
 * Edge photo proxy for Google Places API (New) licensed business photography.
 * Keeps GOOGLE_API_KEY strictly server-side and caches resized photos at Cloudflare edge.
 */

export async function onRequestGet({ request, env }) {
  if (!env || !env.GOOGLE_API_KEY) {
    return new Response('Google Places API key not configured', { status: 404 });
  }
  const url = new URL(request.url);
  const name = url.searchParams.get('name') || '';
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) {
    return new Response('Invalid photo reference', { status: 400 });
  }

  const target = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=900&key=${encodeURIComponent(env.GOOGLE_API_KEY)}`;
  const upstream = await fetch(target, { redirect: 'follow' });
  if (!upstream.ok) {
    return new Response('Upstream photo unavailable', { status: 502 });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || 'image/jpeg',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
}
