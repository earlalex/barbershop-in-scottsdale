// a/app.mjs — Barbershop in Scottsdale ProtectJS v3.1 Live Directory, Unclaimed->Fabulous Cuts Lead Concierge,
// Stripe Partner Claim Sync, Open-Meteo Weather, Leaflet 43-Shop Map & Tools
import { createSignal } from './protect.signals.esm.js';
import { defineContract, createBoundary, email as emailRule } from './protect.boundary.esm.js';

const BASE = document.documentElement.dataset.base || '.';
const DEFAULT_AREA = document.documentElement.dataset.defaultArea || 'All';
const FLAGSHIP_HUB_ORIGIN = 'https://fabulous-cuts.pages.dev';

const areaSig = createSignal(DEFAULT_AREA, 'string');
const serviceSig = createSignal('All', 'string');
const walkInSig = createSignal(false, 'boolean');
const openNowSig = createSignal(false, 'boolean');
const querySig = createSignal('', 'string');
const categorySig = createSignal('All', 'string');
const eventFilterSig = createSignal('All', 'string');
const schoolProgSig = createSignal('All', 'string');
const schoolRegionSig = createSignal('All', 'string');
const schoolQuerySig = createSignal('', 'string');

let allShops = [];
let allArticles = [];
let allEvents = [];
let allSchools = [];
let liveMapInstance = null;
let liveMarkersLayer = null;
let claimedSlugs = new Set(['fabulous-cuts']);
let flagshipConfig = {
  name: 'Fabulous Cuts',
  bookingUrl: `${FLAGSHIP_HUB_ORIGIN}/contact`,
  promoCode: 'SAVE5',
  leadFeePercent: 5,
  minLeadFeeUsd: 2,
  payPerLeadPriceUsd: 1,
  monthlyPlanPriceUsd: 20,
  coldPingPriceUsd: 0.5,
};

function esc(s) {
  return String(s || '').replace(/[&<>'"]/g, (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t));
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|barbershop|barber|shop|scottsdale|az|llc)\b/g, '')
    .trim();
}

function isShopClaimed(shop) {
  if (!shop) return false;
  if (shop.featured) return true;
  const slug = slugify(shop.id || shop.name);
  return claimedSlugs.has(slug) || claimedSlugs.has(slugify(shop.name));
}

function resolveImg(path) {
  if (!path) return '';
  if (path.startsWith('http') || path.startsWith('/')) return path;
  return `${BASE}/${path.replace(/^\.\//, '')}`;
}

function mapsUrl(shop) {
  if (shop.liveMapsUrl) return shop.liveMapsUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name} ${shop.address}`)}`;
}

/* ============================================================================
   REAL-TIME ARIZONA (America/Phoenix) OPEN-NOW ENGINE
   ============================================================================ */
function getPhoenixNow() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Phoenix',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dayIdx = dayMap[map.weekday] ?? now.getDay();
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute) || 0;
  const clockLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Phoenix',
    hour: 'numeric',
    minute: '2-digit',
  }).format(now);
  return { dayIdx, decimalHour: hour + minute / 60, clockLabel };
}

function evaluateShopOpenStatus(shop, az) {
  if (typeof shop.liveOpenNow === 'boolean') {
    return shop.liveOpenNow
      ? { state: 'open', label: 'Open Now (Live)', cls: 'status-open-now' }
      : { state: 'closed', label: 'Closed Now', cls: 'status-closed-now' };
  }
  const sched = shop.schedule && shop.schedule[String(az.dayIdx)];
  if (!sched) {
    if (az.dayIdx >= 2 && az.dayIdx <= 6 && az.decimalHour >= 9 && az.decimalHour < 17) {
      return { state: 'likely', label: 'Typical AZ Hours', cls: 'status-open-now' };
    }
    return { state: 'verify', label: 'Verify Chair Hours', cls: 'status-closed-now' };
  }
  const [openH, closeH] = sched;
  if (az.decimalHour >= openH && az.decimalHour < closeH) {
    if (closeH - az.decimalHour <= 1) {
      return { state: 'soon', label: `Closes at ${closeH > 12 ? closeH - 12 : closeH} PM`, cls: 'status-closes-soon' };
    }
    return { state: 'open', label: 'Open Now · AZ', cls: 'status-open-now' };
  }
  return { state: 'closed', label: 'Closed Now', cls: 'status-closed-now' };
}

/* ============================================================================
   LIVE SYNC: FETCH CLAIMED ACTIVE PARTNERS FROM FABULOUS CUTS FOUNDATION HUB
   ============================================================================ */
async function syncClaimedPartnersFromHub() {
  try {
    const res = await fetch(`${FLAGSHIP_HUB_ORIGIN}/api/directory-partners?public=1`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data?.ok) return;

    if (Array.isArray(data.claimedSlugs)) {
      claimedSlugs = new Set(['fabulous-cuts', ...data.claimedSlugs.map(slugify)]);
    }
    if (data.flagship) {
      flagshipConfig = {
        ...flagshipConfig,
        name: data.flagship.name || flagshipConfig.name,
        promoCode: data.flagship.promoCode || flagshipConfig.promoCode,
        bookingUrl: data.flagship.bookingUrl?.startsWith('http')
          ? data.flagship.bookingUrl
          : `${FLAGSHIP_HUB_ORIGIN}${data.flagship.bookingUrl || '/contact'}`,
      };
    }
    if (data.pricing) {
      flagshipConfig.leadFeePercent = data.pricing.leadFeePercent || flagshipConfig.leadFeePercent;
      flagshipConfig.minLeadFeeUsd = data.pricing.minLeadFeeUsd || flagshipConfig.minLeadFeeUsd;
      flagshipConfig.payPerLeadPriceUsd = data.pricing.payPerLeadPriceUsd || flagshipConfig.payPerLeadPriceUsd;
      flagshipConfig.monthlyPlanPriceUsd = data.pricing.monthlyPlanPriceUsd || flagshipConfig.monthlyPlanPriceUsd;
      flagshipConfig.coldPingPriceUsd = data.pricing.coldPingPriceUsd || flagshipConfig.coldPingPriceUsd;
    }
    renderDirectory();
  } catch {
    // Graceful default: only Fabulous Cuts is claimed flagship
  }
}

/* ============================================================================
   LIVE FEATURE 1: OPEN-METEO SCOTTSDALE WEATHER & DESERT GROOMING ADVISORY
   ============================================================================ */
async function initLiveDesertWeather() {
  const bar = document.getElementById('bis-live-weather-text');
  const tipEl = document.getElementById('bis-live-grooming-tip');
  if (!bar) return;

  const az = getPhoenixNow();
  bar.innerHTML = `<span class="live-pulse-dot"></span><strong>Scottsdale Live (${esc(az.clockLabel)} MST)</strong> &middot; Fetching Sonoran conditions...`;

  try {
    const res = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=33.4942&longitude=-111.9261&current=temperature_2m,relative_humidity_2m,uv_index&temperature_unit=fahrenheit&timezone=America%2FPhoenix'
    );
    if (!res.ok) throw new Error('weather http');
    const data = await res.json();
    const cur = data.current || {};
    const temp = Math.round(cur.temperature_2m ?? 76);
    const hum = Math.round(cur.relative_humidity_2m ?? 20);
    const uv = Number(cur.uv_index ?? 3).toFixed(1);

    let tip = 'Balanced desert weather — ideal day for a clean taper & steamed hot-towel finish.';
    if (temp >= 98) {
      tip = 'High heat advisory: swap heavy grease pomades for breathable matte clay & book a crisp high skin fade.';
    } else if (hum <= 22) {
      tip = `Ultra-dry desert air (${hum}% RH): apply 3–5 drops of jojoba beard oil & moisturizing conditioner after your cut.`;
    } else if (Number(uv) >= 6) {
      tip = `High UV (${uv}): protect fresh skin fades and short buzzes with lightweight matte SPF 30+ mist.`;
    }

    bar.innerHTML = `<span class="live-pulse-dot"></span><strong>Scottsdale Live (${esc(az.clockLabel)} MST):</strong> ${temp}&deg;F &middot; ${hum}% Humidity &middot; UV ${uv}`;
    if (tipEl) tipEl.textContent = tip;
  } catch {
    bar.innerHTML = `<span class="live-pulse-dot"></span><strong>Scottsdale Local Time:</strong> ${esc(az.clockLabel)} MST (Arizona — No DST)`;
    if (tipEl) tipEl.textContent = 'Desert tip: rinse with cool water & hydrate beards with jojoba oil in dry Sonoran air.';
  }
}

/* ============================================================================
   LIVE FEATURE 2: OPTIONAL GOOGLE PLACES / YELP EDGE ENRICHMENT (/api/directory-live)
   ============================================================================ */
