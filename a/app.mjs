// a/app.mjs — Barbershop in Scottsdale ProtectJS v3.1 Directory, Blog Reader & Partner Lead Validator
import { createSignal } from './protect.signals.esm.js';
import { defineContract, createBoundary, email as emailRule, oneOf } from './protect.boundary.esm.js';

const BASE = document.documentElement.dataset.base || '.';
const areaSig = createSignal('All', 'string');
const serviceSig = createSignal('All', 'string');
const categorySig = createSignal('All', 'string');

let allPartners = [];
let allArticles = [];

function esc(s) {
  return String(s || '').replace(/[&<>'"]/g, (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t));
}

function resolveImg(path) {
  if (!path) return '';
  if (path.startsWith('http') || path.startsWith('/')) return path;
  return `${BASE}/${path.replace(/^\.\//, '')}`;
}

function renderPartners() {
  const grid = document.getElementById('bis-partners-grid');
  if (!grid) return;
  const area = areaSig.get();
  const svc = serviceSig.get();

  const filtered = allPartners.filter((p) => {
    const areaOk = area === 'All' || (p.areasServed || []).some((a) => a.toLowerCase().includes(area.toLowerCase())) || (p.neighborhood || '').toLowerCase().includes(area.toLowerCase());
    const svcOk = svc === 'All' || (p.services || []).some((s) => s.toLowerCase().includes(svc.toLowerCase()));
    return areaOk && svcOk;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;">No partner barbershops match that filter yet — <a href="#partner-apply" style="color:#E9CE7B;">claim this Scottsdale neighborhood slot</a> or reset filters.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((p) => {
    const ext = p.bookingUrl.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `
      <article class="card ${p.featured ? 'card-featured' : ''}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
        <div style="position:relative;aspect-ratio:16/10;background:#0A0B0E;overflow:hidden;border-bottom:1px solid #252935;">
          <img src="${esc(resolveImg(p.image))}" alt="${esc(p.name)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;object-position:center 25%;" />
          <span class="badge ${p.isPartnerSlot ? 'badge-gold' : ''}" style="position:absolute;top:0.75rem;left:0.75rem;background:rgba(10,11,14,0.88);">${esc(p.badge)}</span>
          <span style="position:absolute;bottom:0.75rem;right:0.75rem;background:rgba(10,11,14,0.88);color:#E9CE7B;padding:3px 9px;font-size:0.78rem;font-weight:800;border-radius:2px;">★ ${esc(p.rating)} (${esc(p.reviewCount)})</span>
        </div>
        <div style="padding:1.4rem;display:flex;flex-direction:column;flex:1;gap:0.65rem;">
          <div style="font-size:0.76rem;color:#E9CE7B;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;">${esc(p.neighborhood)} &bull; ${esc(p.priceRange)}</div>
          <h3 style="margin:0;font-size:1.25rem;font-weight:900;">${esc(p.name)}</h3>
          <p style="margin:0;font-size:0.86rem;color:#C9CED9;"><strong>Address:</strong> ${esc(p.address)}</p>
          <p style="margin:0;font-size:0.86rem;color:#A6ACB9;"><strong>Hours:</strong> ${esc(p.hours)}</p>
          <p style="margin:0;font-size:0.88rem;color:#D4D8E2;flex:1;">${esc(p.perks)}</p>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin:0.25rem 0 0.5rem;">
            ${(p.services || []).map((s) => `<span style="font-size:0.72rem;background:#0A0B0E;border:1px solid #2A2F3D;padding:2px 7px;border-radius:2px;color:#C9CED9;">${esc(s)}</span>`).join('')}
          </div>
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:auto;">
            <a href="${esc(p.bookingUrl)}"${ext} class="btn ${p.featured ? 'btn-crimson' : 'btn-gold'}" style="flex:1;padding:0.68rem;">
              ${p.isPartnerSlot ? 'Claim This Partner Slot' : 'Book Online (SAVE5)'}
            </a>
            ${!p.isPartnerSlot ? `<a href="tel:+14805131099" class="btn btn-outline" style="padding:0.68rem;">${esc(p.phone)}</a>` : ''}
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderGuides() {
  const grid = document.getElementById('bis-guides-grid');
  if (!grid) return;
  const cat = categorySig.get();
  const filtered = allArticles.filter((a) => cat === 'All' || a.category === cat);

  grid.innerHTML = filtered.map((a) => `
    <article class="card" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
      <div style="aspect-ratio:16/9;overflow:hidden;border-bottom:1px solid #252935;background:#0A0B0E;">
        <img src="${esc(resolveImg(a.image))}" alt="${esc(a.title)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />
      </div>
      <div style="padding:1.35rem;display:flex;flex-direction:column;flex:1;gap:0.6rem;">
        <div style="display:flex;justify-content:space-between;font-size:0.74rem;color:#E9CE7B;font-weight:800;text-transform:uppercase;">
          <span>${esc(a.category)}</span>
          <span style="color:#A6ACB9;">${esc(a.readTime)}</span>
        </div>
        <h3 style="margin:0;font-size:1.12rem;line-height:1.3;">${esc(a.title)}</h3>
        <p style="margin:0;font-size:0.88rem;color:#A6ACB9;flex:1;">${esc(a.summary)}</p>
        <button type="button" class="btn btn-outline bis-read-guide" data-guide-id="${esc(a.id)}" style="width:100%;padding:0.62rem;font-size:0.75rem;">
          Read Full Guide &rarr;
        </button>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.bis-read-guide').forEach((btn) => {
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
        <span class="badge badge-gold">${esc(art.category)} &bull; ${esc(art.neighborhood)}</span>
        <h2 style="margin:0.6rem 0 0;font-size:1.55rem;line-height:1.2;">${esc(art.title)}</h2>
      </div>
      <button type="button" id="close-guide-modal" style="background:transparent;border:none;color:#A6ACB9;font-size:2rem;line-height:1;cursor:pointer;">&times;</button>
    </div>
    <img src="${esc(resolveImg(art.image))}" alt="${esc(art.title)}" style="width:100%;max-height:300px;object-fit:cover;border-radius:4px;margin-bottom:1.25rem;border:1px solid #252935;" />
    ${(art.body || []).map((p) => `<p style="color:#D8DCE6;line-height:1.72;margin:0 0 1rem;">${esc(p)}</p>`).join('')}
    <div style="margin-top:1.5rem;padding-top:1rem;border-top:1px solid #252935;display:flex;gap:0.75rem;flex-wrap:wrap;">
      <a href="${esc(art.ctaUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-crimson">${esc(art.ctaText)} &rarr;</a>
      <button type="button" id="close-guide-modal-2" class="btn btn-outline">Close</button>
    </div>
  `;
  modal.classList.add('open');
  document.getElementById('close-guide-modal')?.addEventListener('click', () => modal.classList.remove('open'));
  document.getElementById('close-guide-modal-2')?.addEventListener('click', () => modal.classList.remove('open'));
}

async function boot() {
  try {
    const [pRes, gRes] = await Promise.all([
      fetch(`${BASE}/data/partners.json`),
      fetch(`${BASE}/data/guides.json`),
    ]);
    if (pRes.ok) allPartners = (await pRes.json()).partners || [];
    if (gRes.ok) allArticles = (await gRes.json()).articles || [];
  } catch (err) {
    console.warn('[BarbershopInScottsdale]: Data fetch error', err);
  }

  areaSig.subscribe(renderPartners);
  serviceSig.subscribe(renderPartners);
  categorySig.subscribe(renderGuides);
  renderPartners();
  renderGuides();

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
  modal?.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });
}

// ProtectJS Boundary-Validated Partner Shop / Local Lead Inquiry Form
const PartnerContract = defineContract({
  shopName: 'string',
  email: emailRule(),
  area: oneOf(['North Scottsdale / Grayhawk', 'Old Town Scottsdale', 'Kierland / Scottsdale Quarter', 'DC Ranch / Silverleaf', 'South Scottsdale / Paradise Valley']),
  goal: 'string',
});

const validatePartner = createBoundary(PartnerContract, (d) => ({ ok: true, d }), {
  onViolation: 'return',
  fallback: { ok: false },
});

document.getElementById('partner-lead-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const status = document.getElementById('partner-form-status');
  const shopName = document.getElementById('p-shop')?.value.trim() || '';
  const emailVal = document.getElementById('p-email')?.value.trim() || '';
  const area = document.getElementById('p-area')?.value || 'Old Town Scottsdale';
  const goal = document.getElementById('p-goal')?.value.trim() || '';

  const res = validatePartner({ shopName, email: emailVal, area, goal });
  if (!res || !res.ok || shopName.length < 2 || goal.length < 5) {
    if (status) { status.textContent = 'Please provide your shop name, valid email, and partnership goals.'; status.style.color = '#FF858D'; }
    return;
  }
  const sub = encodeURIComponent(`[BarbershopInScottsdale.com] Featured Partner Request — ${shopName} (${area})`);
  const body = encodeURIComponent(`Shop: ${shopName}\nEmail: ${emailVal}\nArea: ${area}\n\n${goal}`);
  if (status) { status.textContent = '✓ Request validated! Opening email to contact@thefabulousexperience.com...'; status.style.color = '#34D399'; }
  window.location.href = `mailto:contact@thefabulousexperience.com?subject=${sub}&body=${body}`;
  e.target.reset();
});

boot();
