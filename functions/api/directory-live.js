/**
 * functions/api/directory-live.js
 * Plug-and-play Cloudflare Pages Function for BarbershopInScottsdale.com.
 *
 * Zero-key behavior: returns { ok: true, liveEnriched: false } cleanly with 200 OK.
 * When GOOGLE_API_KEY (Google Places API New) or YELP_API_KEY (Yelp Fusion) is set
 * in Cloudflare Pages Environment Variables, enriches directory shops with live
 * ratings, review counts, openNow status, and licensed shop photography (cached 6h).
 */

function normalizeName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|barbershop|barber|shop|scottsdale|az|llc)\b/g, '')
    .trim();
}

export async function onRequestGet({ request, env }) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=1800, s-maxage=21600',
    'Access-Control-Allow-Origin': '*',
  };

  const url = new URL(request.url);
  const area = url.searchParams.get('area') || 'Scottsdale, AZ';

  // Option 1: Google Places API (New) — Live Ratings, Reviews, Open-Now & Licensed Photos
  if (env && env.GOOGLE_API_KEY) {
    try {
      const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': env.GOOGLE_API_KEY,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.regularOpeningHours.openNow,places.websiteUri,places.googleMapsUri,places.photos,places.location',
        },
        body: JSON.stringify({
          textQuery: `barbershop in ${area}`,
          maxResultCount: 20,
          rankPreference: 'RELEVANCE',
        }),
      });

      if (resp.ok) {
        const data = await resp.json();
        const enriched = {};
        for (const p of data.places || []) {
          const key = normalizeName(p.displayName?.text);
          if (!key) continue;
          const photoName = p.photos?.[0]?.name || '';
          enriched[key] = {
            source: 'Google Places',
            name: p.displayName?.text || '',
            rating: p.rating || null,
            reviewCount: p.userRatingCount || 0,
            openNow: typeof p.regularOpeningHours?.openNow === 'boolean' ? p.regularOpeningHours.openNow : null,
            mapsUrl: p.googleMapsUri || '',
            website: p.websiteUri || '',
            lat: p.location?.latitude || null,
            lng: p.location?.longitude || null,
            photoUrl: photoName ? `/api/place-photo?name=${encodeURIComponent(photoName)}` : '',
          };
        }
        return new Response(
          JSON.stringify({
            ok: true,
            liveEnriched: true,
            provider: 'google-places-new',
            updatedAt: new Date().toISOString(),
            shops: enriched,
          }),
          { status: 200, headers }
        );
      }
    } catch (err) {
      // Fall through to Yelp or static fallback
    }
  }

  // Option 2: Yelp Fusion API — Live Ratings, Reviews, Photos & Open Status
  if (env && env.YELP_API_KEY) {
    try {
      const yUrl = new URL('https://api.yelp.com/v3/businesses/search');
      yUrl.searchParams.set('location', area);
      yUrl.searchParams.set('categories', 'barbers');
      yUrl.searchParams.set('limit', '50');
      const resp = await fetch(yUrl.toString(), {
        headers: { Authorization: `Bearer ${env.YELP_API_KEY}` },
      });
      if (resp.ok) {
        const data = await resp.json();
        const enriched = {};
        for (const b of data.businesses || []) {
          const key = normalizeName(b.name);
          if (!key) continue;
          enriched[key] = {
            source: 'Yelp',
            name: b.name,
            rating: b.rating || null,
            reviewCount: b.review_count || 0,
            openNow: typeof b.is_closed === 'boolean' ? !b.is_closed : null,
            mapsUrl: b.url || '',
            lat: b.coordinates?.latitude || null,
            lng: b.coordinates?.longitude || null,
            photoUrl: b.image_url || '',
          };
        }
        return new Response(
          JSON.stringify({
            ok: true,
            liveEnriched: true,
            provider: 'yelp-fusion',
            updatedAt: new Date().toISOString(),
            shops: enriched,
          }),
          { status: 200, headers }
        );
      }
    } catch (err) {
      // Fall through cleanly
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      liveEnriched: false,
      provider: 'static-curated',
      availableConnectors: ['GOOGLE_API_KEY (Google Places API New)', 'YELP_API_KEY (Yelp Fusion API)'],
      shops: {},
    }),
    { status: 200, headers }
  );
}
