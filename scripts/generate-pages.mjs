#!/usr/bin/env node
/**
 * scripts/generate-pages.mjs
 * Builds all 24 static SEO pages, sitemap.xml & llms.txt for barbershopinscottsdale.com
 * from data/shops.json, data/neighborhoods.json, and data/guides.json.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const SITE_URL = 'https://barbershopinscottsdale.com';

const { shops } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'shops.json'), 'utf8'));
const { areas } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'neighborhoods.json'), 'utf8'));
const { articles } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'guides.json'), 'utf8'));
const { events } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'events.json'), 'utf8'));
const { schools } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'schools.json'), 'utf8'));

const esc = (s) => String(s || '').replace(/[&<>'"]/g, (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t));

const allUrls = [];

function writePage(relRoute, html) {
  const clean = relRoute.replace(/^\/+|\/+$/g, '');
  const outPath = clean ? path.join(ROOT, clean, 'index.html') : path.join(ROOT, 'index.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  allUrls.push(clean ? `${SITE_URL}/${clean}/` : `${SITE_URL}/`);
}

function shell({ base = '.', route = '/', activeNav = '', activeArea = '', defaultArea = 'All', title, description, schemaJson = '', bodyHtml }) {
  const canonical = route === '/' ? `${SITE_URL}/` : `${SITE_URL}${route}`;
  const navLinks = [
    ['directory', `${base}/directory/`, 'Directory'],
    ['areas', `${base}/areas/`, '10 Areas'],
    ['events', `${base}/events/`, 'Valley Events'],
    ['schools', `${base}/schools/`, 'Schools'],
    ['become', `${base}/become-a-barber-arizona/`, 'Become a Barber'],
    ['styles', `${base}/haircut-styles-and-fade-guide/`, 'Fade Guide'],
    ['guides', `${base}/guides/`, 'Guides'],
  ];
  return `<!DOCTYPE html>
<html lang="en" data-base="${base}" data-default-area="${esc(defaultArea)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="${SITE_URL}/assets/grayhawk-plaza-aerial.jpg" />
  <link rel="icon" type="image/png" sizes="32x32" href="${base}/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="16x16" href="${base}/favicon-16x16.png" />
  <link rel="shortcut icon" href="${base}/favicon.ico" />
  <link rel="apple-touch-icon" sizes="180x180" href="${base}/apple-touch-icon.png" />
  <link rel="stylesheet" href="${base}/a/styles.css" />
  ${route === '/' || route === '/directory/' ? `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" />\n  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>` : ''}
  ${schemaJson ? `<script type="application/ld+json">\n${schemaJson}\n  </script>` : ''}
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="${base}/" class="brand">
        <span class="brand-mark">BS</span>
        <span class="brand-text">
          <span class="brand-title">Barbershop in Scottsdale</span>
          <span class="brand-sub">Arizona Grooming Directory &amp; Barbering Resource</span>
        </span>
      </a>
      <nav class="nav" aria-label="Main Navigation">
        ${navLinks.map(([k, href, label]) => `<a href="${href}" class="${activeNav === k ? 'active' : ''}">${label}</a>`).join('\n        ')}
        <a href="${base}/list-your-shop/" class="nav-cta">+ List Your Shop</a>
      </nav>
    </div>
    <div class="area-strip" aria-label="Greater Scottsdale and Valley Areas">
      <div class="area-strip-inner">
        <span class="area-strip-label">Areas (${shops.length} Shops):</span>
        ${areas.map((a) => `<a href="${base}/${a.slug}/" class="area-chip-link ${activeArea === a.slug ? 'active' : ''}">${esc(a.shortName)}</a>`).join('\n        ')}
      </div>
    </div>
    <div class="live-desert-bar" aria-live="polite">
      <div class="live-desert-inner">
        <span id="bis-live-weather-text"><span class="live-pulse-dot"></span><strong>Scottsdale Live (AZ MST)</strong></span>
        <span id="bis-live-grooming-tip" style="color:#CBD5E1;">Desert grooming tip loading...</span>
      </div>
    </div>
  </header>

  <main>
${bodyHtml}
  </main>

  <div id="guide-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Guide Preview">
    <div class="modal-card" id="guide-modal-content"></div>
  </div>

  <div id="lead-concierge-modal" class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Scottsdale Barbershop Concierge Lead Request">
    <div class="modal-card" id="lead-concierge-content" style="max-width:680px;"></div>
  </div>

  <footer class="site-footer">
    <div class="wrap">
      <div class="grid-4" style="gap:2rem;margin-bottom:2.25rem;">
        <div>
          <h4>Barbershop in Scottsdale</h4>
          <p style="margin:0 0 0.8rem;line-height:1.6;">An independent informational directory &amp; barbering craft resource covering ${shops.length} verified shops across Scottsdale, Paradise Valley, Desert Ridge, Palm Valley, Cave Creek &amp; Fountain Hills.</p>
          <a href="${base}/list-your-shop/" class="btn btn-copper" style="padding:0.55rem 0.9rem;font-size:0.76rem;">+ List or Claim Your Shop</a>
        </div>
        <div>
          <h4>Directory by Area</h4>
          <ul>
            ${areas.slice(0, 5).map((a) => `<li><a href="${base}/${a.slug}/">${esc(a.name)} Barbershops</a></li>`).join('\n            ')}
          </ul>
        </div>
        <div>
          <h4>Surrounding Valley Areas</h4>
          <ul>
            ${areas.slice(5).map((a) => `<li><a href="${base}/${a.slug}/">${esc(a.name)} Barbershops</a></li>`).join('\n            ')}
          </ul>
        </div>
        <div>
          <h4>Barbering &amp; Career Hub</h4>
          <ul>
            <li><a href="${base}/barbering/">The Craft &amp; Culture of Barbering</a></li>
            <li><a href="${base}/schools/">Valley Barber &amp; Cosmetology Schools (${schools.length})</a></li>
            <li><a href="${base}/events/">Scottsdale &amp; Valley Barber Events (${events.length})</a></li>
            <li><a href="${base}/become-a-barber-arizona/">How to Become a Barber in AZ (1,200 Hrs)</a></li>
            <li><a href="${base}/open-a-barbershop-arizona/">Open &amp; Run a Barbershop in AZ</a></li>
            <li><a href="${base}/haircut-styles-and-fade-guide/">Clipper Guard &amp; Fade Style Guide</a></li>
            <li><a href="${base}/barber-tools-and-sanitation/">Barber Tools &amp; AZ Sanitation Rules</a></li>
            <li><a href="${base}/pricing-and-etiquette/">Scottsdale Pricing &amp; Tipping Guide</a></li>
          </ul>
        </div>
      </div>
      <div style="border-top:1px solid #242934;padding-top:1.25rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;font-size:0.78rem;color:#8D95A5;">
        <span>&copy; 2026 BarbershopInScottsdale.com &mdash; Greater Scottsdale &amp; Arizona Barbering Resource.</span>
        <span>Live weather via Open-Meteo &middot; Maps via OpenStreetMap/Leaflet &middot; Regional photography licensed via Wikimedia Commons &amp; Openverse (CC/PD) + verified partner submissions.</span>
        <span>Listings compiled for public discovery. Shop owners: <a href="${base}/list-your-shop/" style="color:#F2A88B;">submit updates or claim your page</a> &middot; Powered by <a href="https://blacksage.one" target="_blank" rel="noopener" style="color:#C5A467;text-decoration:none;border-bottom:1px dotted rgba(197,164,103,0.45);">Black Sage</a>.</span>
      </div>
    </div>
  </footer>
  <script type="module" src="${base}/a/app.mjs"></script>
</body>
</html>`;
}

// ----------------------------------------------------------------------------
// 1. HOMEPAGE (/)
// ----------------------------------------------------------------------------
const homeSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: 'Barbershop in Scottsdale — Greater Scottsdale & Arizona Barbering Resource',
      creator: {
        '@type': 'Organization',
        name: 'Black Sage LLC',
        url: 'https://blacksage.one',
      },
      description: `Directory of ${shops.length} verified barbershops across Scottsdale, Paradise Valley, Desert Ridge, Palm Valley, Cave Creek & Fountain Hills plus complete Arizona barber licensing and grooming guides.`
    },
    {
      '@type': 'ItemList',
      name: 'Verified Barbershops in Scottsdale & Surrounding Areas',
      numberOfItems: shops.length,
      itemListElement: shops.slice(0, 12).map((s, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: `${s.name} (${s.areaName})`
      }))
    }
  ]
}, null, 2);

writePage('/', shell({
  base: '.',
  route: '/',
  activeNav: 'home',
  title: 'Barbershop in Scottsdale | 43 Verified Shops, 10 Valley Areas & AZ Barbering Guide',
  description: `Discover ${shops.length} real barbershops across North Scottsdale, Old Town, Kierland, Desert Ridge, Paradise Valley, Palm Valley, McCormick Ranch, Cave Creek & Fountain Hills — plus how to become a licensed barber in Arizona.`,
  schemaJson: homeSchema,
  bodyHtml: `
    <section class="sec" style="background:linear-gradient(180deg, #FFFFFF 0%, #FAF8F4 100%);">
      <div class="wrap">
        <div class="grid-2" style="align-items:center;gap:2.5rem;">
          <div>
            <span class="kicker">Scottsdale &amp; Greater Phoenix Barbering Resource</span>
            <h1 class="h1">Find the Right Barbershop &mdash; or Master the Craft of Barbering in Arizona.</h1>
            <p class="lead">
              An open, modern directory of <strong>${shops.length} verified barbershops across 10 Scottsdale &amp; Valley neighborhoods</strong> &mdash; paired with deep guides on fade terminology, desert grooming, Arizona's 1,200-hour barber license, and opening your own shop.
            </p>
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
              <a href="./directory/" class="btn btn-copper">Browse All ${shops.length} Barbershops &rarr;</a>
              <a href="./become-a-barber-arizona/" class="btn btn-slate">How to Become a Barber in AZ</a>
              <a href="./list-your-shop/" class="btn btn-outline">+ List Your Shop Free</a>
            </div>
          </div>
          <div style="position:relative;">
            <img src="./assets/grayhawk-plaza-aerial.jpg" alt="North Scottsdale Grayhawk Plaza barbershop corridor at sunset" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:12px;border:1px solid var(--border);box-shadow:0 16px 40px rgba(20,23,29,0.12);" />
            <div style="background:#FFF;border:1px solid var(--border);border-radius:8px;padding:0.9rem 1.1rem;margin-top:-2.2rem;margin-left:1rem;margin-right:1rem;position:relative;box-shadow:0 8px 24px rgba(20,23,29,0.08);display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
              <div>
                <div style="font-size:0.7rem;font-weight:800;text-transform:uppercase;color:var(--copper);">#1 Featured North Scottsdale Partner</div>
                <strong style="font-size:0.96rem;">Fabulous Cuts &middot; Grayhawk Plaza &middot; North Scottsdale</strong>
              </div>
              <a href="./north-scottsdale/" class="btn btn-copper" style="padding:0.5rem 0.9rem;font-size:0.75rem;">Explore North Scottsdale &rarr;</a>
            </div>
          </div>
        </div>
        <div class="photo-gallery-strip" aria-label="Scottsdale & Arizona Barbering Photography">
          <div class="photo-tile"><img src="./assets/photos/scottsdale-old-town.jpg" alt="Old Town Scottsdale shopping and barbershop district" loading="lazy" /><div class="photo-tile-cap">Old Town Scottsdale (85251)</div></div>
          <div class="photo-tile"><img src="./assets/photos/scottsdale-camelback.jpg" alt="Camelback Mountain skyline over Paradise Valley and Scottsdale" loading="lazy" /><div class="photo-tile-cap">Camelback &amp; Paradise Valley</div></div>
          <div class="photo-tile"><img src="./assets/photos/barbershop-interior-modern.jpg" alt="Classic multi-chair barbershop craft interior" loading="lazy" /><div class="photo-tile-cap">Traditional Chair Craft</div></div>
          <div class="photo-tile"><img src="./assets/photos/barber-tools-clippers.jpg" alt="Barber shears, clippers and precision grooming tools" loading="lazy" /><div class="photo-tile-cap">Shears, Fades &amp; Straight Razors</div></div>
        </div>
        <div class="stat-strip">
          <div class="stat-box"><div class="stat-val">${shops.length}</div><div class="stat-lbl">Verified Local Shops</div></div>
          <div class="stat-box"><div class="stat-val">${schools.length}</div><div class="stat-lbl">Valley Barber &amp; Beauty Schools</div></div>
          <div class="stat-box"><div class="stat-val">${events.length}</div><div class="stat-lbl">Active Valley Events &amp; Battles</div></div>
          <div class="stat-box"><div class="stat-val">10</div><div class="stat-lbl">Scottsdale &amp; Valley Areas</div></div>
        </div>
      </div>
    </section>

    <section class="sec sec-alt" id="quick-directory">
      <div class="wrap">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:1rem;margin-bottom:1.5rem;">
          <div>
            <span class="kicker">Live Searchable Directory</span>
            <h2 class="h2" style="margin:0;">Explore Barbershops Across Scottsdale &amp; Surrounding Areas</h2>
          </div>
          <a href="./directory/" class="btn btn-outline">Open Full ${shops.length}-Shop Directory &rarr;</a>
        </div>

        <div class="search-bar-box">
          <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;margin-bottom:0.85rem;">
            <input id="bis-search-input" type="search" placeholder="Search by shop name, ZIP (85255, 85251, 85050, 85395), fade, beard, shave..." style="flex:1;min-width:240px;" />
            <label style="display:inline-flex;align-items:center;gap:0.45rem;margin:0;cursor:pointer;white-space:nowrap;">
              <input id="bis-opennow-toggle" type="checkbox" style="width:auto;" /> Open Now (AZ)
            </label>
            <label style="display:inline-flex;align-items:center;gap:0.45rem;margin:0;cursor:pointer;white-space:nowrap;">
              <input id="bis-walkin-toggle" type="checkbox" style="width:auto;" /> Walk-Ins Welcome Only
            </label>
          </div>
          <div class="pill-bar" style="margin-bottom:0.5rem;">
            <button type="button" class="pill active" data-area-filter="All">All 10 Areas (${shops.length})</button>
            ${areas.map((a) => `<button type="button" class="pill" data-area-filter="${a.slug}">${esc(a.shortName)}</button>`).join('\n            ')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;font-size:0.82rem;color:var(--muted);">
            <span id="bis-results-count">Loading verified barbershops...</span>
            <span id="bis-api-status-badge" style="color:var(--sage);font-weight:700;">&bull; Live Arizona Hours &amp; OpenStreetMap Active</span>
            <span>Want your shop featured or updated? <a href="./list-your-shop/" style="color:var(--copper);font-weight:700;">Submit it here &rarr;</a></span>
          </div>
        </div>

        <div class="live-map-shell">
          <div class="live-map-header">
            <span>Interactive Greater Scottsdale &amp; Valley Barbershop Map (${shops.length} Locations)</span>
            <span style="font-weight:600;color:var(--muted);">Click any pin for hours, pricing &amp; Google Maps directions</span>
          </div>
          <div id="bis-live-map"></div>
        </div>

        <div id="bis-shops-grid" class="grid-3" data-limit="9"></div>
        <div style="text-align:center;margin-top:2rem;">
          <a href="./directory/" class="btn btn-slate">View All ${shops.length} Listed Barbershops &rarr;</a>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <span class="kicker">10 Neighborhood &amp; City Guides</span>
        <h2 class="h2">Browse by Neighborhood or Surrounding Area</h2>
        <p class="lead">Every neighborhood guide breaks down real shops, street addresses, typical haircut pricing, parking ease, and local insider tips.</p>
        <div class="grid-3">
          ${areas.map((a) => {
            const count = shops.filter((s) => s.areaSlug === a.slug).length;
            return `
              <a href="./${a.slug}/" class="card" style="text-decoration:none;display:flex;flex-direction:column;gap:0.45rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="badge">${count} Shops</span>
                  <span style="font-size:0.78rem;font-weight:700;color:var(--muted);">${esc(a.avgCut)} avg</span>
                </div>
                <h3 class="h3" style="margin:0.25rem 0 0;">${esc(a.name)}</h3>
                <p style="margin:0;font-size:0.83rem;color:var(--copper);font-weight:600;">${esc(a.subareas)}</p>
                <p style="margin:0.25rem 0 0;font-size:0.86rem;color:var(--muted);flex:1;">${esc(a.vibe)}</p>
                <span style="font-size:0.8rem;font-weight:800;color:var(--slate);margin-top:0.4rem;">Explore ${esc(a.shortName)} &rarr;</span>
              </a>`;
          }).join('\n          ')}
        </div>
      </div>
    </section>

    <section class="sec sec-alt" id="valley-events-spotlight">
      <div class="wrap">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:1rem;margin-bottom:1.5rem;">
          <div>
            <span class="kicker">Active Across Scottsdale &amp; The Phoenix Valley</span>
            <h2 class="h2" style="margin:0;">Active Barbershop Events, Fade Battles &amp; Masterclasses</h2>
          </div>
          <a href="./events/" class="btn btn-copper">View All ${events.length} Valley Events &rarr;</a>
        </div>
        <div class="grid-3">
          ${events.filter((ev) => ev.featured).slice(0, 3).map((ev) => `
            <article class="card ${ev.id === 'fabulous-comedy-experience-scottsdale' ? 'card-featured' : ''}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
              <div style="position:relative;aspect-ratio:16/9;background:#14171D;overflow:hidden;border-bottom:1px solid var(--border);">
                <img src="./${ev.image}" alt="${esc(ev.title)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />
                <span class="badge" style="position:absolute;top:0.7rem;left:0.7rem;background:#B84A27;color:#FFF;border:none;">${esc(ev.status)}</span>
              </div>
              <div style="padding:1.3rem;display:flex;flex-direction:column;flex:1;gap:0.45rem;">
                <div style="font-size:0.73rem;font-weight:800;text-transform:uppercase;color:var(--copper);">${esc(ev.city)} &middot; ${esc(ev.category)}</div>
                <h3 class="h3" style="margin:0;">${esc(ev.title)}</h3>
                <p style="margin:0;font-size:0.82rem;color:var(--ink);"><strong>When:</strong> ${esc(ev.cadence)}</p>
                <p style="margin:0.15rem 0 0;font-size:0.86rem;color:var(--muted);flex:1;">${esc(ev.description)}</p>
                <div style="margin-top:0.65rem;">
                  <a href="${esc(ev.url)}" ${ev.url.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} class="btn ${ev.id === 'fabulous-comedy-experience-scottsdale' ? 'btn-copper' : 'btn-slate'}" style="width:100%;padding:0.58rem;font-size:0.76rem;">${esc(ev.ctaLabel)} &rarr;</a>
                </div>
              </div>
            </article>`).join('\n          ')}
        </div>
      </div>
    </section>

    <section class="sec sec-dark">
      <div class="wrap">
        <span class="kicker">Barbering Education, Schools &amp; Career Academy</span>
        <h2 class="h2">Everything About Barbering &amp; Styling in the Scottsdale &amp; Phoenix Valley</h2>
        <p class="lead">Compare all ${schools.length} Board-registered Valley barber, hairstylist &amp; cosmetology schools, track active local battles and workshops, or model booth-rental income before opening your shop.</p>
        <div class="grid-3">
          <a href="./schools/" class="card" style="text-decoration:none;border-color:var(--copper);">
            <span class="badge">Directory · ${schools.length} Local Campuses</span>
            <h3 class="h3" style="margin-top:0.65rem;">Scottsdale &amp; Valley Barber, Stylist &amp; Cosmetology Schools</h3>
            <p style="font-size:0.88rem;">Searchable directory of ${schools.length} bcb.az.gov-registered barber colleges, cosmetology schools, hairstyling academies, EVIT, West-MEC &amp; GateWay CC campuses across our covered Valley areas.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">Browse All ${schools.length} Valley Schools &rarr;</strong>
          </a>
          <a href="./events/" class="card" style="text-decoration:none;border-color:var(--copper);">
            <span class="badge">Active Valley Calendar</span>
            <h3 class="h3" style="margin-top:0.65rem;">Phoenix &amp; Scottsdale Barber Battles, Expos &amp; Workshops</h3>
            <p style="font-size:0.88rem;">Track weekly Scottsdale open-mic nights, Downtown Tempe Barber Battle, Phoenix fade showdowns at Walter Studios, Hairbrained Live Scottsdale, and PBA Executive Summit.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">Explore Active Valley Events &rarr;</strong>
          </a>
          <a href="./become-a-barber-arizona/" class="card" style="text-decoration:none;">
            <span class="badge">AZ Licensing Roadmap</span>
            <h3 class="h3" style="margin-top:0.65rem;">How to Become a Licensed Barber in Arizona</h3>
            <p style="font-size:0.88rem;">1,200-hour training rules, bcb.az.gov fees ($177 PCS exams + $40 license), apprenticeships, reciprocity &amp; interactive timeline calculator.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">Open Licensing Guide &rarr;</strong>
          </a>
          <a href="./open-a-barbershop-arizona/" class="card" style="text-decoration:none;">
            <span class="badge">Shop Owners &amp; Chairs</span>
            <h3 class="h3" style="margin-top:0.65rem;">Open a Barbershop &amp; Booth vs. Commission Math</h3>
            <p style="font-size:0.88rem;">Establishment license checklist, inspection rules, Scottsdale chair economics, and an interactive Booth Rental vs. Commission Income Calculator.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">Open Business Guide &rarr;</strong>
          </a>
          <a href="./haircut-styles-and-fade-guide/" class="card" style="text-decoration:none;">
            <span class="badge">Client &amp; Barber Craft</span>
            <h3 class="h3" style="margin-top:0.65rem;">Interactive Clipper Guard Chart &amp; Fade Glossary</h3>
            <p style="font-size:0.88rem;">Compare #000 foil skin zero to #8, Low/Mid/High/Drop/Burst fades, beard geometry by face shape, and exact phrases to tell your barber.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">Open Guard Chart &rarr;</strong>
          </a>
          <a href="./barbering/" class="card" style="text-decoration:none;">
            <span class="badge">Heritage &amp; Scope</span>
            <h3 class="h3" style="margin-top:0.65rem;">The Craft &amp; Culture of Barbering</h3>
            <p style="font-size:0.88rem;">From traditional straight-razor shave rituals and barber pole history to the legal difference between Barbers and Cosmetologists in Arizona.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">Explore Barbering Craft &rarr;</strong>
          </a>
          <a href="./barber-tools-and-sanitation/" class="card" style="text-decoration:none;">
            <span class="badge">Pro Kit &amp; Safety</span>
            <h3 class="h3" style="margin-top:0.65rem;">Barber Tools, Clippers &amp; AZ Sanitation Rules</h3>
            <p style="font-size:0.88rem;">Detachable vs. adjustable clippers, Japanese shears, Feather blades, Barbicide ratios, and infection-control standards every clean shop follows.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">Read Tools &amp; Safety Guide &rarr;</strong>
          </a>
          <a href="./pricing-and-etiquette/" class="card" style="text-decoration:none;">
            <span class="badge">2026–2027 Benchmarks</span>
            <h3 class="h3" style="margin-top:0.65rem;">Scottsdale Pricing, Tipping &amp; Chair Etiquette</h3>
            <p style="font-size:0.88rem;">Real haircut, fade, beard &amp; shave price ranges across Scottsdale neighborhoods plus fair tipping and cancellation etiquette.</p>
            <strong style="color:#F2A88B;font-size:0.82rem;">View Pricing &amp; Etiquette &rarr;</strong>
          </a>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:1rem;margin-bottom:1.5rem;">
          <div>
            <span class="kicker">Editorial Guides &amp; Playbooks</span>
            <h2 class="h2" style="margin:0;">Latest Scottsdale Grooming &amp; Barbering Guides</h2>
          </div>
          <a href="./guides/" class="btn btn-outline">Browse All Guides &rarr;</a>
        </div>
        <div id="bis-guides-grid" class="grid-3" data-limit="6"></div>
      </div>
    </section>

    <section class="sec sec-alt">
      <div class="wrap">
        <div class="card card-featured" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1.5rem;padding:2.25rem;">
          <div style="max-width:640px;">
            <span class="badge">For Scottsdale &amp; Valley Shop Owners</span>
            <h2 class="h2" style="margin:0.65rem 0 0.5rem;">Own a Barbershop in Scottsdale, Desert Ridge, Paradise Valley or Palm Valley?</h2>
            <p style="margin:0;color:var(--muted);">Add your shop to our open directory for free, claim &amp; update an existing listing with your booking URL and hours, or inquire about Featured Neighborhood Partner placement.</p>
          </div>
          <a href="./list-your-shop/" class="btn btn-copper" style="padding:0.95rem 1.5rem;">+ List or Claim Your Shop &rarr;</a>
        </div>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 2. FULL SEARCHABLE DIRECTORY (/directory/)
// ----------------------------------------------------------------------------
writePage('/directory/', shell({
  base: '..',
  route: '/directory/',
  activeNav: 'directory',
  title: `Complete Scottsdale & Valley Barbershop Directory (${shops.length} Real Shops) | Barbershop in Scottsdale`,
  description: `Search and filter all ${shops.length} verified barbershops across North Scottsdale, Old Town, Kierland, Desert Ridge, Paradise Valley, Palm Valley, McCormick Ranch, South Scottsdale, Cave Creek & Fountain Hills.`,
  bodyHtml: `
    <section class="sec" style="padding-bottom:2rem;">
      <div class="wrap">
        <div class="breadcrumb"><a href="../">Home</a> / Complete Barbershop Directory</div>
        <span class="kicker">Complete 10-Area Directory</span>
        <h1 class="h1">All ${shops.length} Barbershops in Scottsdale &amp; Surrounding Areas</h1>
        <p class="lead">Filter by neighborhood, ZIP code, grooming service, or walk-in availability. Missing your barbershop or need updated hours? <a href="../list-your-shop/" style="color:var(--copper);font-weight:700;">Submit or claim your listing free &rarr;</a></p>

        <div class="search-bar-box">
          <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;margin-bottom:0.85rem;">
            <input id="bis-search-input" type="search" placeholder="Filter by shop name, address, ZIP, skin fade, hot towel shave, beard..." style="flex:1;min-width:240px;" />
            <label style="display:inline-flex;align-items:center;gap:0.45rem;margin:0;cursor:pointer;white-space:nowrap;">
              <input id="bis-opennow-toggle" type="checkbox" style="width:auto;" /> Open Now (AZ)
            </label>
            <label style="display:inline-flex;align-items:center;gap:0.45rem;margin:0;cursor:pointer;white-space:nowrap;">
              <input id="bis-walkin-toggle" type="checkbox" style="width:auto;" /> Walk-Ins Welcome Only
            </label>
          </div>
          <div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--muted);margin-bottom:0.4rem;">Filter by Area:</div>
          <div class="pill-bar">
            <button type="button" class="pill active" data-area-filter="All">All Areas (${shops.length})</button>
            ${areas.map((a) => `<button type="button" class="pill" data-area-filter="${a.slug}">${esc(a.shortName)} (${shops.filter((s) => s.areaSlug === a.slug).length})</button>`).join('\n            ')}
          </div>
          <div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--muted);margin-bottom:0.4rem;">Filter by Service:</div>
          <div class="pill-bar" style="margin-bottom:0.65rem;">
            ${['All', 'Skin Fades', 'Hot Towel Shaves', 'Beard', 'Executive', 'Kids Cuts', 'Classic Cuts'].map((sv, i) => `<button type="button" class="pill ${i === 0 ? 'active' : ''}" data-service-filter="${sv}">${sv}</button>`).join('\n            ')}
          </div>
          <div id="bis-results-count" style="font-size:0.84rem;font-weight:700;color:var(--slate);"></div>
        </div>
      </div>
    </section>

    <section class="sec sec-alt" style="padding-top:2.25rem;">
      <div class="wrap">
        <div class="live-map-shell">
          <div class="live-map-header">
            <span>Interactive Filtered Directory Map</span>
            <span id="bis-api-status-badge" style="color:var(--sage);">&bull; Live Arizona Hours &amp; OpenStreetMap Active</span>
          </div>
          <div id="bis-live-map"></div>
        </div>
        <div id="bis-shops-grid" class="grid-3"></div>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 3. ALL 10 AREAS INDEX (/areas/)
// ----------------------------------------------------------------------------
writePage('/areas/', shell({
  base: '..',
  route: '/areas/',
  activeNav: 'areas',
  title: 'Scottsdale & Valley Barbershop Areas Guide (10 Neighborhoods) | Barbershop in Scottsdale',
  description: 'Compare barbershops, average pricing, parking, and local vibes across North Scottsdale, Old Town, Kierland, Desert Ridge, Paradise Valley, Palm Valley, McCormick Ranch, Arcadia, Cave Creek & Fountain Hills.',
  bodyHtml: `
    <section class="sec">
      <div class="wrap">
        <div class="breadcrumb"><a href="../">Home</a> / 10 Neighborhoods &amp; Areas</div>
        <span class="kicker">Greater Scottsdale &amp; Valley Coverage</span>
        <h1 class="h1">10 Scottsdale &amp; Surrounding Area Barbershop Guides</h1>
        <p class="lead">Select your neighborhood to view every verified local barbershop, typical cut pricing, parking conditions, and nearby alternatives.</p>
        <div class="grid-2">
          ${areas.map((a) => {
            const count = shops.filter((s) => s.areaSlug === a.slug).length;
            return `
              <article class="card" style="display:flex;flex-direction:column;gap:0.65rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                  <span class="badge">${count} Verified Shops</span>
                  <span class="badge badge-slate">ZIPs: ${esc(a.zips)} &middot; Avg ${esc(a.avgCut)}</span>
                </div>
                <h2 class="h2" style="font-size:1.55rem;margin:0.2rem 0 0;">${esc(a.name)}</h2>
                <div style="font-size:0.83rem;color:var(--copper);font-weight:700;">${esc(a.subareas)}</div>
                <p style="margin:0;color:#3E4554;font-size:0.93rem;">${esc(a.intro)}</p>
                <p style="margin:0;font-size:0.85rem;color:var(--muted);"><strong>Parking:</strong> ${esc(a.parking)}</p>
                <div style="margin-top:auto;padding-top:0.65rem;">
                  <a href="../${a.slug}/" class="btn btn-slate">View ${esc(a.name)} Barbershops (${count}) &rarr;</a>
                </div>
              </article>`;
          }).join('\n          ')}
        </div>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 4. ALL 10 DEDICATED NEIGHBORHOOD / AREA SEO PAGES
// ----------------------------------------------------------------------------
for (const area of areas) {
  const areaShops = shops.filter((s) => s.areaSlug === area.slug);
  const nearbyAreas = (area.nearby || []).map((slug) => areas.find((a) => a.slug === slug)).filter(Boolean);
  const areaSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Best Barbershops in ${area.name}, AZ`,
    url: `${SITE_URL}/${area.slug}/`,
    description: area.intro,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: areaShops.length,
      itemListElement: areaShops.map((s, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: s.name,
        description: `${s.address} — ${s.summary}`
      }))
    }
  }, null, 2);

  writePage(`/${area.slug}/`, shell({
    base: '..',
    route: `/${area.slug}/`,
    activeNav: 'areas',
    activeArea: area.slug,
    defaultArea: area.slug,
    title: `Best Barbershops in ${area.name}, AZ (${areaShops.length} Verified Shops) | Barbershop in Scottsdale`,
    description: `Compare ${areaShops.length} verified barbershops in ${area.name} (${area.subareas}) — street addresses, services, ${area.avgCut} pricing guide, parking tips & free shop listings.`,
    schemaJson: areaSchema,
    bodyHtml: `
      <section class="sec" style="background:linear-gradient(180deg,#FFFFFF 0%,#FAF8F4 100%);">
        <div class="wrap">
          <div class="breadcrumb"><a href="../">Home</a> / <a href="../areas/">Areas</a> / ${esc(area.name)}</div>
          <div class="grid-2" style="align-items:center;gap:2.25rem;">
            <div>
              <span class="kicker">${esc(area.subareas)}</span>
              <h1 class="h1">Barbershops in ${esc(area.name)}, Arizona</h1>
              <p class="lead">${esc(area.intro)}</p>
              <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
                <a href="#area-shops" class="btn btn-copper">View ${areaShops.length} ${esc(area.shortName)} Shops &darr;</a>
                <a href="../list-your-shop/?area=${encodeURIComponent(area.name)}" class="btn btn-outline">+ List a Shop in ${esc(area.shortName)}</a>
              </div>
            </div>
            <div>
              <img src="../${area.heroImage}" alt="Barbershops in ${esc(area.name)} Arizona" style="width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:10px;border:1px solid var(--border);" />
            </div>
          </div>

          <div class="grid-3" style="margin-top:2rem;">
            <div class="card"><div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--copper);">Typical Haircut Range</div><div class="h3" style="margin:0.3rem 0;">${esc(area.avgCut)}</div><div style="font-size:0.84rem;color:var(--muted);">ZIP Codes: ${esc(area.zips)}</div></div>
            <div class="card"><div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--copper);">Parking &amp; Access</div><p style="margin:0.3rem 0 0;font-size:0.86rem;color:var(--ink);">${esc(area.parking)}</p></div>
            <div class="card"><div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--copper);">Local Insider Tip</div><p style="margin:0.3rem 0 0;font-size:0.86rem;color:var(--ink);">${esc(area.insiderTip)}</p></div>
          </div>
        </div>
      </section>

      <section class="sec sec-alt" id="area-shops">
        <div class="wrap">
          <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:1rem;margin-bottom:1.5rem;">
            <div>
              <span class="kicker">Verified Local Directory</span>
              <h2 class="h2" style="margin:0;">${areaShops.length} Barbershops Serving ${esc(area.name)}</h2>
            </div>
            <span id="bis-results-count" style="font-size:0.86rem;font-weight:700;color:var(--muted);"></span>
          </div>
          <div id="bis-shops-grid" class="grid-3"></div>
          <div style="margin-top:2rem;text-align:center;">
            <p style="color:var(--muted);margin-bottom:0.85rem;">Don't see your favorite ${esc(area.name)} barbershop listed yet?</p>
            <a href="../list-your-shop/?area=${encodeURIComponent(area.name)}" class="btn btn-copper">+ Submit a ${esc(area.shortName)} Barbershop (Free)</a>
            <a href="../directory/" class="btn btn-outline" style="margin-left:0.5rem;">Search All ${shops.length} Valley Shops</a>
          </div>
        </div>
      </section>

      <section class="sec">
        <div class="wrap">
          <span class="kicker">Nearby Neighborhoods</span>
          <h2 class="h2">Explore Adjacent Scottsdale &amp; Valley Areas</h2>
          <div class="grid-3">
            ${nearbyAreas.map((n) => `
              <a href="../${n.slug}/" class="card" style="text-decoration:none;">
                <span class="badge badge-slate">${shops.filter((s) => s.areaSlug === n.slug).length} Shops &middot; ${esc(n.avgCut)}</span>
                <h3 class="h3" style="margin-top:0.6rem;">${esc(n.name)}</h3>
                <p style="margin:0;font-size:0.86rem;color:var(--muted);">${esc(n.subareas)}</p>
              </a>`).join('\n            ')}
          </div>
        </div>
      </section>
    `
  }));
}

// ----------------------------------------------------------------------------
// 5. LIST OR CLAIM YOUR BARBERSHOP (/list-your-shop/)
// ----------------------------------------------------------------------------
writePage('/list-your-shop/', shell({
  base: '..',
  route: '/list-your-shop/',
  activeNav: 'list',
  title: 'List or Claim Your Barbershop in Scottsdale & Phoenix Metro | Barbershop in Scottsdale',
  description: 'Submit your barbershop for a free directory listing, claim and update an existing Scottsdale shop page, or request Featured Neighborhood Partner placement.',
  bodyHtml: `
    <section class="sec">
      <div class="wrap">
        <div class="breadcrumb"><a href="../">Home</a> / List Your Barbershop</div>
        <div class="grid-2" style="gap:2.5rem;align-items:start;">
          <div>
            <span class="kicker">Scottsdale Partner Network &bull; Powered by Fabulous Cuts</span>
            <h1 class="h1">Claim Your Barbershop &amp; Unlock Direct Client Leads</h1>
            <p class="lead">BarbershopInScottsdale.com connects thousands of high-intent local searchers with Scottsdale barbershops. <strong>Until a barbershop claims and activates their listing, all client booking requests automatically route to our flagship partner, Fabulous Cuts Scottsdale.</strong> Claim your shop below to connect directly with our Fabulous Cuts Partner Desk and activate Stripe lead routing.</p>

            <div class="card card-featured" style="margin-bottom:1rem;">
              <span class="badge">Warm Booking Funnel &middot; $0/Month</span>
              <h3 class="h3" style="margin-top:0.55rem;">5% of Service Price ($2.00 Min Per Warm Lead)</h3>
              <p style="margin:0;font-size:0.9rem;color:var(--muted);">Every listed shop gets a dedicated <strong>3-step appointment booking funnel</strong> (service, date &amp; time window, phone, and booking confirmation). With no monthly fee, pay just <strong>5% of the requested service price</strong> (<strong>$2.00 min</strong>; e.g., $2.00 on a $35 cut, $2.25 on a $45 fade, $4.00 on an $80 cut) via Stripe only for confirmed warm booking leads.</p>
            </div>
            <div class="card" style="margin-bottom:1rem;">
              <span class="badge badge-sage">Best Value for Active Shops</span>
              <h3 class="h3" style="margin-top:0.55rem;">$20/Month Pro Partner Plan &rarr; Flat $1.00 Warm Leads</h3>
              <p style="margin:0;font-size:0.9rem;color:var(--muted);">Lock in a <strong>$20/month</strong> Stripe membership and every qualified warm booking lead drops to a flat <strong>$1.00 per lead</strong> regardless of haircut price &mdash; plus your Verified Partner badge and priority neighborhood placement.</p>
            </div>
            <div class="card" style="margin-bottom:1rem;border-left:4px solid var(--sage);">
              <span class="badge badge-sage">Zero-Risk Fair Pricing Guarantee</span>
              <h3 class="h3" style="margin-top:0.55rem;">Cold Email Pings &rarr; 100% FREE ($0.00)</h3>
              <p style="margin:0;font-size:0.9rem;color:var(--muted);">If a visitor is just browsing and drops a casual email inquiry without picking a date, time window, and phone confirmation, our system automatically classifies it as a <strong>Cold Shop Ping</strong> and delivers it to claimed partners <strong>100% FREE</strong> &mdash; you only ever pay for genuine warm booking funnel leads.</p>
            </div>
            <div class="card" style="background:var(--surface-alt);">
              <div style="font-size:0.74rem;font-weight:800;text-transform:uppercase;color:var(--copper);margin-bottom:0.35rem;">Direct Partner Desk</div>
              <p style="margin:0 0 0.7rem;font-size:0.88rem;color:var(--ink);">All partner onboarding, Stripe billing setup, and lead distribution is managed directly through <strong>Fabulous Cuts Scottsdale</strong>.</p>
              <a href="https://fabulous-cuts.pages.dev/contact?subject=Directory%20Shop%20Claim" target="_blank" rel="noopener noreferrer" class="btn btn-slate" style="font-size:0.78rem;padding:0.6rem 1rem;">Contact Fabulous Cuts Partner Desk &rarr;</a>
            </div>
          </div>

          <div class="card" style="padding:2rem;">
            <h2 class="h2" style="font-size:1.5rem;margin-bottom:0.4rem;">Claim Your Shop via Fabulous Cuts</h2>
            <p style="font-size:0.88rem;color:var(--muted);margin:0 0 1.25rem;">Submitted directly into the Fabulous Cuts Lead &amp; Partner Distribution Hub. Once approved and active in Stripe, leads for your barbershop route straight to your inbox.</p>
            <form id="shop-listing-form" style="display:grid;gap:1rem;">
              <div class="grid-2" style="gap:0.9rem;">
                <div>
                  <label for="ls-type">Partner Billing Plan (Stripe) *</label>
                  <select id="ls-type">
                    <option value="percentage_per_lead">Standard ($0/mo): 5% Warm Booking Leads ($2 Min) + Free Cold Pings</option>
                    <option value="monthly_plus_dollar_lead">Pro Partner ($20/mo): Flat $1.00 Warm Leads + Free Cold Pings</option>
                    <option value="featured_partner">Featured Neighborhood Partner Inquiry</option>
                  </select>
                </div>
                <div>
                  <label for="ls-avg-ticket">Your Avg Haircut Price ($ USD) *</label>
                  <input id="ls-avg-ticket" type="number" min="15" max="250" step="1" value="45" placeholder="e.g., 40" />
                </div>
              </div>
              <div class="grid-2" style="gap:0.9rem;">
                <div><label for="ls-shop">Barbershop Name *</label><input id="ls-shop" required placeholder="e.g., Desert Crown Barbershop" /></div>
                <div><label for="ls-owner">Owner / Manager Name *</label><input id="ls-owner" required placeholder="Your full name" /></div>
              </div>
              <div class="grid-2" style="gap:0.9rem;">
                <div><label for="ls-email">Business Email *</label><input id="ls-email" type="email" required placeholder="owner@yourshop.com" /></div>
                <div><label for="ls-phone">Shop Phone</label><input id="ls-phone" type="tel" placeholder="(480) 555-0199" /></div>
              </div>
              <div class="grid-2" style="gap:0.9rem;">
                <div>
                  <label for="ls-area">Primary Area *</label>
                  <select id="ls-area">
                    ${areas.map((a) => `<option value="${esc(a.name)}">${esc(a.name)}</option>`).join('\n                    ')}
                    <option value="Other Greater Phoenix / AZ">Other Greater Phoenix / AZ</option>
                  </select>
                </div>
                <div><label for="ls-website">Website or Online Booking Link</label><input id="ls-website" type="url" placeholder="https://..." /></div>
              </div>
              <div><label for="ls-address">Full Street Address &amp; ZIP *</label><input id="ls-address" required placeholder="Street address, Suite, City, AZ ZIP" /></div>
              <div class="grid-2" style="gap:0.9rem;">
                <div><label for="ls-hours">Shop Hours</label><input id="ls-hours" placeholder="e.g., Tue–Sat 9 AM–6 PM" /></div>
                <div><label for="ls-services">Core Services / Specialties</label><input id="ls-services" placeholder="Skin fades, hot towel shaves, beards..." /></div>
              </div>
              <div><label for="ls-notes">Short Shop Bio / Walk-In Policy / License # (Optional)</label><textarea id="ls-notes" rows="3" placeholder="Tell Scottsdale clients what sets your chairs apart..."></textarea></div>
              <button type="submit" class="btn btn-copper" style="width:100%;padding:0.9rem;">Submit Shop Listing &rarr;</button>
              <div id="ls-status" style="font-size:0.88rem;font-weight:700;min-height:1.25rem;"></div>
            </form>
          </div>
        </div>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 6. THE CRAFT & CULTURE OF BARBERING (/barbering/)
// ----------------------------------------------------------------------------
writePage('/barbering/', shell({
  base: '..',
  route: '/barbering/',
  activeNav: 'barbering',
  title: 'The Craft & Culture of Barbering | History, Straight Razors & Arizona Standards',
  description: 'Understand the history of barbering, what distinguishes a licensed barber from a cosmetologist in Arizona, straight-razor shave rituals, and modern precision grooming.',
  bodyHtml: `
    <section class="sec">
      <div class="wrap-narrow prose">
        <div class="breadcrumb"><a href="../">Home</a> / Barbering Craft &amp; Culture</div>
        <span class="kicker">Craft &amp; Heritage Reference</span>
        <h1 class="h1">The Craft &amp; Culture of Modern Barbering</h1>
        <p class="lead">Barbering is one of the oldest skilled trades in human civilization — uniting geometric precision, dermatological hygiene, tactile hospitality, and neighborhood community under one roof.</p>
        <img src="../assets/commercial-still-15.jpg" alt="Master barber behind the chair in North Scottsdale" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;border:1px solid var(--border);margin-bottom:1.75rem;" />

        <h2>1. Why the Barber Pole Is Red, White &amp; Blue</h2>
        <p>Long before modern barbershops, medieval <em>barber-surgeons</em> performed haircuts, shaves, dentistry, and bloodletting. Outside their doors hung a wooden pole wrapped in white bandages (clean linen) and red bandages (bloodletting), capped with brass basins representing the bowls used during procedures. In the United States, blue stripes were widely adopted to honor American patriotism — creating the rotating tricolor symbol still recognized on Scottsdale boulevards today.</p>

        <h2>2. Licensed Barber vs. Cosmetologist in Arizona</h2>
        <p>Many clients assume barbers and salon stylists carry the same license. In Arizona (regulated by the unified <a href="https://bcb.az.gov" target="_blank" rel="noopener noreferrer" style="color:var(--copper);font-weight:700;">Arizona Barbering &amp; Cosmetology Board</a>), their training focus and legal scope differ meaningfully:</p>
        <table class="data-table" style="margin:1.25rem 0 1.75rem;">
          <thead><tr><th>Capability / Training Focus</th><th>Licensed Barber (AZ — 1,200 Hrs)</th><th>Cosmetologist (AZ — 1,500 Hrs)</th></tr></thead>
          <tbody>
            <tr><td><strong>Straight-Razor Face &amp; Neck Shaves</strong></td><td><strong>Yes — core licensed specialty</strong></td><td>No (straight-razor facial shaving is barber-exclusive)</td></tr>
            <tr><td><strong>Skin Fades, Tapers &amp; Clipper-Over-Comb</strong></td><td>Extensive primary curriculum</td><td>Basic clipper overview</td></tr>
            <tr><td><strong>Beard Sculpting &amp; Razor Lineups</strong></td><td>Advanced daily specialization</td><td>Basic trim only (no straight razor)</td></tr>
            <tr><td><strong>Long Layered Hair, Color &amp; Chemical Services</strong></td><td>Covered (varies by shop specialty)</td><td>Extensive primary curriculum</td></tr>
          </tbody>
        </table>

        <h2>3. Anatomy of a True Hot-Towel Straight-Razor Shave</h2>
        <ol>
          <li><strong>Preparation &amp; Steam:</strong> Pre-shave oil softens coarse bristles while two or three aromatic steamed towels open pores and lift facial hair away from the skin.</li>
          <li><strong>Rich Hot Lather:</strong> Whipped warm lather suspends hairs upright and creates a friction-free cushion for the steel edge.</li>
          <li><strong>First Pass (With the Grain):</strong> Controlled 30-degree blade strokes stretch the skin taut and remove bulk with zero tugging.</li>
          <li><strong>Second Pass (Across the Grain):</strong> Fresh hot towel + re-lather followed by a clean finishing pass for glass-smooth cheeks and jawline.</li>
          <li><strong>Cold Towel &amp; Balm Seal:</strong> A chilled eucalyptus towel closes pores immediately, followed by alcohol-free soothing post-shave balm.</li>
        </ol>

        <h2>4. Continue Exploring the Barbering Resource Hub</h2>
        <div class="grid-2" style="margin-top:1.25rem;">
          <a href="../become-a-barber-arizona/" class="card" style="text-decoration:none;"><h3 class="h3">Become a Licensed Barber in AZ &rarr;</h3><p style="margin:0;font-size:0.88rem;">1,200 hours, PCS exams, barber schools &amp; cost estimator.</p></a>
          <a href="../haircut-styles-and-fade-guide/" class="card" style="text-decoration:none;"><h3 class="h3">Clipper Guard &amp; Fade Guide &rarr;</h3><p style="margin:0;font-size:0.88rem;">Exact mm chart from #000 to #8 &amp; how to talk to your barber.</p></a>
        </div>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 7. HOW TO BECOME A LICENSED BARBER IN ARIZONA (/become-a-barber-arizona/)
// ----------------------------------------------------------------------------
const azSchools = [
  ['Toni & Guy Hairdressing Academy', 'Scottsdale (E. Talking Stick Way)', 'Structured haircutting & modern salon/barber fundamentals'],
  ['Desert West Barber College', 'Phoenix (N. 51st Ave)', 'Dedicated 1,200-hour Arizona barber licensing curriculum'],
  ["Hair J's Barber Training Center", 'Phoenix (W. Indian School Rd)', 'Hands-on fade, straight-razor & board exam preparation'],
  ["Lovato's Barber School", 'Phoenix (N. 7th Ave)', 'Traditional barbering, clipper graduation & practical floor hours'],
  ['PV Barbers Academy', 'Phoenix (E. Greenway Rd — Near North Scottsdale)', 'Convenient North Valley barber training & licensing track'],
  ["OT's Barber College", 'Phoenix (N. 83rd Ave)', 'Full Arizona barbering theory & live floor clientele'],
  ["Sam's Barber & Styling School", 'Phoenix (S. Central Ave)', 'Long-standing Valley barber school covering state board readiness'],
  ['The Studio Academy of Beauty', 'Phoenix (N. 19th Ave)', 'Accredited beauty & grooming education with financial aid options'],
  ['AZ Barber & Beauty Academy / EZ Barber School', 'Phoenix Metro', 'Focused barbering theory, fades, sanitation & PCS exam readiness'],
];

const azBecomeSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'HowTo',
  name: 'How to Become a Licensed Barber in Arizona',
  description: 'Step-by-step requirements from the Arizona Barbering and Cosmetology Board (bcb.az.gov) to complete 1,200 hours, pass the PCS NIC written and practical exams, and receive an Arizona Barber License.',
  totalTime: 'P9M',
  estimatedCost: { '@type': 'MonetaryAmount', currency: 'USD', value: '217' },
  step: [
    { '@type': 'HowToStep', name: 'Meet Age & Education Eligibility', text: 'Be at least 18 years old, or 16+ with at least 2 years (10 credits) of high school education.' },
    { '@type': 'HowToStep', name: 'Complete 1,200 Training Hours', text: 'Graduate from a Board-licensed Arizona barber school (1,200 hours) or complete an approved Arizona state barber apprenticeship.' },
    { '@type': 'HowToStep', name: 'Pass PCS Written & Practical Exams', text: 'Score 75% or higher on both the NIC Written Exam ($100) and Practical Exam ($77) administered by Professional Credential Services (PCS).' },
    { '@type': 'HowToStep', name: 'Apply for Your AZ Barber License', text: 'Submit your initial $40 license application online via bcb.az.gov and renew every two years on your birthday ($80).' }
  ]
}, null, 2);

writePage('/become-a-barber-arizona/', shell({
  base: '..',
  route: '/become-a-barber-arizona/',
  activeNav: 'become',
  title: 'How to Become a Licensed Barber in Arizona (2026–2027 Guide) | Hours, Fees & Schools',
  description: 'Complete guide to earning your Arizona Barber License through bcb.az.gov: 1,200 hours, $177 PCS written & practical exams, $40 initial license, reciprocity, apprenticeships, 9 Valley barber schools & interactive timeline calculator.',
  schemaJson: azBecomeSchema,
  bodyHtml: `
    <section class="sec" style="background:linear-gradient(180deg,#FFFFFF 0%,#FAF8F4 100%);">
      <div class="wrap-narrow">
        <div class="breadcrumb"><a href="../">Home</a> / <a href="../barbering/">Barbering</a> / Become a Barber in Arizona</div>
        <span class="kicker">Official Arizona Career &amp; Licensing Roadmap</span>
        <h1 class="h1">How to Become a Licensed Barber in Arizona</h1>
        <p class="lead">Everything you need to go from zero experience (or an out-of-state barber license) to standing behind a licensed chair in Scottsdale or Phoenix &mdash; verified against the <strong>Arizona Barbering &amp; Cosmetology Board (bcb.az.gov)</strong>.</p>
        <div class="stat-strip">
          <div class="stat-box"><div class="stat-val">1,200</div><div class="stat-lbl">Required Hours</div></div>
          <div class="stat-box"><div class="stat-val">$177</div><div class="stat-lbl">Written + Practical Exams</div></div>
          <div class="stat-box"><div class="stat-val">$40</div><div class="stat-lbl">Initial AZ License</div></div>
          <div class="stat-box"><div class="stat-val">75%</div><div class="stat-lbl">Minimum Passing Score</div></div>
        </div>
      </div>
    </section>

    <section class="sec sec-alt">
      <div class="wrap-narrow">
        <div class="card" style="padding:1.75rem;">
          <span class="badge">Interactive Timeline Estimator</span>
          <h2 class="h2" style="font-size:1.55rem;margin-top:0.55rem;">Arizona Barber Timeline &amp; Cost Calculator</h2>
          <p style="font-size:0.9rem;color:var(--muted);margin:0 0 1.25rem;">Slide your weekly school schedule and estimated tuition/kit cost to see how fast you can hit 1,200 hours and sit for Arizona state boards.</p>
          <div class="grid-2" style="margin-bottom:1.25rem;">
            <div>
              <label for="calc-hrs-week">Weekly Training Schedule: <strong id="calc-hrs-label" style="color:var(--copper);">30 hrs / week</strong></label>
              <input id="calc-hrs-week" type="range" min="15" max="40" step="5" value="30" style="padding:0;" />
              <div style="display:flex;justify-content:space-between;font-size:0.74rem;color:var(--muted);"><span>Part-Time (15h)</span><span>Full-Time (30–40h)</span></div>
            </div>
            <div>
              <label for="calc-tuition">Estimated School Tuition + Barber Kit ($)</label>
              <input id="calc-tuition" type="number" min="0" max="35000" step="500" value="14500" />
            </div>
          </div>
          <div id="calc-az-output" class="calc-result"></div>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap-narrow prose">
        <h2>Step 1: Verify Age &amp; Education Eligibility</h2>
        <p>Under Arizona Barbering &amp; Cosmetology Board statutes, you qualify to enroll and test if you are <strong>at least 18 years old</strong>, OR <strong>at least 16 years old</strong> with at least 2 years of high school education (10 high school credits).</p>

        <h2>Step 2: Complete 1,200 Hours (School or State Apprenticeship)</h2>
        <ul>
          <li><strong>Licensed Barber School Path:</strong> Complete <strong>1,200 clock hours</strong> at a Board-approved Arizona barber college covering haircutting, fades, shaving, facials, chemical services, sanitation/infection control, and Arizona statutes. Full-time students (30–35 hrs/wk) typically finish in <strong>8 to 10 months</strong>; part-time students finish in 12–16 months.</li>
          <li><strong>Arizona Barber Apprenticeship Path:</strong> Arizona also allows structured state-registered apprenticeship pathways supervised by a licensed instructor/approved establishment so apprentices earn hours under direct mentorship while building live floor speed.</li>
        </ul>

        <h2>Step 3: Pass the PCS Written &amp; Practical State Board Exams</h2>
        <p>Arizona contracts national NIC barber exams through <strong>Professional Credential Services (PCS)</strong>. You must score <strong>75% or higher</strong> on both exams:</p>
        <table class="data-table" style="margin:1rem 0 1.5rem;">
          <thead><tr><th>Fee Item</th><th>Paid To</th><th>Cost</th></tr></thead>
          <tbody>
            <tr><td>NIC Barber Written Theory Examination</td><td>PCS (Testing Administrator)</td><td><strong>$100</strong></td></tr>
            <tr><td>NIC Barber Practical Hands-On Examination</td><td>PCS (Testing Administrator)</td><td><strong>$77</strong></td></tr>
            <tr><td>Initial Arizona Personal Barber License</td><td>Arizona Board (bcb.az.gov)</td><td><strong>$40</strong></td></tr>
            <tr><td>Biennial License Renewal (every 2 years on your birthday)</td><td>Arizona Board (bcb.az.gov)</td><td><strong>$80</strong></td></tr>
          </tbody>
        </table>

        <h2>Step 4: Transferring an Out-of-State License (Arizona Reciprocity)</h2>
        <p>Already licensed in another U.S. state or country? Arizona offers streamlined <strong>license-for-license reciprocity</strong> if your current license is active, in good standing, issued by a regulatory board with disciplinary authority, and based on substantially equivalent training hours:</p>
        <ol>
          <li>Start a <strong>Reciprocity Application</strong> on the <a href="https://bcb.az.gov" target="_blank" rel="noopener noreferrer" style="color:var(--copper);font-weight:700;">bcb.az.gov Licensing Portal</a>.</li>
          <li>Have your home state's board send an official <strong>Certification of Licensure</strong> directly to <code>reciprocity@bcb.az.gov</code>.</li>
          <li>Upload your 2&times;2 passport photo, valid ID, and proof of legal U.S. presence.</li>
          <li>Complete Arizona's mandatory online <strong>Infection Protection &amp; Law Review</strong> course and pay the portal application fee.</li>
        </ol>

        <h2>Phoenix &amp; Scottsdale Area Barber Schools (Board-Licensed)</h2>
        <p>Always confirm current tuition, full-time/part-time hours, tool kits, and financial aid directly with each school before enrolling:</p>
        <table class="data-table" style="margin:1rem 0 2rem;">
          <thead><tr><th>School Name</th><th>Location</th><th>Focus / Highlights</th></tr></thead>
          <tbody>
            ${azSchools.map(([n, loc, note]) => `<tr><td><strong>${esc(n)}</strong></td><td>${esc(loc)}</td><td>${esc(note)}</td></tr>`).join('\n            ')}
          </tbody>
        </table>

        <div class="card card-featured">
          <h3 class="h3">Ready for Your Next Step After Licensure?</h3>
          <p style="margin:0 0 1rem;">Compare booth rental vs. commission economics in Scottsdale and learn how to build a loyal 40-client-per-week book.</p>
          <a href="../open-a-barbershop-arizona/" class="btn btn-copper">Read: Open a Barbershop &amp; Chair Math &rarr;</a>
        </div>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 8. OPEN & RUN A BARBERSHOP IN ARIZONA (/open-a-barbershop-arizona/)
// ----------------------------------------------------------------------------
writePage('/open-a-barbershop-arizona/', shell({
  base: '..',
  route: '/open-a-barbershop-arizona/',
  activeNav: 'business',
  title: 'How to Open & Run a Barbershop in Arizona | Booth Rental, Commission & Licensing',
  description: 'Complete Scottsdale & Arizona barbershop business guide: bcb.az.gov establishment license, inspection checklist, booth rental vs. commission math, and interactive chair income calculator.',
  bodyHtml: `
    <section class="sec" style="background:linear-gradient(180deg,#FFFFFF 0%,#FAF8F4 100%);">
      <div class="wrap-narrow">
        <div class="breadcrumb"><a href="../">Home</a> / <a href="../barbering/">Barbering</a> / Open a Barbershop in Arizona</div>
        <span class="kicker">Barber Business &amp; Chair Economics</span>
        <h1 class="h1">How to Open &amp; Scale a Barbershop in Arizona</h1>
        <p class="lead">From your physical <strong>Arizona Establishment License</strong> and Maricopa County sanitation readiness to choosing between commission splits, booth rental, and hybrid chairs.</p>
      </div>
    </section>

    <section class="sec sec-alt">
      <div class="wrap-narrow">
        <div class="card" style="padding:1.75rem;">
          <span class="badge">Interactive Income Calculator</span>
          <h2 class="h2" style="font-size:1.55rem;margin-top:0.55rem;">Booth Rental vs. Commission Chair Income Calculator</h2>
          <p style="font-size:0.9rem;color:var(--muted);margin:0 0 1.25rem;">Model your exact weekly take-home in Scottsdale based on client volume, ticket price, average tip %, booth rent, and commission split.</p>
          <div class="grid-3" style="gap:0.9rem;margin-bottom:1.15rem;">
            <div><label for="ch-cuts">Haircuts / Services per Week</label><input id="ch-cuts" type="number" value="42" min="5" max="120" /></div>
            <div><label for="ch-ticket">Average Service Price ($)</label><input id="ch-ticket" type="number" value="45" min="15" max="150" /></div>
            <div><label for="ch-tip">Average Tip (%)</label><input id="ch-tip" type="number" value="20" min="0" max="50" /></div>
          </div>
          <div class="grid-2" style="gap:0.9rem;margin-bottom:1.25rem;">
            <div><label for="ch-rent">Weekly Booth Rent ($/week)</label><input id="ch-rent" type="number" value="275" min="0" max="1000" /></div>
            <div><label for="ch-comm">Commission Split Kept by Barber (%)</label><input id="ch-comm" type="number" value="60" min="30" max="85" /></div>
          </div>
          <div id="ch-output" class="calc-result"></div>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap-narrow prose">
        <h2>1. Arizona Barbershop Establishment License Checklist</h2>
        <p>Every physical barbershop location in Scottsdale or Maricopa County must hold a separate <strong>Establishment License</strong> through <a href="https://bcb.az.gov" target="_blank" rel="noopener noreferrer" style="color:var(--copper);font-weight:700;">bcb.az.gov</a> before serving paying clients:</p>
        <ul>
          <li><strong>Business Formation &amp; Tax ID:</strong> Register an Arizona LLC through the Arizona Corporation Commission, obtain a federal EIN, and register for City of Scottsdale / Arizona Transaction Privilege Tax (TPT) if selling retail grooming products.</li>
          <li><strong>Commercial Zoning &amp; Build-Out:</strong> Verify plaza zoning permits personal services, adequate shampoo bowl plumbing, hot &amp; cold running water, smooth cleanable flooring around cutting stations, and closed soiled-towel hampers.</li>
          <li><strong>Infection-Control Station Readiness:</strong> Covered clean-towel cabinets, EPA-registered hospital disinfectant immersion jars at every station, blood-exposure first aid kit, sharps containers for straight-razor blades, and clearly posted individual + shop licenses.</li>
        </ul>

        <h2>2. Booth Rental vs. Commission in Scottsdale</h2>
        <table class="data-table" style="margin:1rem 0 1.5rem;">
          <thead><tr><th>Model</th><th>Typical Scottsdale Terms</th><th>Best Fit For</th></tr></thead>
          <tbody>
            <tr><td><strong>Commission Split</strong></td><td>50%–65% to barber + 100% tips; shop covers walk-ins, ads, software &amp; backbar</td><td>Newly licensed barbers building a local Scottsdale clientele fast</td></tr>
            <tr><td><strong>Weekly Booth Rental</strong></td><td>$200–$375/week depending on plaza visibility &amp; amenities</td><td>Established barbers with 35+ weekly repeat clients who want full schedule freedom</td></tr>
            <tr><td><strong>Hybrid / Cap Model</strong></td><td>Commission until a weekly threshold, then fixed cap</td><td>Growing shops rewarding high-volume master barbers without losing team cohesion</td></tr>
          </tbody>
        </table>

        <h2>3. Marketing Your Scottsdale Barbershop for Zero Ad Waste</h2>
        <ol>
          <li><strong>Google Business Profile &amp; Real Cut Photos:</strong> Post 3–5 authentic, natural-light haircut &amp; shop-floor photos every week and reply to every review mentioning your neighborhood (Grayhawk, Old Town, Kierland, Desert Ridge).</li>
          <li><strong>Online Booking + SMS Reminders:</strong> Reduce no-shows by 60%+ with 24-hour text reminders and frictionless mobile booking.</li>
          <li><strong>Get Listed in Local Directories:</strong> <a href="../list-your-shop/" style="color:var(--copper);font-weight:700;">Add your shop free on BarbershopInScottsdale.com</a> so neighborhood searchers find your exact address, hours, and booking page.</li>
        </ol>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 9. INTERACTIVE CLIPPER GUARD CHART & FADE GLOSSARY (/haircut-styles-and-fade-guide/)
// ----------------------------------------------------------------------------
writePage('/haircut-styles-and-fade-guide/', shell({
  base: '..',
  route: '/haircut-styles-and-fade-guide/',
  activeNav: 'styles',
  title: 'Haircut Styles, Fade Glossary & Interactive Clipper Guard Chart | Barbershop in Scottsdale',
  description: 'Interactive clipper guard length chart (#000 to #8 in mm and inches), Low/Mid/High/Drop/Burst fade breakdown, beard shapes by face shape, and exact phrases to tell your barber.',
  bodyHtml: `
    <section class="sec" style="background:linear-gradient(180deg,#FFFFFF 0%,#FAF8F4 100%);">
      <div class="wrap-narrow">
        <div class="breadcrumb"><a href="../">Home</a> / <a href="../barbering/">Barbering</a> / Haircut Styles &amp; Fade Guide</div>
        <span class="kicker">Client &amp; Apprentice Style Reference</span>
        <h1 class="h1">Clipper Guard Chart, Fade Glossary &amp; Beard Pairing Guide</h1>
        <p class="lead">Walk into any Scottsdale barbershop speaking the exact language of master barbers — click any guard number below to see its exact millimeter length and what to ask for.</p>
      </div>
    </section>

    <section class="sec sec-alt">
      <div class="wrap-narrow">
        <div class="card" style="padding:1.75rem;">
          <span class="badge">Interactive Guard Explorer</span>
          <h2 class="h2" style="font-size:1.5rem;margin-top:0.55rem;">Click a Clipper Guard Number</h2>
          <div class="pill-bar" style="margin:1rem 0 1.25rem;">
            ${['000', '0.5', '1', '2', '3', '4', '6', '8'].map((g) => `<button type="button" class="pill" data-guard-btn="${g}">#${g}</button>`).join('\n            ')}
          </div>
          <div id="guard-detail-box" style="padding-top:0.5rem;"></div>
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="wrap-narrow prose">
        <h2>Fade Heights Explained</h2>
        <div class="grid-2" style="margin:1rem 0 1.75rem;">
          <div class="card"><h3 class="h3">Low Fade &amp; Taper</h3><p style="margin:0;font-size:0.9rem;">Starts just above the ear and neckline. Keeps maximum fullness around the crown — ideal for conservative business roles and rounder or longer face shapes.</p></div>
          <div class="card"><h3 class="h3">Mid Fade</h3><p style="margin:0;font-size:0.9rem;">Starts around the temple ridge. Scottsdale's most requested fade height — crisp contrast that pairs cleanly with textured crops, comb-overs, and pompadours.</p></div>
          <div class="card"><h3 class="h3">High Skin Fade</h3><p style="margin:0;font-size:0.9rem;">Blends tight to the skin near the upper parietal ridge. Ultra-cool in 110°F Arizona summers and sharpens jawlines dramatically.</p></div>
          <div class="card"><h3 class="h3">Drop Fade &amp; Burst Fade</h3><p style="margin:0;font-size:0.9rem;">A <strong>Drop Fade</strong> arcs lower behind the ear to follow natural skull curvature; a <strong>Burst Fade</strong> radiates in a semi-circle around the ear for modern mullets and mohawk silhouettes.</p></div>
        </div>

        <h2>Neckline Finish: Tapered vs. Blocked vs. Rounded</h2>
        <ul>
          <li><strong>Tapered Neckline (Best Grow-Out):</strong> Naturally fades down to the skin at the nape so your haircut stays clean for 3+ weeks without harsh stubble lines.</li>
          <li><strong>Blocked (Squared) Neckline:</strong> Razor-crisp horizontal line that widens narrow necks — looks ultra-sharp on Day 1, best refreshed every 10–14 days.</li>
          <li><strong>Rounded Neckline:</strong> Softened corners around the nape; balanced middle ground between squared and tapered.</li>
        </ul>

        <h2>Matching Beard Shape to Your Face Shape</h2>
        <ul>
          <li><strong>Round Face:</strong> Keep cheeks tight and slightly sharper with extra length at the chin to elongate the profile.</li>
          <li><strong>Square Jawline:</strong> Maintain clean cheek lines and uniform short-to-medium sides with slight rounding under the chin.</li>
          <li><strong>Long / Oval Face:</strong> Add modest fullness along the sides and keep chin length controlled so the face stays balanced.</li>
        </ul>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 10. BARBER TOOLS & SANITATION (/barber-tools-and-sanitation/)
// ----------------------------------------------------------------------------
writePage('/barber-tools-and-sanitation/', shell({
  base: '..',
  route: '/barber-tools-and-sanitation/',
  activeNav: 'barbering',
  title: 'Essential Barber Tools, Clippers & Arizona Board Sanitation Guide | Barbershop in Scottsdale',
  description: 'Complete master barber tool kit breakdown (clippers, trimmers, shavers, Japanese shears, straight razors) and official Arizona infection-control and Barbicide disinfection standards.',
  bodyHtml: `
    <section class="sec">
      <div class="wrap-narrow prose">
        <div class="breadcrumb"><a href="../">Home</a> / <a href="../barbering/">Barbering</a> / Barber Tools &amp; Sanitation</div>
        <span class="kicker">Pro Kit &amp; Infection Control</span>
        <h1 class="h1">Essential Barber Tools &amp; Arizona Sanitation Standards</h1>
        <p class="lead">Whether you are assembling your first 1,200-hour school kit or inspecting the hygiene standards of a Scottsdale barbershop, here is what separates clean master craft from shortcuts.</p>

        <h2>Core Working Barber Station Kit</h2>
        <table class="data-table" style="margin:1rem 0 1.75rem;">
          <thead><tr><th>Tool Category</th><th>Purpose</th><th>Pro Buying Tip</th></tr></thead>
          <tbody>
            <tr><td><strong>Adjustable Lever Clipper</strong></td><td>Primary fading, tapering &amp; bulk blending</td><td>Look for crisp click-lever detents, cool-running fade blades &amp; strong rotary torque</td></tr>
            <tr><td><strong>Detachable Blade Clipper</strong></td><td>Heavy bulk removal &amp; fast classic buzzes</td><td>Metal blades (#000 through #3.5) cut effortlessly through dense, coarse hair</td></tr>
            <tr><td><strong>T-Blade Detail Trimmer</strong></td><td>Crisp hairlines, beard edges &amp; razor art</td><td>Zero-gap cautiously — sharp edges should never bite or irritate sensitive skin</td></tr>
            <tr><td><strong>Dual-Foil Shaver</strong></td><td>Bald skin-fade bases &amp; glass-smooth necks</td><td>Sanitize foils after every single client with EPA spray disinfectant</td></tr>
            <tr><td><strong>Japanese Convex Shears (5.5"–7")</strong></td><td>Scissor-over-comb, point cutting &amp; layering</td><td>Longer 6.5"–7" shears excel at scissor-over-comb blending; 5.5"–6" for detail</td></tr>
            <tr><td><strong>Replaceable-Blade Straight Razor</strong></td><td>Hot-towel shaves, cheek lines &amp; neck cleanups</td><td>Always load a brand-new single-use blade per client &amp; dispose straight into sharps</td></tr>
          </tbody>
        </table>

        <h2>Arizona Board Infection-Control Protocol (Every Client, Every Chair)</h2>
        <ol>
          <li><strong>Pre-Clean First:</strong> Disinfectants cannot penetrate hair clippings or oil. Wash combs, guards, and shears with soap and warm water before immersion.</li>
          <li><strong>EPA Hospital-Grade Immersion:</strong> Submerge non-porous tools in freshly mixed EPA-registered bactericidal, fungicidal, and virucidal liquid disinfectant (such as Barbicide) for the full manufacturer contact time (typically 10 minutes).</li>
          <li><strong>Single-Use Porous Items:</strong> Fresh sanitary neck strips prevent capes from touching bare skin; cotton, wooden spatulas, and razor blades are strictly single-client use.</li>
          <li><strong>Clean vs. Soiled Storage:</strong> Sanitized tools belong inside closed, labeled clean containers — never loose on a dusty counter beside used clips.</li>
        </ol>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 11. SCOTTSDALE PRICING & ETIQUETTE (/pricing-and-etiquette/)
// ----------------------------------------------------------------------------
writePage('/pricing-and-etiquette/', shell({
  base: '..',
  route: '/pricing-and-etiquette/',
  activeNav: 'guides',
  title: 'Scottsdale Barbershop Pricing Benchmarks, Tipping & Chair Etiquette (2026–2027)',
  description: 'Transparent 2026–2027 Scottsdale haircut, skin fade, beard trim & hot towel shave prices across North Scottsdale, Old Town, Desert Ridge & Palm Valley — plus fair tipping etiquette.',
  bodyHtml: `
    <section class="sec">
      <div class="wrap-narrow prose">
        <div class="breadcrumb"><a href="../">Home</a> / Pricing &amp; Chair Etiquette</div>
        <span class="kicker">2026–2027 Local Market Benchmarks</span>
        <h1 class="h1">Scottsdale Barbershop Pricing, Tipping &amp; Chair Etiquette</h1>
        <p class="lead">Honest numbers on what real grooming costs across Greater Scottsdale — and the simple chair etiquette that gets you your barber's absolute best work every visit.</p>

        <h2>2026–2027 Greater Scottsdale Service Price Benchmarks</h2>
        <table class="data-table" style="margin:1rem 0 1.75rem;">
          <thead><tr><th>Service</th><th>Neighborhood Plazas (Grayhawk, Desert Ridge, Palm Valley)</th><th>Boutique Parlors (Old Town, Scottsdale Quarter)</th></tr></thead>
          <tbody>
            <tr><td><strong>Standard Men's Haircut</strong></td><td>$35 – $50</td><td>$55 – $80+</td></tr>
            <tr><td><strong>Zero / Skin Fade</strong></td><td>$40 – $55</td><td>$60 – $85+</td></tr>
            <tr><td><strong>Beard Trim &amp; Razor Lineup</strong></td><td>$25 – $40</td><td>$35 – $55</td></tr>
            <tr><td><strong>Traditional Hot-Towel Shave</strong></td><td>$40 – $55</td><td>$55 – $75</td></tr>
            <tr><td><strong>Kids / Senior Cut</strong></td><td>$28 – $38</td><td>$40 – $55</td></tr>
            <tr><td><strong>Full Executive Cut + Shave + Facial</strong></td><td>$90 – $125</td><td>$130 – $180+</td></tr>
          </tbody>
        </table>

        <h2>Barbershop Tipping Etiquette in Arizona</h2>
        <ul>
          <li><strong>Standard Great Cut:</strong> <strong>18%–20%</strong> (e.g., $8–$10 on a $45 cut).</li>
          <li><strong>Above-and-Beyond Craft:</strong> <strong>22%–25%+</strong> for meticulous skin fades, detailed beard geometry, extra hot-towel care, or squeezing you in last minute.</li>
          <li><strong>Shop Owners Behind the Chair:</strong> Modern barbershop convention in Scottsdale is to tip owner-barbers just like any other barber providing hands-on service.</li>
        </ul>

        <h2>5 Unspoken Rules of Great Chair Etiquette</h2>
        <ol>
          <li><strong>Arrive With Clean, Product-Free Hair:</strong> Heavy wax or gel gums up precision clippers and hides natural growth patterns.</li>
          <li><strong>Give Early Cancellation Notice:</strong> Barbers earn per chair slot — cancel or reschedule at least 4–12 hours ahead whenever possible.</li>
          <li><strong>Bring 1–2 Realistic Photos:</strong> Show hair with a similar hairline and density to yours rather than guessing abstract terms.</li>
          <li><strong>Keep Your Head Still During Razor Detailing:</strong> Put the phone down while your barber works around ears, temples, and necklines.</li>
          <li><strong>Speak Up Before Leaving the Chair:</strong> Any professional barber wants to adjust a blend or length while you are still in the cape — never walk out unhappy in silence.</li>
        </ol>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 12. GUIDES INDEX (/guides/) + 3 DEDICATED LONG-FORM STANDALONE GUIDE PAGES
// ----------------------------------------------------------------------------
writePage('/guides/', shell({
  base: '..',
  route: '/guides/',
  activeNav: 'guides',
  title: 'Scottsdale Grooming, Barbering & Career Guides | Barbershop in Scottsdale',
  description: 'In-depth guides on desert hair & beard care, choosing a Scottsdale barber, barbershop vs. salon, clipper guard lengths, Arizona barber licensing & shop economics.',
  bodyHtml: `
    <section class="sec">
      <div class="wrap">
        <div class="breadcrumb"><a href="../">Home</a> / Editorial Guides</div>
        <span class="kicker">Scottsdale Grooming &amp; Craft Library</span>
        <h1 class="h1">Barbering, Grooming &amp; Career Guides</h1>
        <p class="lead">Filter by topic below to read full long-form guides written for Arizona clients, aspiring barbers, and shop owners.</p>
        <div class="pill-bar">
          ${['All', 'Barber Career & Licensing', 'Hair & Beard Craft', 'Neighborhoods', 'Shop Business'].map((c, i) => `<button type="button" class="pill ${i === 0 ? 'active' : ''}" data-cat-filter="${c}">${c}</button>`).join('\n          ')}
        </div>
        <div id="bis-guides-grid" class="grid-3"></div>
      </div>
    </section>
  `
}));

const standaloneGuides = [
  {
    slug: '/guides/desert-hair-and-beard-care/',
    title: 'Arizona Desert Grooming: Keeping Your Fade, Scalp & Beard Healthy in 110°F Dry Heat',
    desc: 'Practical Scottsdale desert hair and beard maintenance: wash cadence, jojoba beard oils, matte clays vs. greases, UV scalp protection, and fade refresh timing.',
    img: 'assets/commercial-still-1.jpg',
    cat: 'Hair & Beard Craft',
    sections: [
      ['Why Arizona Desert Air Wrecks Ordinary Grooming Routines', 'Scottsdale regularly drops below 12%–15% relative humidity between May and October. Combined with hard Valley municipal water rich in calcium and magnesium, daily harsh shampooing strips natural scalp lipids, causing tight, flaky skin right beneath short skin fades and brittle, wiry beards.'],
      ['The Ideal Scottsdale Wash & Conditioning Cadence', 'Wash with a gentle, sulfate-free shampoo 2 to 3 times per week. On off days — especially after golf, hiking McDowell Sonoran Preserve, or gym sessions — rinse thoroughly with lukewarm-to-cool water and apply a light moisturizing conditioner to keep hair pliable without clogging follicles.'],
      ['Beard Hydration & Product Selection for 110°F Summers', 'Apply 3–5 drops of cold-pressed jojoba, argan, or sweet-almond beard oil immediately after toweling dry while pores are open. Swap heavy oil-based pomades (which melt onto your forehead in summer heat) for breathable water-soluble matte clays, sea-salt sprays, or light creams.'],
      ['Maintenance Schedule & UV Scalp Protection', 'Skin fades stay razor-crisp on a 14-to-21-day cycle; scissor cuts hold shape 4–5 weeks. If you wear a buzz cut or skin fade outdoors on Scottsdale golf courses, apply a lightweight matte SPF 30+ mist along exposed crown and ear lines to prevent peeling and uneven fade tones.']
    ]
  },
  {
    slug: '/guides/how-to-choose-a-scottsdale-barber/',
    title: 'How to Choose the Right Barbershop in Scottsdale (7-Point Master Barber Checklist)',
    desc: 'A 7-point inspection checklist for choosing a top Scottsdale barbershop — Arizona license visibility, sanitation habits, fade transitions, consultation skill, and parking.',
    img: 'assets/shop-floor-scottsdale.jpg',
    cat: 'Neighborhoods',
    sections: [
      ['1. Visible Arizona State Licenses (#BAR & #SCOS)', 'Every legal Arizona barbershop must display both its Establishment License and each active barber\'s personal license at their station. Visible credentials signal a shop that respects state safety standards.'],
      ['2. Active Sanitation & Fresh Neck Strips', 'Before sitting down, glance at the station: clean blue Barbicide immersion jars, fresh sanitary neck strips, swept hair between clients, and individually sealed or fresh straight-razor blades are non-negotiable.'],
      ['3. Consultation Before Clippers Turn On', 'A master barber asks how you style your hair daily, checks cowlicks and crown swirls with dry hair first, and confirms exact guard lengths and neckline shape before making the first pass.'],
      ['4. Zoom In on Real Fade Transitions — Not Just Filters', 'When evaluating shop galleries or Google reviews, inspect the blending gradient behind the ear and at the parietal ridge under normal shop lighting rather than heavily edited ring-light shots.'],
      ['5. Transparent Pricing & Real Chair Consistency', 'Look for clear posted menus (no surprise add-ons for a simple neckline cleanup) and a stable crew of experienced barbers you can reliably rebook month after month.'],
      ['6. Logistics That Fit Your Weekly Routine', 'In Scottsdale, plaza parking makes a huge difference. North Scottsdale, Desert Ridge, McCormick Ranch, and Palm Valley offer zero-stress surface parking; Old Town parlors shine for walkable weekend vibes if you reserve early.'],
      ['7. The 3-Week Grow-Out Test', 'Anyone can make a fade look sharp for 48 hours. The true mark of a master barber is whether your cut still falls naturally and frames your head cleanly 21 days later.']
    ]
  },
  {
    slug: '/guides/barbershop-vs-salon-scottsdale/',
    title: 'Barbershop vs. Hair Salon in Scottsdale: Which One Fits Your Hair Type & Goals?',
    desc: 'Compare Scottsdale barbershops vs. hair salons across hair length, fade precision, straight-razor shaves, color work, pricing, and hybrid full-service shops.',
    img: 'assets/cut-skin-fade-beard.jpg',
    cat: 'Hair & Beard Craft',
    sections: [
      ['When a Dedicated Barbershop Wins Hands Down', 'Choose a licensed barbershop whenever you want skin fades, razor tapers, buzzes, sharp temple/forehead lineups, sculpted beards, or traditional steamed hot-towel straight-razor shaves. Barbers spend 1,200+ training hours and thousands of chair reps mastering short-hair geometry and clipper-over-comb graduation.'],
      ['When a Salon Stylist Is the Smarter Choice', 'Choose a licensed cosmetologist or salon when growing hair past collar length, requesting intricate multi-layer flow, balayage, dimensional highlights, or perms. Salon shear techniques excel at weight removal and long movement.'],
      ['The Rise of Hybrid Barbershop-Salons in Scottsdale', 'Several top Scottsdale shops — including full-service North Scottsdale studios like Fabulous Cuts — employ cross-trained master barbers and stylists side by side so men, women, kids, and executives can book fades, scissor cuts, color, waxing, and hot-towel shaves in one stop.']
    ]
  }
];

for (const g of standaloneGuides) {
  writePage(g.slug, shell({
    base: '../..',
    route: g.slug,
    activeNav: 'guides',
    title: `${g.title} | Barbershop in Scottsdale`,
    description: g.desc,
    bodyHtml: `
      <section class="sec">
        <div class="wrap-narrow prose">
          <div class="breadcrumb"><a href="../../">Home</a> / <a href="../">Guides</a> / ${esc(g.cat)}</div>
          <span class="kicker">${esc(g.cat)}</span>
          <h1 class="h1">${esc(g.title)}</h1>
          <img src="../../${g.img}" alt="${esc(g.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;border:1px solid var(--border);margin:1.25rem 0 1.75rem;" />
          ${g.sections.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join('\n          ')}
          <div class="card card-featured" style="margin-top:2rem;">
            <h3 class="h3">Ready to Book in Scottsdale?</h3>
            <p style="margin:0 0 1rem;">Compare all ${shops.length} verified shops across 10 Greater Scottsdale &amp; Valley areas.</p>
            <a href="../../directory/" class="btn btn-copper">Browse Full ${shops.length}-Shop Directory &rarr;</a>
          </div>
        </div>
      </section>
    `
  }));
}

// ----------------------------------------------------------------------------
// 13. SCOTTSDALE & VALLEY BARBER EVENTS, BATTLES & WORKSHOPS (/events/)
// ----------------------------------------------------------------------------
const eventsSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Active Barbershop Events, Fade Battles & Grooming Expos in Scottsdale & Phoenix Valley',
  url: `${SITE_URL}/events/`,
  description: `Active weekly events, annual barber battles, leadership summits, and look-and-learn workshops across Scottsdale, Tempe, Phoenix, Mesa & Greater Valley.`,
}, null, 2);

writePage('/events/', shell({
  base: '..',
  route: '/events/',
  activeNav: 'events',
  title: `Scottsdale & Phoenix Valley Barber Events, Battles & Workshops (${events.length} Active) | Barbershop in Scottsdale`,
  description: `Discover ${events.length} active and annual barbershop events across Scottsdale, Tempe, Phoenix, and the East/West Valley — including Friday Open Mic Comedy in Grayhawk, Downtown Tempe Barber Battle, Phoenix indie fade showdowns, Hairbrained Live, and PBA Executive Summit.`,
  schemaJson: eventsSchema,
  bodyHtml: `
    <section class="sec" style="background:linear-gradient(180deg,#FFFFFF 0%,#FAF8F4 100%);padding-bottom:2rem;">
      <div class="wrap">
        <div class="breadcrumb"><a href="../">Home</a> / Scottsdale &amp; Valley Barber Events</div>
        <span class="kicker">Live &amp; Annual Valley Grooming Calendar</span>
        <h1 class="h1">Scottsdale &amp; Phoenix Valley Barber Battles, Expos &amp; Active Events</h1>
        <p class="lead">Every active weekly gathering, annual barber battle, cutting masterclass, and industry summit happening across Scottsdale, Tempe, Phoenix, and surrounding Valley communities.</p>
        <div class="pill-bar" style="margin-top:1.25rem;">
          <button type="button" class="pill active" data-event-filter="All">All Valley Events (${events.length})</button>
          <button type="button" class="pill" data-event-filter="Weekly">Active Weekly</button>
          <button type="button" class="pill" data-event-filter="Battle">Barber Battles &amp; Festivals</button>
          <button type="button" class="pill" data-event-filter="Education">Masterclasses &amp; Bootcamps</button>
          <button type="button" class="pill" data-event-filter="Summit">Expos &amp; Summits</button>
        </div>
        <div id="bis-events-count" style="font-size:0.84rem;font-weight:700;color:var(--slate);"></div>
      </div>
    </section>

    <section class="sec sec-alt" style="padding-top:2.25rem;">
      <div class="wrap">
        <div id="bis-events-grid" class="grid-2"></div>
        <div class="card card-featured" style="margin-top:2rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1.25rem;">
          <div style="max-width:650px;">
            <span class="badge">Promoters, Academies &amp; Supply Houses</span>
            <h2 class="h2" style="font-size:1.5rem;margin:0.5rem 0 0.35rem;">Hosting a Barber Battle, Look-and-Learn, or Community Cut-a-Thon in the Valley?</h2>
            <p style="margin:0;color:var(--muted);font-size:0.9rem;">Send us your Phoenix, Scottsdale, Tempe, Mesa, or West Valley event dates to get featured on BarbershopInScottsdale.com.</p>
          </div>
          <a href="../list-your-shop/" class="btn btn-copper">+ Submit a Valley Event &rarr;</a>
        </div>
      </div>
    </section>
  `
}));

// ----------------------------------------------------------------------------
// 14. GREATER SCOTTSDALE & VALLEY BARBER, STYLIST & COSMETOLOGY SCHOOLS (/schools/)
// ----------------------------------------------------------------------------
const schoolsSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Greater Scottsdale & Phoenix Valley Barber, Hairstylist & Cosmetology Schools',
  numberOfItems: schools.length,
  itemListElement: schools.slice(0, 20).map((sc, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: `${sc.name} (${sc.city})`
  }))
}, null, 2);

writePage('/schools/', shell({
  base: '..',
  route: '/schools/',
  activeNav: 'schools',
  title: `${schools.length} Barber, Stylist & Cosmetology Schools in Scottsdale & Phoenix Valley | Barbershop in Scottsdale`,
  description: `Searchable directory of ${schools.length} Arizona Barbering & Cosmetology Board (bcb.az.gov) registered barber colleges, hairstylist academies, cosmetology schools, EVIT, West-MEC & GateWay CC programs across Scottsdale, Phoenix, Tempe, Mesa, Chandler, Glendale, Peoria, Surprise & Palm Valley.`,
  schemaJson: schoolsSchema,
  bodyHtml: `
    <section class="sec" style="background:linear-gradient(180deg,#FFFFFF 0%,#FAF8F4 100%);padding-bottom:2rem;">
      <div class="wrap">
        <div class="breadcrumb"><a href="../">Home</a> / <a href="../become-a-barber-arizona/">Become a Barber</a> / Valley Schools Directory</div>
        <span class="kicker">bcb.az.gov Registered Valley Campuses</span>
        <h1 class="h1">Scottsdale &amp; Valley Barber, Stylist &amp; Cosmetology Schools (${schools.length} Campuses)</h1>
        <p class="lead">Compare Board-licensed <strong>1,200-hour Barber Colleges</strong>, <strong>1,000-hour Hairstyling tracks</strong>, <strong>1,500-hour Cosmetology Academies</strong>, and low-tuition <strong>Public CTE / Community College</strong> programs across Scottsdale, Phoenix, Tempe, Mesa, Chandler, Glendale, Peoria, Surprise, Avondale &amp; Palm Valley.</p>

        <div class="search-bar-box" style="margin-top:1.25rem;">
          <input id="bis-school-search" type="search" placeholder="Search by school name, city (Scottsdale, Tempe, Mesa, Chandler, Glendale, Peoria, Surprise), EVIT, West-MEC, crossover..." style="margin-bottom:0.85rem;" />
          <div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--muted);margin-bottom:0.4rem;">Filter by Program Track:</div>
          <div class="pill-bar">
            ${['All', 'Barber', 'Cosmetology', 'Hairstylist', 'Esthetics', 'Crossover / CE', 'Instructor'].map((p, i) => `<button type="button" class="pill ${i === 0 ? 'active' : ''}" data-school-prog="${p}">${p}</button>`).join('\n            ')}
          </div>
          <div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--muted);margin-bottom:0.4rem;">Filter by Covered Valley Region:</div>
          <div class="pill-bar" style="margin-bottom:0.65rem;">
            ${['All', 'Scottsdale', 'Phoenix', 'East Valley', 'West Valley'].map((r, i) => `<button type="button" class="pill ${i === 0 ? 'active' : ''}" data-school-region="${r}">${r === 'All' ? `All Covered Areas (${schools.length})` : r}</button>`).join('\n            ')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;font-size:0.84rem;">
            <span id="bis-schools-count" style="font-weight:700;color:var(--slate);">Loading Valley schools...</span>
            <a href="https://bcb.az.gov/schools" target="_blank" rel="noopener noreferrer" style="color:var(--copper);font-weight:700;">Verify Live Standing on bcb.az.gov &nearr;</a>
          </div>
        </div>
      </div>
    </section>

    <section class="sec sec-alt" style="padding-top:2.25rem;">
      <div class="wrap">
        <div id="bis-schools-grid" class="grid-3"></div>
        <div class="card" style="margin-top:2rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
          <div>
            <h3 class="h3" style="margin:0 0 0.25rem;">Need the Exact 1,200-Hour Arizona Licensing Math?</h3>
            <p style="margin:0;font-size:0.88rem;color:var(--muted);">Use our interactive AZ Barber Timeline &amp; Cost Calculator ($177 PCS exams + $40 initial license + tuition estimator).</p>
          </div>
          <a href="../become-a-barber-arizona/" class="btn btn-slate">Open AZ Licensing Calculator &rarr;</a>
        </div>
      </div>
    </section>
  `
}));

// Sync legacy partners.json so any older consumer still works
fs.writeFileSync(
  path.join(ROOT, 'data', 'partners.json'),
  JSON.stringify({ updated: '2026-12-28', partners: shops }, null, 2),
  'utf8'
);

// Generate full sitemap.xml
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map((u) => `  <url><loc>${u}</loc><lastmod>2026-12-28</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

// Generate comprehensive llms.txt
const llmsTxt = `# Barbershop in Scottsdale — Greater Scottsdale & Arizona Barbering Resource
Canonical: ${SITE_URL}/

## Overview
An independent informational directory & barbering craft resource covering ${shops.length} verified barbershops across 10 Greater Scottsdale & Phoenix Valley areas, plus complete Arizona barber licensing (1,200 hours, bcb.az.gov), shop business economics, and interactive haircut/guard guides.

## 10 Covered Areas
${areas.map((a) => `- ${a.name} (${a.subareas}) — ${SITE_URL}/${a.slug}/ (${shops.filter((s) => s.areaSlug === a.slug).length} shops)`).join('\n')}

## Barbering Education & Career Pages
- Craft & Culture of Barbering: ${SITE_URL}/barbering/
- How to Become a Licensed Barber in Arizona (1,200 Hours, PCS Exams, 9 Schools): ${SITE_URL}/become-a-barber-arizona/
- Open & Run a Barbershop in Arizona (Booth Rental vs. Commission): ${SITE_URL}/open-a-barbershop-arizona/
- Haircut Styles, Fade Glossary & Interactive Clipper Guard Chart: ${SITE_URL}/haircut-styles-and-fade-guide/
- Barber Tools & Arizona Sanitation Standards: ${SITE_URL}/barber-tools-and-sanitation/
- Scottsdale Pricing & Chair Etiquette: ${SITE_URL}/pricing-and-etiquette/
- Submit or Claim a Barbershop Listing (Free): ${SITE_URL}/list-your-shop/

## Featured Partner (North Scottsdale / Grayhawk)
- Fabulous Cuts — 20701 N Scottsdale Rd, Ste 103C, Scottsdale, AZ 85255 | (480) 513-1099 | Mon–Thu 9–7, Fri–Sat 9–5, Sun 10–5
`;
fs.writeFileSync(path.join(ROOT, 'llms.txt'), llmsTxt, 'utf8');

console.log(`Generated ${allUrls.length} static HTML pages, ${shops.length} shops, sitemap.xml & llms.txt cleanly!`);
