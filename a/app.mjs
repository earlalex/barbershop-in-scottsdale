// a/app.mjs — Barbershop in Scottsdale ProtectJS v3.1 Directory, Interactive Tools & Shop Listing Intake
import { createSignal } from './protect.signals.esm.js';
import { defineContract, createBoundary, email as emailRule } from './protect.boundary.esm.js';

const BASE = document.documentElement.dataset.base || '.';
const DEFAULT_AREA = document.documentElement.dataset.defaultArea || 'All';

const areaSig = createSignal(DEFAULT_AREA, 'string');
const serviceSig = createSignal('All', 'string');
const walkInSig = createSignal(false, 'boolean');
const querySig = createSignal('', 'string');
const categorySig = createSignal('All', 'string');

let allShops = [];
let allArticles = [];

function esc(s) {
  return String(s || '').replace(/[&<>'"]/g, (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t));
}

function resolveImg(path) {
  if (!path) return '';
  if (path.startsWith('http') || path.startsWith('/')) return path;
  return `${BASE}/${path.replace(/^\.\//, '')}`;
}

function mapsUrl(shop) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name} ${shop.address}`)}`;
}

function renderDirectory() {
  const grid = document.getElementById('bis-shops-grid');
  if (!grid) return;

  const area = areaSig.get();
  const svc = serviceSig.get();
  const walkInOnly = walkInSig.get();
  const q = querySig.get().trim().toLowerCase();
  const maxItems = Number(grid.dataset.limit || 0);

  const filtered = allShops.filter((s) => {
    const areaOk = area === 'All' || s.areaSlug === area || (s.areaName || '').toLowerCase() === area.toLowerCase();
    const svcOk = svc === 'All' || (s.services || []).some((x) => x.toLowerCase().includes(svc.toLowerCase()));
    const walkOk = !walkInOnly || s.walkIns === true;
    const qOk =
      !q ||
      [s.name, s.neighborhood, s.areaName, s.city, s.address, s.summary, ...(s.services || [])]
        .join(' ')
        .toLowerCase()
        .includes(q);
    return areaOk && svcOk && walkOk && qOk;
  });

  const countEl = document.getElementById('bis-results-count');
  if (countEl) {
    countEl.textContent = `Showing ${maxItems && filtered.length > maxItems ? `${maxItems} of ${filtered.length}` : filtered.length} verified barbershop${filtered.length === 1 ? '' : 's'}`;
  }

  const list = maxItems > 0 ? filtered.slice(0, maxItems) : filtered;
  if (!list.length) {
    grid.innerHTML = `
      <div class="card" style="grid-column:1/-1;text-align:center;padding:2.5rem;">
        <h3 class="h3">No barbershops match that exact filter yet</h3>
        <p style="color:var(--muted);margin-bottom:1.25rem;">Try resetting your search filters, or add a local shop to the Scottsdale &amp; Valley directory for free.</p>
        <a href="${BASE}/list-your-shop/" class="btn btn-copper">+ Submit a Barbershop</a>
      </div>`;
    return;
  }

  grid.innerHTML = list
    .map((s) => {
      const claimHref = `${BASE}/list-your-shop/?shop=${encodeURIComponent(s.name)}&area=${encodeURIComponent(s.areaName)}`;
      const primaryBtn = s.bookingUrl
        ? `<a href="${esc(s.bookingUrl)}" target="_blank" rel="noopener noreferrer" class="btn ${s.featured ? 'btn-copper' : 'btn-slate'}" style="flex:1;padding:0.6rem 0.9rem;font-size:0.78rem;">${esc(s.ctaLabel || 'Visit Website')} &rarr;</a>`
        : `<a href="${esc(mapsUrl(s))}" target="_blank" rel="noopener noreferrer" class="btn btn-slate" style="flex:1;padding:0.6rem 0.9rem;font-size:0.78rem;">Directions &amp; Reviews &rarr;</a>`;

      return `
        <article class="card ${s.featured ? 'card-featured' : ''}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
          <div style="position:relative;aspect-ratio:16/9;background:#14171D;overflow:hidden;border-bottom:1px solid var(--border);">
            <img src="${esc(resolveImg(s.image))}" alt="${esc(s.name)} — ${esc(s.areaName)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;object-position:center 25%;" />
            <span class="badge ${s.featured ? '' : 'badge-slate'}" style="position:absolute;top:0.7rem;left:0.7rem;background:${s.featured ? '#B84A27' : 'rgba(255,255,255,0.95)'};color:${s.featured ? '#FFF' : '#14171D'};border:none;">${esc(s.badge)}</span>
            ${s.walkIns ? `<span class="badge badge-sage" style="position:absolute;bottom:0.7rem;right:0.7rem;background:rgba(233,245,238,0.95);">Walk-Ins Welcome</span>` : ''}
          </div>
          <div style="padding:1.3rem;display:flex;flex-direction:column;flex:1;gap:0.55rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;font-size:0.74rem;font-weight:800;text-transform:uppercase;color:var(--copper);">
              <span>${esc(s.areaName)}</span>
              <span style="color:var(--muted);">${esc(s.priceRange || '$$')}</span>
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
              !s.featured
                ? `<div style="margin-top:0.35rem;font-size:0.75rem;color:var(--muted);">Own this shop? <a href="${claimHref}" style="color:var(--copper);font-weight:700;">Claim or update listing</a></div>`
                : `<div style="margin-top:0.35rem;font-size:0.75rem;color:var(--sage);font-weight:700;">✓ Verified Active Partner · ${esc(s.phone)}</div>`
            }
          </div>
        </article>
      `;
    })
    .join('');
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
    const boardFees = 100 + 77 + 40; // PCS Written ($100) + Practical ($77) + AZ Initial License ($40)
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
   PROTECTJS BOUNDARY-VALIDATED SHOP LISTING / CLAIM FORM (/list-your-shop/)
   ============================================================================ */
function initListingForm() {
  const form = document.getElementById('shop-listing-form');
  if (!form) return;

  // Pre-fill if arrived via "Claim or update listing" link
  const params = new URLSearchParams(window.location.search);
  if (params.get('shop') && document.getElementById('ls-shop')) {
    document.getElementById('ls-shop').value = params.get('shop');
    if (document.getElementById('ls-type')) document.getElementById('ls-type').value = 'Claim / Update Existing Listing';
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
    listingType: 'string',
  });
  const validate = createBoundary(ListingContract, (d) => ({ ok: true, d }), {
    onViolation: 'return',
    fallback: { ok: false },
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const status = document.getElementById('ls-status');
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
      listingType: document.getElementById('ls-type')?.value || 'Free Directory Listing',
      notes: document.getElementById('ls-notes')?.value.trim() || '',
    };

    const res = validate(payload);
    if (!res || !res.ok || payload.shopName.length < 2 || payload.address.length < 5) {
      if (status) {
        status.textContent = 'Please complete your shop name, contact name, valid email, and full street address.';
        status.style.color = '#B84A27';
      }
      return;
    }

    const subject = encodeURIComponent(`[BarbershopInScottsdale.com] ${payload.listingType} — ${payload.shopName} (${payload.area})`);
    const body = encodeURIComponent(
      [
        `Listing Request Type: ${payload.listingType}`,
        `Shop Name: ${payload.shopName}`,
        `Owner / Contact: ${payload.ownerName}`,
        `Email: ${payload.email}`,
        `Phone: ${payload.phone || 'N/A'}`,
        `Area: ${payload.area}`,
        `Address: ${payload.address}`,
        `Website / Booking URL: ${payload.website || 'N/A'}`,
        `Hours: ${payload.hours || 'N/A'}`,
        `Specialties / Services: ${payload.services || 'N/A'}`,
        ``,
        `Additional Notes / Bio:`,
        payload.notes || '(none)',
      ].join('\n')
    );

    if (status) {
      status.textContent = '✓ Listing validated via ProtectJS! Opening your submission email to contact@thefabulousexperience.com...';
      status.style.color = '#2D6A4F';
    }
    window.location.href = `mailto:contact@thefabulousexperience.com?subject=${subject}&body=${body}`;
    form.reset();
  });
}

async function boot() {
  try {
    const [sRes, gRes] = await Promise.all([
      fetch(`${BASE}/data/shops.json`),
      fetch(`${BASE}/data/guides.json`),
    ]);
    if (sRes.ok) allShops = (await sRes.json()).shops || [];
    if (gRes.ok) allArticles = (await gRes.json()).articles || [];
  } catch (err) {
    console.warn('[BarbershopInScottsdale]: Data load error', err);
  }

  areaSig.subscribe(renderDirectory);
  serviceSig.subscribe(renderDirectory);
  walkInSig.subscribe(renderDirectory);
  querySig.subscribe(renderDirectory);
  categorySig.subscribe(renderGuides);

  renderDirectory();
  renderGuides();
  initAzLicenseCalculator();
  initChairIncomeCalculator();
  initGuardChart();
  initListingForm();

  document.getElementById('bis-search-input')?.addEventListener('input', (e) => {
    querySig.set(e.target.value || '');
  });
  document.getElementById('bis-walkin-toggle')?.addEventListener('change', (e) => {
    walkInSig.set(Boolean(e.target.checked));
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

  const modal = document.getElementById('guide-modal');
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
}

boot();