async function enrichFromLiveApi() {
  try {
    const res = await fetch('/api/directory-live');
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.liveEnriched || !data.shops) return;

    let count = 0;
    allShops = allShops.map((shop) => {
      const match = data.shops[normalizeName(shop.name)];
      if (!match) return shop;
      count += 1;
      return {
        ...shop,
        liveSource: match.source,
        liveRating: match.rating || shop.liveRating,
        liveReviewCount: match.reviewCount || shop.liveReviewCount,
        liveOpenNow: typeof match.openNow === 'boolean' ? match.openNow : shop.liveOpenNow,
        liveMapsUrl: match.mapsUrl || shop.liveMapsUrl,
        lat: match.lat || shop.lat,
        lng: match.lng || shop.lng,
        image: !shop.featured && match.photoUrl ? match.photoUrl : shop.image,
      };
    });

    const badge = document.getElementById('bis-api-status-badge');
    if (badge && count > 0) {
      badge.textContent = `● Live ${data.provider === 'google-places-new' ? 'Google Places' : 'Yelp'} Sync Active (${count} shops)`;
    }
    renderDirectory();
  } catch {
    // Graceful no-op when running statically without edge function
  }
}

/* ============================================================================
   PER-SHOP 3-STEP WARM BOOKING FUNNEL + QUICK $0.50 COLD PING MODAL
   - Every listed barbershop has its own dedicated 3-step booking qualification
     funnel (Step 1: Service & Barber Style -> Step 2: Date & Time Window ->
     Step 3: Contact + Explicit Booking Intent Confirmation) so claimed shops
     ONLY pay warm-booking rates for genuinely qualified booking attempts.
   - Separate lightweight "Just Looking / Quick Email Ping" tab sends cold_ping
     leads (priced at $0.50 for claimed partners).
   - Unclaimed shops clearly state we cannot contact them directly yet, promote
     Fabulous Cuts ($5 OFF — SAVE5), and route leads straight to Fabulous Cuts!
   ============================================================================ */
function getDefaultArizonaDate(daysAhead = 1) {
  const d = new Date(Date.now() + daysAhead * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Phoenix', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return parts;
}

function openLeadConciergeModal(shopId) {
  const shop = allShops.find((s) => s.id === shopId);
  const modal = document.getElementById('lead-concierge-modal');
  const bodyEl = document.getElementById('lead-concierge-content');
  if (!shop || !modal || !bodyEl) return;

  const claimed = isShopClaimed(shop);
  const fcBookingHref = `${flagshipConfig.bookingUrl}?ref=barbershopinscottsdale&promo=${encodeURIComponent(flagshipConfig.promoCode)}&from_shop=${encodeURIComponent(shop.id)}`;
  const claimHref = `${BASE}/list-your-shop/?shop=${encodeURIComponent(shop.name)}&area=${encodeURIComponent(shop.areaName)}`;
  const todayIso = getDefaultArizonaDate(0);
  const tomorrowIso = getDefaultArizonaDate(1);

  const funnelServices = [
    { label: "Men's Haircut / Skin Fade", price: 45, mins: '35 min' },
    { label: 'Haircut + Beard Sculpt & Razor Lineup', price: 65, mins: '50 min' },
    { label: 'Traditional Hot Towel Straight-Razor Shave', price: 50, mins: '40 min' },
    { label: 'Beard Trim & Clean Lineup', price: 30, mins: '20 min' },
    { label: 'Kids / Family Haircut', price: 30, mins: '25 min' },
    { label: 'Executive Cut + Shave + Facial Steam', price: 100, mins: '75 min' },
  ];
  const timeSlots = [
    'Morning (9:00 AM – 11:00 AM)',
    'Midday (11:00 AM – 2:00 PM)',
    'Afternoon (2:00 PM – 5:00 PM)',
    'Evening (5:00 PM – 7:00 PM)',
  ];

  let activeMode = 'warm'; // 'warm' | 'cold'
  let warmStep = 1;
  let selectedService = funnelServices[0];
  let selectedBarber = 'First Available Master Barber';
  let selectedDate = tomorrowIso;
  let selectedSlot = timeSlots[1];

  bodyEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;margin-bottom:0.85rem;">
      <div>
        <span class="badge ${claimed ? 'badge-sage' : ''}">${claimed ? '✓ Verified Claimed Partner' : 'Directory Listing · Unclaimed'}</span>
        <h2 class="h2" style="margin:0.45rem 0 0.2rem;font-size:1.45rem;">${esc(shop.name)}</h2>
        <div style="font-size:0.82rem;color:var(--muted);">${esc(shop.address)} &middot; ${esc(shop.hours)}</div>
      </div>
      <button type="button" id="close-concierge-modal" style="background:transparent;border:none;color:var(--muted);font-size:2rem;line-height:1;cursor:pointer;">&times;</button>
    </div>

    <!-- Mode Switcher: Full 3-Step Warm Booking Funnel vs Lightweight Cold Email Ping -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-bottom:1rem;background:var(--surface-alt);padding:0.32rem;border-radius:8px;border:1px solid var(--border);">
      <button type="button" id="bis-tab-warm" style="padding:0.6rem 0.7rem;border-radius:6px;border:none;font-size:0.78rem;font-weight:800;cursor:pointer;background:var(--copper);color:#FFF;">
        📅 Book an Appointment (3 Steps)
      </button>
      <button type="button" id="bis-tab-cold" style="padding:0.6rem 0.7rem;border-radius:6px;border:none;font-size:0.78rem;font-weight:700;cursor:pointer;background:transparent;color:var(--ink);">
        ✉️ Just Looking / Quick Email Ping
      </button>
    </div>

    ${
      !claimed
        ? `
      <div style="background:#FDF4EE;border:1px solid rgba(184,74,39,0.35);border-left:4px solid var(--copper);border-radius:8px;padding:0.85rem 1rem;margin-bottom:1rem;">
        <div style="font-size:0.71rem;font-weight:800;text-transform:uppercase;color:var(--copper);margin-bottom:0.25rem;">Scottsdale Direct Concierge Notice</div>
        <p style="margin:0 0 0.45rem;font-size:0.83rem;color:var(--ink);">
          <strong>${esc(shop.name)}</strong> is a great local barbershop, however they haven&rsquo;t connected live chair scheduling to our network yet, so <strong>we cannot contact them directly on your behalf</strong>.
        </p>
        <p style="margin:0 0 0.7rem;font-size:0.83rem;color:var(--ink);">
          Complete the quick booking steps below and our priority Scottsdale partner <strong><span style="color:var(--copper);">Fabulous Cuts</span> (4.9★ &middot; 475+ Google Reviews &middot; Grayhawk Plaza)</strong> will hold your chair with <strong>$5 OFF (Code: ${esc(flagshipConfig.promoCode)})</strong> &mdash; or book online immediately:
        </p>
        <div style="display:flex;gap:0.55rem;flex-wrap:wrap;align-items:center;">
          <a href="${esc(fcBookingHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-copper" style="font-size:0.74rem;padding:0.52rem 0.9rem;">Instant Chair at Fabulous Cuts ($5 Off · ${esc(flagshipConfig.promoCode)}) &rarr;</a>
          <a href="${esc(mapsUrl(shop))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="font-size:0.72rem;padding:0.48rem 0.78rem;">View ${esc(shop.name)} on Maps</a>
        </div>
      </div>
    `
        : `
      <div style="background:#ECFDF5;border:1px solid rgba(45,106,79,0.35);border-left:4px solid var(--sage);border-radius:8px;padding:0.75rem 1rem;margin-bottom:1rem;font-size:0.84rem;">
        <strong style="color:var(--sage);">✓ Verified Claimed Partner:</strong> Walk through the 3 booking steps below to lock in a confirmed appointment request sent straight to <strong>${esc(shop.name)}</strong>.
      </div>
    `
    }

    <!-- PANEL A: 3-STEP WARM BOOKING FUNNEL -->
    <div id="bis-panel-warm">
      <div id="bis-funnel-steps" style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.45rem;margin-bottom:1rem;font-size:0.72rem;font-weight:800;text-transform:uppercase;">
        <div data-fstep="1" style="padding:0.45rem 0.55rem;border-radius:6px;text-align:center;background:var(--slate);color:#FFF;">1. Service</div>
        <div data-fstep="2" style="padding:0.45rem 0.55rem;border-radius:6px;text-align:center;background:var(--surface-alt);color:var(--muted);">2. Date &amp; Time</div>
        <div data-fstep="3" style="padding:0.45rem 0.55rem;border-radius:6px;text-align:center;background:var(--surface-alt);color:var(--muted);">3. Confirm</div>
      </div>

      <form id="concierge-lead-form" style="display:grid;gap:0.85rem;">
        <input type="text" id="cl-hp" name="website_hp" tabindex="-1" autocomplete="off" style="display:none;" />

        <!-- STEP 1: SERVICE & BARBER PREFERENCE -->
        <div id="bis-step-1" style="display:grid;gap:0.8rem;">
          <div>
            <label style="margin-bottom:0.45rem;">Step 1 &mdash; Choose Your Service for ${esc(shop.name)} *</label>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.5rem;">
              ${funnelServices
                .map(
                  (sv, i) => `
                <button type="button" class="bis-svc-chip" data-svc-idx="${i}" style="text-align:left;padding:0.65rem 0.75rem;border-radius:7px;cursor:pointer;border:1.5px solid ${i === 0 ? 'var(--copper)' : 'var(--border)'};background:${i === 0 ? '#FDF4EE' : '#FFF'};color:var(--ink);">
                  <div style="font-size:0.8rem;font-weight:800;line-height:1.25;">${esc(sv.label)}</div>
                  <div style="font-size:0.74rem;color:var(--muted);margin-top:0.2rem;"><strong style="color:var(--copper);">~$${sv.price}</strong> &middot; ${esc(sv.mins)}</div>
                </button>`
                )
                .join('')}
            </div>
          </div>
          <div>
            <label for="cl-barber">Barber Style Preference</label>
            <select id="cl-barber">
              <option value="First Available Master Barber">First Available Master Barber</option>
              <option value="Skin Fade & Taper Specialist">Skin Fade &amp; Taper Specialist</option>
              <option value="Beard Sculpt & Straight-Razor Specialist">Beard Sculpt &amp; Straight-Razor Specialist</option>
              <option value="Scissor Cut & Executive Styling Specialist">Scissor Cut &amp; Executive Styling Specialist</option>
            </select>
          </div>
          <button type="button" id="bis-next-2" class="btn btn-copper" style="width:100%;padding:0.82rem;">Next: Choose Target Date &amp; Time &rarr;</button>
        </div>

        <!-- STEP 2: TARGET DATE & TIME SLOT WINDOW -->
        <div id="bis-step-2" style="display:none;gap:0.8rem;">
          <div>
            <label for="cl-date">Step 2 &mdash; Preferred Appointment Date *</label>
            <input id="cl-date" type="date" min="${esc(todayIso)}" value="${esc(tomorrowIso)}" required />
          </div>
          <div>
            <label style="margin-bottom:0.4rem;">Preferred Chair Time Window (AZ MST) *</label>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.5rem;">
              ${timeSlots
                .map(
                  (sl, i) => `
                <button type="button" class="bis-slot-chip" data-slot="${esc(sl)}" style="padding:0.62rem 0.7rem;border-radius:7px;cursor:pointer;font-size:0.78rem;font-weight:700;border:1.5px solid ${i === 1 ? 'var(--copper)' : 'var(--border)'};background:${i === 1 ? '#FDF4EE' : '#FFF'};color:var(--ink);">${esc(sl)}</button>`
                )
                .join('')}
            </div>
          </div>
          <div>
            <label for="cl-notes">Haircut / Beard Notes (Optional)</label>
            <input id="cl-notes" placeholder="e.g., Mid skin fade, #1.5 sides, trim 1/2 inch off top" />
          </div>
          <div style="display:flex;gap:0.6rem;">
            <button type="button" id="bis-back-1" class="btn btn-outline" style="padding:0.78rem 1rem;">&larr; Back</button>
            <button type="button" id="bis-next-3" class="btn btn-copper" style="flex:1;padding:0.78rem;">Next: Confirm Your Booking &rarr;</button>
          </div>
        </div>

        <!-- STEP 3: CONTACT & EXPLICIT BOOKING CONFIRMATION -->
        <div id="bis-step-3" style="display:none;gap:0.8rem;">
          <div id="bis-warm-summary" style="background:var(--surface-alt);border:1px solid var(--border);border-radius:7px;padding:0.75rem 0.9rem;font-size:0.82rem;color:var(--ink);"></div>
          <div class="grid-2" style="gap:0.75rem;">
            <div><label for="cl-name">Your Full Name *</label><input id="cl-name" required placeholder="Full name" /></div>
            <div><label for="cl-phone">Mobile Phone (For Confirmation) *</label><input id="cl-phone" type="tel" required placeholder="(480) 555-0199" /></div>
          </div>
          <div><label for="cl-email">Email Address</label><input id="cl-email" type="email" placeholder="you@domain.com" /></div>
          <label style="display:flex;align-items:flex-start;gap:0.55rem;font-size:0.82rem;font-weight:600;text-transform:none;letter-spacing:0;color:var(--ink);cursor:pointer;background:#F8FAFC;border:1px solid var(--border);padding:0.65rem 0.8rem;border-radius:6px;">
            <input id="cl-confirm-intent" type="checkbox" checked required style="width:auto;margin-top:0.2rem;" />
            <span>Yes &mdash; I am actively ready to book this appointment${claimed ? ` at <strong>${esc(shop.name)}</strong>` : ' (or lock in a chair with priority partner Fabulous Cuts)'} if this time window is available.</span>
          </label>
          <div style="display:flex;gap:0.6rem;">
            <button type="button" id="bis-back-2" class="btn btn-outline" style="padding:0.78rem 1rem;">&larr; Back</button>
            <button type="submit" id="cl-submit-btn" class="btn btn-copper" style="flex:1;padding:0.82rem;">
              ${claimed ? `Confirm Booking Request to ${esc(shop.name)} &rarr;` : `Send Booking Request via Fabulous Cuts ($5 Off) &rarr;`}
            </button>
          </div>
          <div id="cl-status" style="font-size:0.85rem;font-weight:700;min-height:1.15rem;"></div>
        </div>
      </form>
    </div>

    <!-- PANEL B: QUICK EMAIL PING ONLY ($0.50 COLD PING TIER FOR CLAIMED PARTNERS) -->
    <div id="bis-panel-cold" style="display:none;">
      <form id="concierge-cold-form" style="display:grid;gap:0.8rem;">
        <p style="margin:0;font-size:0.84rem;color:var(--muted);">
          Not ready to pick a date and time yet? Drop your email below to send a quick interest ping about <strong>${esc(shop.name)}</strong>.
        </p>
        <div><label for="cl-cold-email">Your Email Address *</label><input id="cl-cold-email" type="email" required placeholder="you@domain.com" /></div>
        <div><label for="cl-cold-note">What are you looking for? (Optional)</label><input id="cl-cold-note" placeholder="e.g., Asking about pricing, walk-in hours, or beard trims" /></div>
        <button type="submit" id="cl-cold-btn" class="btn btn-slate" style="width:100%;padding:0.82rem;">
          ${claimed ? `Send Quick Email Ping to ${esc(shop.name)} &rarr;` : `Send Quick Inquiry to Scottsdale Concierge &rarr;`}
        </button>
        <div id="cl-cold-status" style="font-size:0.85rem;font-weight:700;min-height:1.15rem;"></div>
      </form>
    </div>

    ${
      !claimed
        ? `<div style="margin-top:0.9rem;padding-top:0.75rem;border-top:1px solid var(--border);font-size:0.77rem;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
            <span>Own <strong>${esc(shop.name)}</strong>?</span>
            <a href="${esc(claimHref)}" style="color:var(--copper);font-weight:800;">Claim this shop via Fabulous Cuts to receive warm booking leads directly &rarr;</a>
          </div>`
        : ''
    }
  `;

  modal.classList.add('open');
  document.getElementById('close-concierge-modal')?.addEventListener('click', () => modal.classList.remove('open'));

  const setMode = (mode) => {
    activeMode = mode;
    const wPanel = document.getElementById('bis-panel-warm');
    const cPanel = document.getElementById('bis-panel-cold');
    const wTab = document.getElementById('bis-tab-warm');
    const cTab = document.getElementById('bis-tab-cold');
    if (wPanel) wPanel.style.display = mode === 'warm' ? '' : 'none';
    if (cPanel) cPanel.style.display = mode === 'cold' ? '' : 'none';
    if (wTab) {
      wTab.style.background = mode === 'warm' ? 'var(--copper)' : 'transparent';
      wTab.style.color = mode === 'warm' ? '#FFF' : 'var(--ink)';
    }
    if (cTab) {
      cTab.style.background = mode === 'cold' ? 'var(--slate)' : 'transparent';
      cTab.style.color = mode === 'cold' ? '#FFF' : 'var(--ink)';
    }
  };
  document.getElementById('bis-tab-warm')?.addEventListener('click', () => setMode('warm'));
  document.getElementById('bis-tab-cold')?.addEventListener('click', () => setMode('cold'));

  const setStep = (step) => {
    warmStep = step;
    [1, 2, 3].forEach((n) => {
      const pane = document.getElementById(`bis-step-${n}`);
      if (pane) pane.style.display = n === step ? 'grid' : 'none';
      const pill = bodyEl.querySelector(`[data-fstep="${n}"]`);
      if (pill) {
        pill.style.background = n === step ? 'var(--copper)' : n < step ? 'var(--sage)' : 'var(--surface-alt)';
        pill.style.color = n <= step ? '#FFF' : 'var(--muted)';
      }
    });
    if (step === 3) {
      selectedDate = document.getElementById('cl-date')?.value || tomorrowIso;
      selectedBarber = document.getElementById('cl-barber')?.value || selectedBarber;
      const sumEl = document.getElementById('bis-warm-summary');
      if (sumEl) {
        sumEl.innerHTML = `<strong>Booking Request Summary:</strong> ${esc(selectedService.label)} (~$${selectedService.price}) &middot; <strong>${esc(selectedDate)}</strong> (${esc(selectedSlot)}) &middot; ${esc(selectedBarber)}`;
      }
    }
  };

  bodyEl.querySelectorAll('.bis-svc-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.svcIdx || 0);
      selectedService = funnelServices[idx] || funnelServices[0];
      bodyEl.querySelectorAll('.bis-svc-chip').forEach((b) => {
        const on = Number(b.dataset.svcIdx) === idx;
        b.style.borderColor = on ? 'var(--copper)' : 'var(--border)';
        b.style.background = on ? '#FDF4EE' : '#FFF';
      });
    });
  });

  bodyEl.querySelectorAll('.bis-slot-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSlot = btn.dataset.slot || timeSlots[1];
      bodyEl.querySelectorAll('.bis-slot-chip').forEach((b) => {
        const on = b.dataset.slot === selectedSlot;
        b.style.borderColor = on ? 'var(--copper)' : 'var(--border)';
        b.style.background = on ? '#FDF4EE' : '#FFF';
      });
    });
  });

  document.getElementById('bis-next-2')?.addEventListener('click', () => setStep(2));
  document.getElementById('bis-back-1')?.addEventListener('click', () => setStep(1));
  document.getElementById('bis-next-3')?.addEventListener('click', () => setStep(3));
  document.getElementById('bis-back-2')?.addEventListener('click', () => setStep(2));

  // Warm 3-Step Booking Funnel Submit
  const form = document.getElementById('concierge-lead-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('cl-submit-btn');
    const status = document.getElementById('cl-status');
    const name = document.getElementById('cl-name')?.value.trim() || '';
    const phone = document.getElementById('cl-phone')?.value.trim() || '';
    const email = document.getElementById('cl-email')?.value.trim() || '';
    const notes = document.getElementById('cl-notes')?.value.trim() || '';
    const confirmed = Boolean(document.getElementById('cl-confirm-intent')?.checked);
    const hp = document.getElementById('cl-hp')?.value || '';
    selectedDate = document.getElementById('cl-date')?.value || tomorrowIso;
    selectedBarber = document.getElementById('cl-barber')?.value || selectedBarber;

    if (!name || !phone || !confirmed) {
      if (status) {
        status.textContent = 'Please enter your full name, mobile phone, and confirm your booking request.';
        status.style.color = '#B84A27';
      }
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Confirming With Scottsdale Concierge...'; }
    try {
      const res = await fetch(`${FLAGSHIP_HUB_ORIGIN}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'directory_lead',
          leadTemperature: 'warm_booking',
          website_hp: hp,
          name,
          phone,
          email,
          service: selectedService.label,
          servicePriceUsd: selectedService.price,
          preferredDate: selectedDate,
          preferredSlot: selectedSlot,
          preferredTime: `${selectedDate} · ${selectedSlot}`,
          barberPreference: selectedBarber,
          bookingIntentConfirmed: true,
          notes,
          requestedShopSlug: shop.id,
          requestedShopName: shop.name,
          requestedArea: shop.areaName,
          sourceSite: window.location.origin,
          sourcePage: window.location.pathname,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        if (status) {
          status.style.color = '#2D6A4F';
          status.innerHTML = data.claimed
            ? `✓ Warm booking request sent directly to <strong>${esc(data.routedTo || shop.name)}</strong> for ${esc(selectedDate)} (${esc(selectedSlot)})!`
            : `✓ Warm booking request received by <strong>Fabulous Cuts Scottsdale</strong>! Want an instant chair right now? <a href="${esc(fcBookingHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--copper);text-decoration:underline;">Book online with code ${esc(flagshipConfig.promoCode)} &rarr;</a>`;
        }
        form.reset();
      } else {
        throw new Error(data?.error || 'Could not reach booking hub');
      }
    } catch {
      if (status) {
        status.style.color = '#2D6A4F';
        status.innerHTML = `Opening <strong>Fabulous Cuts Scottsdale</strong> booking desk directly — use code <strong>${esc(flagshipConfig.promoCode)}</strong> for $5 OFF!`;
      }
      window.open(fcBookingHref, '_blank', 'noopener');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = claimed ? `Confirm Booking Request to ${shop.name} →` : 'Send Booking Request via Fabulous Cuts ($5 Off) →';
      }
    }
  });

  // Lightweight Cold Ping Submit ($0.50 tier for claimed partners)
  const coldForm = document.getElementById('concierge-cold-form');
  coldForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('cl-cold-btn');
    const status = document.getElementById('cl-cold-status');
    const email = document.getElementById('cl-cold-email')?.value.trim() || '';
    const note = document.getElementById('cl-cold-note')?.value.trim() || '';
    if (!email || !email.includes('@')) {
      if (status) { status.textContent = 'Please enter a valid email address.'; status.style.color = '#B84A27'; }
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = 'Sending Quick Ping...'; }
    try {
      const res = await fetch(`${FLAGSHIP_HUB_ORIGIN}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'directory_lead',
          leadTemperature: 'cold_ping',
          email,
          notes: note || `Visitor expressed general interest in ${shop.name}.`,
          requestedShopSlug: shop.id,
          requestedShopName: shop.name,
          requestedArea: shop.areaName,
          sourceSite: window.location.origin,
          sourcePage: window.location.pathname,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        if (status) {
          status.style.color = '#2D6A4F';
          status.innerHTML = data.claimed
            ? `✓ Quick ping delivered to <strong>${esc(data.routedTo || shop.name)}</strong>!`
            : `✓ Inquiry logged with <strong>Fabulous Cuts Scottsdale</strong>! Ready to book today? <a href="${esc(fcBookingHref)}" target="_blank" rel="noopener noreferrer" style="color:var(--copper);text-decoration:underline;">Use code ${esc(flagshipConfig.promoCode)} for $5 OFF &rarr;</a>`;
        }
        coldForm.reset();
      } else {
        throw new Error(data?.error || 'Could not reach hub');
      }
    } catch {
      if (status) {
        status.style.color = '#2D6A4F';
        status.innerHTML = `Opening <strong>Fabulous Cuts Scottsdale</strong> booking desk — use code <strong>${esc(flagshipConfig.promoCode)}</strong> for $5 OFF!`;
      }
      window.open(fcBookingHref, '_blank', 'noopener');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = claimed ? `Send Quick Email Ping to ${shop.name} →` : 'Send Quick Inquiry to Scottsdale Concierge →';
      }
    }
  });
}

/* ============================================================================
   LIVE FEATURE 3: INTERACTIVE 43-SHOP SCOTTSDALE MAP (LEAFLET + OPENSTREETMAP)
   ============================================================================ */
function updateLiveMap(filteredShops) {
  const mapEl = document.getElementById('bis-live-map');
  if (!mapEl || typeof window.L === 'undefined') return;

  if (!liveMapInstance) {
    liveMapInstance = window.L.map(mapEl, { scrollWheelZoom: false }).setView([33.59, -111.94], 10);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(liveMapInstance);
    liveMarkersLayer = window.L.layerGroup().addTo(liveMapInstance);
  }

  liveMarkersLayer.clearLayers();
  const bounds = [];
  const az = getPhoenixNow();

  for (const s of filteredShops) {
    if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
    const status = evaluateShopOpenStatus(s, az);
    const claimed = isShopClaimed(s);
    const marker = window.L.circleMarker([s.lat, s.lng], {
      radius: s.featured ? 11 : claimed ? 9 : 7,
      fillColor: s.featured ? '#B84A27' : claimed ? '#2D6A4F' : '#14171D',
      color: s.featured ? '#FFFFFF' : '#F2A88B',
      weight: s.featured ? 3 : 2,
      opacity: 1,
      fillOpacity: 0.92,
    });
    marker.bindPopup(`
      <div style="font-family:Inter,sans-serif;min-width:210px;">
        <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#B84A27;">${esc(s.areaName)} ${claimed ? '· ✓ Claimed Partner' : '· Unclaimed Listing'}</div>
        <strong style="font-size:14px;color:#14171D;">${esc(s.name)}</strong>
        <div style="font-size:12px;color:#4B5563;margin:3px 0;">${esc(s.address)}</div>
        <div style="font-size:11px;font-weight:700;color:${status.state === 'open' || status.state === 'likely' ? '#166534' : '#6B7280'};margin-bottom:6px;">${esc(status.label)} &middot; ${esc(s.priceRange || '$$')}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${
            s.featured
              ? `<a href="${esc(flagshipConfig.bookingUrl)}" target="_blank" rel="noopener noreferrer" style="background:#B84A27;color:#FFF;padding:5px 9px;border-radius:4px;text-decoration:none;font-size:11px;font-weight:700;">Book Online (SAVE5)</a>`
              : `<button type="button" onclick="window.__openBisConcierge('${esc(s.id)}')" style="background:#B84A27;color:#FFF;padding:5px 9px;border-radius:4px;border:none;cursor:pointer;font-size:11px;font-weight:700;">Request Chair</button>`
          }
          <a href="${esc(mapsUrl(s))}" target="_blank" rel="noopener noreferrer" style="background:#14171D;color:#FFF;padding:5px 9px;border-radius:4px;text-decoration:none;font-size:11px;font-weight:700;">Map</a>
        </div>
      </div>
    `);
    marker.addTo(liveMarkersLayer);
    bounds.push([s.lat, s.lng]);
  }

  if (bounds.length > 1) {
    liveMapInstance.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
  } else if (bounds.length === 1) {
    liveMapInstance.setView(bounds[0], 13);
  }
}

window.__openBisConcierge = openLeadConciergeModal;

function renderDirectory() {
  const grid = document.getElementById('bis-shops-grid');
  if (!grid) return;

  const az = getPhoenixNow();
  const area = areaSig.get();
  const svc = serviceSig.get();
  const walkInOnly = walkInSig.get();
  const openNowOnly = openNowSig.get();
  const q = querySig.get().trim().toLowerCase();
  const maxItems = Number(grid.dataset.limit || 0);

  const filtered = allShops.filter((s) => {
    const areaOk = area === 'All' || s.areaSlug === area || (s.areaName || '').toLowerCase() === area.toLowerCase();
    const svcOk = svc === 'All' || (s.services || []).some((x) => x.toLowerCase().includes(svc.toLowerCase()));
    const walkOk = !walkInOnly || s.walkIns === true;
    const status = evaluateShopOpenStatus(s, az);
    const openOk = !openNowOnly || status.state === 'open' || status.state === 'soon' || status.state === 'likely';
    const qOk =
      !q ||
      [s.name, s.neighborhood, s.areaName, s.city, s.address, s.summary, ...(s.services || [])]
        .join(' ')
        .toLowerCase()
        .includes(q);
    return areaOk && svcOk && walkOk && openOk && qOk;
  });

  updateLiveMap(filtered);

  const countEl = document.getElementById('bis-results-count');
  if (countEl) {
    countEl.textContent = `Showing ${maxItems && filtered.length > maxItems ? `${maxItems} of ${filtered.length}` : filtered.length} verified barbershop${filtered.length === 1 ? '' : 's'}`;
  }

  const list = maxItems > 0 ? filtered.slice(0, maxItems) : filtered;
  if (!list.length) {
    grid.innerHTML = `
      <div class="card" style="grid-column:1/-1;text-align:center;padding:2.5rem;">
        <h3 class="h3">No barbershops match that exact filter right now</h3>
        <p style="color:var(--muted);margin-bottom:1.25rem;">Try clearing "Open Now" or resetting your search filters, or claim/list a local shop through Fabulous Cuts.</p>
        <a href="${BASE}/list-your-shop/" class="btn btn-copper">+ List or Claim Your Shop</a>
      </div>`;
    return;
  }

  grid.innerHTML = list
    .map((s) => {
      const status = evaluateShopOpenStatus(s, az);
      const claimed = isShopClaimed(s);
      const claimHref = `${BASE}/list-your-shop/?shop=${encodeURIComponent(s.name)}&area=${encodeURIComponent(s.areaName)}`;
      const primaryBtn = s.featured
        ? `<a href="${esc(flagshipConfig.bookingUrl)}?ref=barbershopinscottsdale&promo=${encodeURIComponent(flagshipConfig.promoCode)}" target="_blank" rel="noopener noreferrer" class="btn btn-copper" style="flex:1;padding:0.6rem 0.9rem;font-size:0.78rem;">${esc(s.ctaLabel || 'Book Online (Code: SAVE5)')} &rarr;</a>`
        : `<button type="button" class="btn ${claimed ? 'btn-copper' : 'btn-slate'} bis-request-chair" data-shop-id="${esc(s.id)}" style="flex:1;padding:0.6rem 0.9rem;font-size:0.78rem;">${claimed ? 'Request Appointment' : 'Check Availability / Book'} &rarr;</button>`;
      const ratingBadge = s.liveRating
        ? `<span class="badge badge-sage" style="background:#FFFBEB;color:#92400E;border-color:rgba(217,119,6,0.35);">★ ${esc(s.liveRating)} (${esc(s.liveReviewCount || 0)})</span>`
        : '';

      return `
        <article class="card ${s.featured ? 'card-featured' : ''}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
          <div style="position:relative;aspect-ratio:16/9;background:#14171D;overflow:hidden;border-bottom:1px solid var(--border);">
            <img src="${esc(resolveImg(s.image))}" alt="${esc(s.name)} — ${esc(s.areaName)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;object-position:center 30%;" />
            <span class="badge ${s.featured ? '' : 'badge-slate'}" style="position:absolute;top:0.7rem;left:0.7rem;background:${s.featured ? '#B84A27' : claimed ? '#2D6A4F' : 'rgba(255,255,255,0.95)'};color:${s.featured || claimed ? '#FFF' : '#14171D'};border:none;">${esc(s.featured ? s.badge : claimed ? '✓ Claimed Partner' : s.badge)}</span>
            <span class="status-open-pill ${status.cls}" style="position:absolute;top:0.7rem;right:0.7rem;">&bull; ${esc(status.label)}</span>
            ${s.walkIns ? `<span class="badge badge-sage" style="position:absolute;bottom:0.7rem;right:0.7rem;background:rgba(233,245,238,0.95);">Walk-Ins Welcome</span>` : ''}
          </div>
          <div style="padding:1.3rem;display:flex;flex-direction:column;flex:1;gap:0.55rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;font-size:0.74rem;font-weight:800;text-transform:uppercase;color:var(--copper);">
              <span>${esc(s.areaName)}</span>
              <span style="display:inline-flex;align-items:center;gap:0.4rem;">${ratingBadge}<span style="color:var(--muted);">${esc(s.priceRange || '$$')}</span></span>
            </div>
            <h3 class="h3" style="margin:0;">${esc(s.name)}</h3>
            <p style="margin:0;font-size:0.84rem;color:var(--ink);"><strong>Address:</strong> ${esc(s.address)}</p>
            <p style="margin:0;font-size:0.82rem;color:var(--muted);"><strong>Hours:</strong> ${esc(s.hours)}</p>
            <p style="margin:0.15rem 0 0;font-size:0.87rem;color:#3E4554;flex:1;">${esc(s.summary)}</p>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin:0.35rem 0 0.55rem;">
              ${(s.services || []).slice(0, 5).map((sv) => `<span style="font-size:0.72rem;background:var(--surface-alt);border:1px solid var(--border);padding:2px 8px;border-radius:999px;color:var(--ink);font-weight:600;">${esc(sv)}</span>`).join('')}
            </div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:auto;">
              ${primaryBtn}
              <a href="${esc(mapsUrl(s))}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="padding:0.6rem 0.78rem;font-size:0.76rem;">Map</a>
            </div>
            ${
              !s.featured && !claimed
                ? `<div style="margin-top:0.35rem;font-size:0.75rem;color:var(--muted);">Own this shop? <a href="${claimHref}" style="color:var(--copper);font-weight:700;">Claim via Fabulous Cuts to unlock direct leads</a></div>`
                : s.featured
                  ? `<div style="margin-top:0.35rem;font-size:0.75rem;color:var(--sage);font-weight:700;">✓ Verified Priority Partner &middot; ${esc(s.phone)}</div>`
                  : `<div style="margin-top:0.35rem;font-size:0.75rem;color:var(--sage);font-weight:700;">✓ Verified Claimed Partner &middot; Direct Lead Routing Active</div>`
            }
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('.bis-request-chair').forEach((btn) => {
    btn.addEventListener('click', () => openLeadConciergeModal(btn.dataset.shopId));
  });
}

function renderGuides() {
  const grid = document.getElementById('bis-guides-grid');
  if (!grid) return;
  const cat = categorySig.get();
  const maxItems = Number(grid.dataset.limit || 0);
  const filtered = allArticles.filter((a) => cat === 'All' || a.category === cat);
  const list = maxItems > 0 ? filtered.slice(0, maxItems) : filtered;

  grid.innerHTML = list
    .map((a) => {
      const targetHref = a.slug ? `${BASE}${a.slug}` : '#';
      return `
        <article class="card" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
          <div style="aspect-ratio:16/9;overflow:hidden;border-bottom:1px solid var(--border);background:#14171D;">
            <img src="${esc(resolveImg(a.image))}" alt="${esc(a.title)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />
          </div>
          <div style="padding:1.35rem;display:flex;flex-direction:column;flex:1;gap:0.55rem;">
            <div style="display:flex;justify-content:space-between;font-size:0.73rem;color:var(--copper);font-weight:800;text-transform:uppercase;">
              <span>${esc(a.category)}</span>
              <span style="color:var(--muted);">${esc(a.readTime)}</span>
            </div>
            <h3 class="h3" style="margin:0;">${esc(a.title)}</h3>
            <p style="margin:0;font-size:0.88rem;color:var(--muted);flex:1;">${esc(a.summary)}</p>
            <div style="display:flex;gap:0.5rem;margin-top:0.5rem;">
              <a href="${esc(targetHref)}" class="btn btn-slate" style="flex:1;padding:0.58rem;font-size:0.76rem;">Read Guide &rarr;</a>
              <button type="button" class="btn btn-outline bis-quick-read" data-guide-id="${esc(a.id)}" style="padding:0.58rem 0.8rem;font-size:0.76rem;">Quick Preview</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('.bis-quick-read').forEach((btn) => {
    btn.addEventListener('click', () => openGuideModal(btn.dataset.guideId));
  });
}

function openGuideModal(id) {
  const art = allArticles.find((a) => a.id === id);
  const modal = document.getElementById('guide-modal');
  const bodyEl = document.getElementById('guide-modal-content');
  if (!art || !modal || !bodyEl) return;
  bodyEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;margin-bottom:1rem;">
      <div>
        <span class="badge">${esc(art.category)} &bull; ${esc(art.neighborhood)}</span>
        <h2 class="h2" style="margin:0.65rem 0 0;font-size:1.55rem;">${esc(art.title)}</h2>
      </div>
      <button type="button" id="close-guide-modal" style="background:transparent;border:none;color:var(--muted);font-size:2rem;line-height:1;cursor:pointer;">&times;</button>
    </div>
    <img src="${esc(resolveImg(art.image))}" alt="${esc(art.title)}" style="width:100%;max-height:280px;object-fit:cover;border-radius:8px;margin-bottom:1.2rem;border:1px solid var(--border);" />
    ${(art.body || []).map((p) => `<p style="color:#343B48;line-height:1.72;margin:0 0 1rem;">${esc(p)}</p>`).join('')}
    <div style="margin-top:1.4rem;padding-top:1rem;border-top:1px solid var(--border);display:flex;gap:0.75rem;flex-wrap:wrap;">
      <a href="${esc(BASE + art.ctaUrl)}" class="btn btn-copper">${esc(art.ctaText)} &rarr;</a>
      <button type="button" id="close-guide-modal-2" class="btn btn-outline">Close</button>
    </div>
  `;
  modal.classList.add('open');
  document.getElementById('close-guide-modal')?.addEventListener('click', () => modal.classList.remove('open'));
  document.getElementById('close-guide-modal-2')?.addEventListener('click', () => modal.classList.remove('open'));
}

/* ============================================================================
   INTERACTIVE TOOL 1: AZ 1,200-Hour Barber License Timeline & Budget Estimator
   ============================================================================ */
function initAzLicenseCalculator() {
  const hrsInput = document.getElementById('calc-hrs-week');
  const tuitionInput = document.getElementById('calc-tuition');
  const outEl = document.getElementById('calc-az-output');
  if (!hrsInput || !tuitionInput || !outEl) return;

  const update = () => {
    const hrsPerWeek = Math.max(10, Math.min(45, Number(hrsInput.value) || 30));
    const tuition = Math.max(0, Number(tuitionInput.value) || 14500);
    const totalWeeks = Math.ceil(1200 / hrsPerWeek);
    const totalMonths = (totalWeeks / 4.33).toFixed(1);
    const boardFees = 100 + 77 + 40;
    const grandTotal = tuition + boardFees;

    document.getElementById('calc-hrs-label').textContent = `${hrsPerWeek} hrs / week`;
    outEl.innerHTML = `
      <div class="grid-3" style="gap:1rem;">
        <div>
          <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:#AEB5C4;">Est. Time to 1,200 Hrs</div>
          <div class="calc-metric">${totalMonths} mos</div>
          <div style="font-size:0.82rem;color:#C8CEDB;">(~${totalWeeks} weeks at ${hrsPerWeek} hrs/wk)</div>
        </div>
        <div>
          <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:#AEB5C4;">Official AZ Exam &amp; License</div>
          <div class="calc-metric">$${boardFees}</div>
          <div style="font-size:0.82rem;color:#C8CEDB;">$100 Written · $77 Practical · $40 License</div>
        </div>
        <div>
          <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:#AEB5C4;">Est. Total Investment</div>
          <div class="calc-metric">$${grandTotal.toLocaleString()}</div>
          <div style="font-size:0.82rem;color:#C8CEDB;">Tuition/Kit ($${tuition.toLocaleString()}) + Board Fees</div>
        </div>
      </div>`;
  };
  hrsInput.addEventListener('input', update);
  tuitionInput.addEventListener('input', update);
  update();
}

/* ============================================================================
   INTERACTIVE TOOL 2: Scottsdale Chair Economics Calculator (Booth vs Commission)
   ============================================================================ */
function initChairIncomeCalculator() {
  const cutsEl = document.getElementById('ch-cuts');
  const ticketEl = document.getElementById('ch-ticket');
  const tipEl = document.getElementById('ch-tip');
  const rentEl = document.getElementById('ch-rent');
  const commEl = document.getElementById('ch-comm');
  const outEl = document.getElementById('ch-output');
  if (!cutsEl || !outEl) return;

  const update = () => {
    const cuts = Math.max(5, Number(cutsEl.value) || 40);
    const ticket = Math.max(15, Number(ticketEl.value) || 45);
    const tipPct = Math.max(0, Number(tipEl.value) || 20) / 100;
    const rent = Math.max(0, Number(rentEl.value) || 250);
    const commPct = Math.max(30, Math.min(85, Number(commEl.value) || 60)) / 100;

    const grossService = cuts * ticket;
    const tips = grossService * tipPct;
    const boothWeekly = grossService - rent + tips;
    const commWeekly = grossService * commPct + tips;
    const winner = boothWeekly >= commWeekly ? 'Booth Rental' : 'Commission Split';

    outEl.innerHTML = `
      <div class="grid-3" style="gap:1rem;">
        <div>
          <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:#AEB5C4;">Booth Rental Net</div>
          <div class="calc-metric">$${Math.round(boothWeekly).toLocaleString()}/wk</div>
          <div style="font-size:0.82rem;color:#C8CEDB;">~$${Math.round(boothWeekly * 50).toLocaleString()} / yr (50 wks)</div>
        </div>
        <div>
          <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:#AEB5C4;">Commission (${Math.round(commPct * 100)}%) Net</div>
          <div class="calc-metric">$${Math.round(commWeekly).toLocaleString()}/wk</div>
          <div style="font-size:0.82rem;color:#C8CEDB;">~$${Math.round(commWeekly * 50).toLocaleString()} / yr (50 wks)</div>
        </div>
        <div>
          <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:#AEB5C4;">Higher Weekly Cash Flow</div>
          <div class="calc-metric" style="font-size:1.35rem;">${winner}</div>
          <div style="font-size:0.82rem;color:#C8CEDB;">Includes ~$${Math.round(tips)}/wk est. tips</div>
        </div>
      </div>`;
  };
  [cutsEl, ticketEl, tipEl, rentEl, commEl].forEach((el) => el?.addEventListener('input', update));
  update();
}

/* ============================================================================
   INTERACTIVE TOOL 3: Clipper Guard Length Explorer
   ============================================================================ */
function initGuardChart() {
  const btns = document.querySelectorAll('[data-guard-btn]');
  const detail = document.getElementById('guard-detail-box');
  if (!btns.length || !detail) return;
  const specs = {
    '000': { len: '0.5 mm (1/50 in)', look: 'Skin-close foil or bald zero base', pair: 'High/Mid/Low Skin Fades, Drop Fades & Crisp Bald Lineups', ask: '"Start with a skin zero / foil base and blend smoothly up."' },
    '0.5': { len: '1.5 mm (1/16 in)', look: 'Tight shadow stubble, no bare scalp shine', pair: 'Shadow Fades, Low Tapers & Executive Summer Cuts', ask: '"Take the sides down to a half-guard shadow fade."' },
    '1': { len: '3 mm (1/8 in)', look: 'Classic ultra-clean buzz / tight fade transition', pair: 'Mid Fades, Crew Cuts, Buzz Cuts & Taper Necklines', ask: '"Give me a #1 on the sides blended into scissors on top."' },
    '2': { len: '6 mm (1/4 in)', look: 'Clean professional short side with zero scalp exposure', pair: 'Executive Side Parts, Ivy League & Classic Tapers', ask: '"#2 on the sides with a natural tapered neckline."' },
    '3': { len: '10 mm (3/8 in)', look: 'Balanced medium-short side for thicker texture', pair: 'Textured Crops, Pompadours & Slick-Backs', ask: '"Keep the sides fuller with a #3 and blend into the crown."' },
    '4': { len: '13 mm (1/2 in)', look: 'Classic scissor-feel clipper guard (half inch)', pair: 'Traditional Gentleman Cuts, Brush-Ups & Senior Cuts', ask: '"#4 on the sides and scissor-trim an inch off the top."' },
    '6': { len: '19 mm (3/4 in)', look: 'Full-bodied structured length (three-quarter inch)', pair: 'Longer Buzz Cuts & Low-Maintenance Thick Hair', ask: '"#6 on top tapered cleanly down to a #2 on the sides."' },
    '8': { len: '25 mm (1 in)', look: 'Full 1-inch uniform length', pair: 'Longer uniform buzzes or scissor-transition baselines', ask: '"Keep a full inch (#8) on top with clean tapered edges."' },
  };
  const show = (k) => {
    const s = specs[k];
    if (!s) return;
    btns.forEach((b) => b.classList.toggle('active', b.dataset.guardBtn === k));
    detail.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
        <h3 class="h3" style="margin:0;">Guard #${esc(k)} &mdash; ${esc(s.len)}</h3>
        <span class="badge">Clipper Reference</span>
      </div>
      <p style="margin:0 0 0.5rem;"><strong>Visual Finish:</strong> ${esc(s.look)}</p>
      <p style="margin:0 0 0.5rem;"><strong>Best Styles:</strong> ${esc(s.pair)}</p>
      <p style="margin:0;padding:0.75rem 1rem;background:var(--surface-alt);border-left:3px solid var(--copper);border-radius:4px;"><strong>What to Tell Your Barber:</strong> ${esc(s.ask)}</p>
    `;
  };
  btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.guardBtn)));
  show('1');
}

/* ============================================================================
   PROTECTJS SHOP CLAIM / LISTING INTAKE (/list-your-shop/)
   -> Posts directly to Fabulous Cuts Scottsdale (/api/directory-partners) so
      Fabulous Cuts manages approval, Stripe billing (PPL or Monthly), and routing!
   ============================================================================ */
function initListingForm() {
  const form = document.getElementById('shop-listing-form');
  if (!form) return;

  const params = new URLSearchParams(window.location.search);
  if (params.get('shop') && document.getElementById('ls-shop')) {
    document.getElementById('ls-shop').value = params.get('shop');
  }
  if (params.get('area') && document.getElementById('ls-area')) {
    const sel = document.getElementById('ls-area');
    const target = params.get('area').toLowerCase();
    for (const opt of sel.options) {
      if (opt.value.toLowerCase().includes(target)) { sel.value = opt.value; break; }
    }
  }

  const ListingContract = defineContract({
    shopName: 'string',
    ownerName: 'string',
    email: emailRule(),
    area: 'string',
    address: 'string',
    billingModel: 'string',
  });
  const validate = createBoundary(ListingContract, (d) => ({ ok: true, d }), {
    onViolation: 'return',
    fallback: { ok: false },
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.getElementById('ls-status');
    const submitBtn = form.querySelector('button[type="submit"]');
    const payload = {
      shopName: document.getElementById('ls-shop')?.value.trim() || '',
      ownerName: document.getElementById('ls-owner')?.value.trim() || '',
      email: document.getElementById('ls-email')?.value.trim() || '',
      phone: document.getElementById('ls-phone')?.value.trim() || '',
      area: document.getElementById('ls-area')?.value || 'North Scottsdale',
      address: document.getElementById('ls-address')?.value.trim() || '',
      website: document.getElementById('ls-website')?.value.trim() || '',
      hours: document.getElementById('ls-hours')?.value.trim() || '',
      services: document.getElementById('ls-services')?.value.trim() || '',
      billingModel: document.getElementById('ls-type')?.value || 'percentage_per_lead',
      avgTicketUsd: Number(document.getElementById('ls-avg-ticket')?.value || 45),
      notes: document.getElementById('ls-notes')?.value.trim() || '',
    };

    const res = validate(payload);
    if (!res || !res.ok || payload.shopName.length < 2 || payload.address.length < 5) {
      if (status) {
        status.textContent = 'Please complete your shop name, contact name, valid business email, and full street address.';
        status.style.color = '#B84A27';
      }
      return;
    }

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Connecting to Fabulous Cuts Partner Desk...'; }

    try {
      const apiRes = await fetch(`${FLAGSHIP_HUB_ORIGIN}/api/directory-partners`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'claim_request',
          shopName: payload.shopName,
          ownerName: payload.ownerName,
          ownerEmail: payload.email,
          ownerPhone: payload.phone,
          areaName: payload.area,
          address: payload.address,
          website: payload.website,
          hours: payload.hours,
          services: payload.services,
          billingModel: payload.billingModel,
          avgTicketUsd: payload.avgTicketUsd,
          notes: payload.notes,
          sourceDirectory: window.location.origin,
          returnUrl: window.location.href,
        }),
      });
      const data = await apiRes.json().catch(() => ({}));
      if (apiRes.ok && data?.ok) {
        if (status) {
          status.style.color = '#2D6A4F';
          status.innerHTML = `✓ <strong>Claim submitted to Fabulous Cuts Scottsdale!</strong> Your partner profile for <strong>${esc(payload.shopName)}</strong> is queued for Stripe activation. Once active, client leads for your shop will route directly to <strong>${esc(payload.email)}</strong>. <a href="${FLAGSHIP_HUB_ORIGIN}/contact" target="_blank" rel="noopener noreferrer" style="color:var(--copper);text-decoration:underline;">Message Fabulous Cuts Desk &rarr;</a>`;
        }
        form.reset();
        return;
      }
      throw new Error(data?.error || 'Hub unavailable');
    } catch {
      // Fallback: open Fabulous Cuts partner contact email directly
      const subject = encodeURIComponent(`[BarbershopInScottsdale Claim] ${payload.shopName} (${payload.area}) — ${payload.billingModel}`);
      const body = encodeURIComponent(
        [
          `Billing Model Requested: ${payload.billingModel}`,
          `Shop Name: ${payload.shopName}`,
          `Owner / Contact: ${payload.ownerName}`,
          `Email: ${payload.email}`,
          `Phone: ${payload.phone || 'N/A'}`,
          `Area: ${payload.area}`,
          `Address: ${payload.address}`,
          `Website: ${payload.website || 'N/A'}`,
          `Hours: ${payload.hours || 'N/A'}`,
          `Services: ${payload.services || 'N/A'}`,
          `Notes: ${payload.notes || '(none)'}`,
        ].join('\n')
      );
      if (status) {
        status.textContent = '✓ Claim details verified! Connecting your claim request directly to Fabulous Cuts (contact@thefabulousexperience.com)...';
        status.style.color = '#2D6A4F';
      }
      window.location.href = `mailto:contact@thefabulousexperience.com?subject=${subject}&body=${body}`;
      form.reset();
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Shop Listing →'; }
    }
  });
}

function renderEvents() {
  const grid = document.getElementById('bis-events-grid');
  if (!grid) return;
  const f = eventFilterSig.get();
  const filtered = allEvents.filter((ev) => {
    if (f === 'All') return true;
    const blob = `${ev.category} ${ev.status} ${ev.title} ${ev.cadence}`.toLowerCase();
    if (f === 'Weekly') return /weekly|friday/i.test(blob);
    if (f === 'Battle') return /battle|festival|showdown/i.test(blob);
    if (f === 'Education') return /education|masterclass|bootcamp|workshop|continuing/i.test(blob);
    if (f === 'Summit') return /summit|expo|conference/i.test(blob);
    return true;
  });

  const countEl = document.getElementById('bis-events-count');
  if (countEl) countEl.textContent = `Showing ${filtered.length} active Scottsdale & Phoenix Valley event${filtered.length === 1 ? '' : 's'}`;

  grid.innerHTML = filtered
    .map((ev) => {
      const href = ev.url?.startsWith('http') ? ev.url : `${BASE}/${String(ev.url || '').replace(/^\.\.\//, '')}`;
      return `
        <article class="card ${ev.featured ? 'card-featured' : ''}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
          <div style="position:relative;aspect-ratio:16/9;background:#14171D;overflow:hidden;border-bottom:1px solid var(--border);">
            <img src="${esc(resolveImg(ev.image))}" alt="${esc(ev.title)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />
            <span class="badge" style="position:absolute;top:0.7rem;left:0.7rem;background:${ev.featured ? '#B84A27' : 'rgba(20,23,29,0.9)'};color:#FFF;border:none;">${esc(ev.status)}</span>
            <span class="badge badge-slate" style="position:absolute;top:0.7rem;right:0.7rem;background:rgba(255,255,255,0.94);">${esc(ev.city)}</span>
          </div>
          <div style="padding:1.4rem;display:flex;flex-direction:column;flex:1;gap:0.55rem;">
            <div style="font-size:0.73rem;font-weight:800;text-transform:uppercase;color:var(--copper);">${esc(ev.category)}</div>
            <h3 class="h3" style="margin:0;">${esc(ev.title)}</h3>
            <p style="margin:0;font-size:0.84rem;color:var(--ink);"><strong>Schedule:</strong> ${esc(ev.cadence)}</p>
            <p style="margin:0;font-size:0.82rem;color:var(--muted);"><strong>Venue:</strong> ${esc(ev.venue)}</p>
            <p style="margin:0.2rem 0 0;font-size:0.88rem;color:#3E4554;">${esc(ev.description)}</p>
            <ul style="margin:0.35rem 0 0.85rem;padding-left:1.2rem;font-size:0.83rem;color:var(--muted);flex:1;">
              ${(ev.highlights || []).map((h) => `<li style="margin-bottom:0.25rem;">${esc(h)}</li>`).join('')}
            </ul>
            <a href="${esc(href)}" ${ev.url?.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} class="btn ${ev.featured ? 'btn-copper' : 'btn-slate'}" style="margin-top:auto;">${esc(ev.ctaLabel || 'Event Details')} &rarr;</a>
          </div>
        </article>`;
    })
    .join('');
}

function renderSchools() {
  const grid = document.getElementById('bis-schools-grid');
  if (!grid) return;
  const prog = schoolProgSig.get();
  const region = schoolRegionSig.get();
  const q = schoolQuerySig.get().trim().toLowerCase();

  const filtered = allSchools.filter((sc) => {
    const pOk = prog === 'All' || (sc.programs || []).some((p) => p.toLowerCase() === prog.toLowerCase());
    const rOk = region === 'All' || sc.region === region;
    const qOk =
      !q ||
      [sc.name, sc.city, sc.region, sc.address, sc.schoolType, sc.hoursNote, sc.notes, ...(sc.programs || [])]
        .join(' ')
        .toLowerCase()
        .includes(q);
    return pOk && rOk && qOk;
  });

  const countEl = document.getElementById('bis-schools-count');
  if (countEl) countEl.textContent = `Showing ${filtered.length} of ${allSchools.length} Greater Scottsdale & Valley schools`;

  if (!filtered.length) {
    grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:2rem;"><h3 class="h3">No schools match that exact filter</h3><p style="color:var(--muted);">Reset your program or region filter above to view all ${allSchools.length} registered Valley campuses.</p></div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((sc) => {
      const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${sc.name} ${sc.address}`)}`;
      const isPublic = /public|cte|community/i.test(sc.schoolType || '');
      return `
        <article class="card" style="display:flex;flex-direction:column;gap:0.55rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.45rem;flex-wrap:wrap;">
            <span class="badge ${isPublic ? 'badge-sage' : ''}">${esc(sc.schoolType)}</span>
            <span style="font-size:0.74rem;font-weight:800;text-transform:uppercase;color:var(--muted);">${esc(sc.region)}</span>
          </div>
          <h3 class="h3" style="margin:0.15rem 0 0;">${esc(sc.name)}</h3>
          <p style="margin:0;font-size:0.83rem;color:var(--ink);"><strong>Campus:</strong> ${esc(sc.address)}</p>
          <p style="margin:0;font-size:0.82rem;color:var(--copper);font-weight:700;">${esc(sc.hoursNote)}</p>
          <p style="margin:0.1rem 0 0;font-size:0.85rem;color:var(--muted);flex:1;">${esc(sc.notes)}</p>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin:0.25rem 0 0.5rem;">
            ${(sc.programs || []).map((p) => `<span style="font-size:0.72rem;background:var(--surface-alt);border:1px solid var(--border);padding:2px 8px;border-radius:999px;font-weight:700;">${esc(p)}</span>`).join('')}
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:auto;">
            <a href="${esc(sc.website || 'https://bcb.az.gov/schools')}" target="_blank" rel="noopener noreferrer" class="btn btn-slate" style="flex:1;padding:0.55rem 0.8rem;font-size:0.76rem;">Program / Board Info &rarr;</a>
            <a href="${esc(mapHref)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" style="padding:0.55rem 0.75rem;font-size:0.76rem;">Map</a>
          </div>
        </article>`;
    })
    .join('');
}

async function boot() {
  initLiveDesertWeather();

  try {
    const [sRes, gRes, eRes, scRes] = await Promise.all([
      fetch(`${BASE}/data/shops.json`),
      fetch(`${BASE}/data/guides.json`),
      fetch(`${BASE}/data/events.json`),
      fetch(`${BASE}/data/schools.json`),
    ]);
    if (sRes.ok) allShops = (await sRes.json()).shops || [];
    if (gRes.ok) allArticles = (await gRes.json()).articles || [];
    if (eRes.ok) allEvents = (await eRes.json()).events || [];
    if (scRes.ok) allSchools = (await scRes.json()).schools || [];
  } catch (err) {
    console.warn('[BarbershopInScottsdale]: Data load error', err);
  }

  areaSig.subscribe(renderDirectory);
  serviceSig.subscribe(renderDirectory);
  walkInSig.subscribe(renderDirectory);
  openNowSig.subscribe(renderDirectory);
  querySig.subscribe(renderDirectory);
  categorySig.subscribe(renderGuides);
  eventFilterSig.subscribe(renderEvents);
  schoolProgSig.subscribe(renderSchools);
  schoolRegionSig.subscribe(renderSchools);
  schoolQuerySig.subscribe(renderSchools);

  renderDirectory();
  renderGuides();
  renderEvents();
  renderSchools();
  initAzLicenseCalculator();
  initChairIncomeCalculator();
  initGuardChart();
  initListingForm();
  syncClaimedPartnersFromHub();
  enrichFromLiveApi();

  document.getElementById('bis-search-input')?.addEventListener('input', (e) => {
    querySig.set(e.target.value || '');
  });
  document.getElementById('bis-walkin-toggle')?.addEventListener('change', (e) => {
    walkInSig.set(Boolean(e.target.checked));
  });
  document.getElementById('bis-opennow-toggle')?.addEventListener('change', (e) => {
    openNowSig.set(Boolean(e.target.checked));
  });

  document.querySelectorAll('[data-area-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-area-filter]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      areaSig.set(btn.dataset.areaFilter);
    });
  });
  document.querySelectorAll('[data-service-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-service-filter]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      serviceSig.set(btn.dataset.serviceFilter);
    });
  });
  document.querySelectorAll('[data-cat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-cat-filter]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      categorySig.set(btn.dataset.catFilter);
    });
  });

  document.querySelectorAll('[data-event-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-event-filter]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      eventFilterSig.set(btn.dataset.eventFilter);
    });
  });
  document.querySelectorAll('[data-school-prog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-school-prog]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      schoolProgSig.set(btn.dataset.schoolProg);
    });
  });
  document.querySelectorAll('[data-school-region]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-school-region]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      schoolRegionSig.set(btn.dataset.schoolRegion);
    });
  });
  document.getElementById('bis-school-search')?.addEventListener('input', (e) => {
    schoolQuerySig.set(e.target.value || '');
  });

  const modal = document.getElementById('guide-modal');
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
  const leadModal = document.getElementById('lead-concierge-modal');
  leadModal?.addEventListener('click', (e) => {
    if (e.target === leadModal) leadModal.classList.remove('open');
  });
}

boot();
