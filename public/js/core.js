// Shared browser code for the locator and the route planner:
// data loading, place search (geocoding), badges and result cards.
window.FAFCore = (function () {
  const FRESH_DAYS = 90;
  let data = null, places = null, confirmed = new Set(), loading = null;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = 3958.8, rad = Math.PI / 180;
  const dist = (a, b, c, d) => { const x = Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

  function load() {
    return (loading ??= Promise.all([
      fetch('/data/points.json').then((r) => r.json()),
      fetch('/data/places.json').then((r) => r.json()),
    ]).then(([a, b]) => { data = a; places = b; confirmed = new Set(a.confirmed || []); return { data, places }; }));
  }

  // Point fields: [lat, lon, chainIdx, law, brand, addr, city, state, zip, hours, key, conf]
  const cls = (p) => (p[3] === 1 ? 'law' : confirmed.has(data.chains[p[2]]) ? 'confirmed' : 'reported');
  const label = { confirmed: 'Chain policy', reported: 'Reported', law: 'State law' };

  const day = (iso) => Date.parse(iso + 'T12:00:00Z');
  const fmtDate = (iso, year = true) => new Date(day(iso)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  const ageDays = (iso) => (Date.now() - day(iso)) / 864e5;

  const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Markup for the confirmation line. Same output as src/components/ConfBadge.astro.
  function confInner(date, result) {
    if (ageDays(date) > FRESH_DAYS) return `<span class="conf-date">Last checked ${fmtDate(date)}</span>`;
    const thisYear = new Date(day(date)).getUTCFullYear() === new Date().getUTCFullYear();
    if (result === 'working') return `<span class="badge fresh">${CHECK}Working recently</span><span class="conf-date">Confirmed ${fmtDate(date, !thisYear)}</span>`;
    return `<span class="badge problem">${result === 'charges' ? 'Reported charging for air' : 'Reported not working'}</span><span class="conf-date">${fmtDate(date, !thisYear)}</span>`;
  }
  const confHTML = (p) => (p[11] ? `<div class="loc-conf" data-conf="${esc(p[11][0])}" data-result="${esc(p[11][1])}">${confInner(p[11][0], p[11][1])}</div>` : '');
  const reportURL = (p) => `/report/?key=${encodeURIComponent(p[10])}&place=${encodeURIComponent(`${p[4]}, ${p[5]}, ${p[6]}, ${p[7]}`)}`;

  // One result card. opts: { num, right (html for the top-right pill), directions (url), extra (html) }
  function locHTML(p, i, opts = {}) {
    const c = cls(p), slug = data.chains[p[2]];
    const policyHref = slug !== 'state-law' ? `/chains/${slug}/` : '/free-air-laws/';
    const dir = opts.directions || `https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}`;
    return `<li class="loc ${c}" data-i="${i}">
      <span class="loc-avatar num">${opts.num ?? i + 1}</span>
      <div class="loc-body">
        <div class="loc-top"><span class="loc-name">${esc(p[4])}</span>${opts.right || ''}</div>
        ${confHTML(p)}
        <div class="loc-addr">${esc(p[5])}, ${esc(p[6])}, ${esc(p[7])} ${esc(p[8])}</div>
        ${opts.extra || ''}
        ${p[9] ? `<div class="loc-hours">${esc(p[9]).replace(/;/g, ' ·')}</div>` : ''}
        <div class="loc-actions"><a class="badge ${c}" href="${policyHref}" title="Why we list this as free air">${label[c]}</a>
          <a class="loc-link" href="${dir}" target="_blank" rel="nofollow noopener">Directions</a>
          <a class="loc-link subtle" href="${reportURL(p)}">Is it working?</a></div>
      </div></li>`;
  }

  // Turn "City, ST", "City" or a ZIP into a point. Needs load() first.
  const cache = {};
  const getJSON = (u) => (cache[u] ??= fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  async function geocode(raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (!q) return null;
    const zip = q.match(/\b(\d{5})\b/);
    if (zip) {
      const shard = await getJSON(`/data/zips/${zip[1].slice(0, 3)}.json`);
      const z = shard && shard[zip[1]];
      if (z) return { lat: z[0], lon: z[1], label: `${zip[1]} (${z[2]})` };
    }
    const [cityPart, stPart] = q.split(',').map((s) => s.trim());
    if (!cityPart) return null;
    const exact = places.find((p) => p[0] === 'c' && p[1].toLowerCase() === `${cityPart}, ${stPart || ''}`.trim());
    if (exact) return { lat: exact[2], lon: exact[3], label: exact[1] };
    const letter = /[a-z]/.test(cityPart[0]) ? cityPart[0] : '_';
    const towns = (await getJSON(`/data/towns/${letter}.json`)) || [];
    let matches = towns.filter((t) => t[0].toLowerCase().split(', ')[0] === cityPart);
    if (stPart) matches = matches.filter((t) => t[0].toLowerCase().endsWith(', ' + stPart.slice(0, 2)));
    if (!matches.length && !stPart) matches = towns.filter((t) => t[0].toLowerCase().startsWith(cityPart));
    if (!matches.length) {
      const ours = places.filter((p) => p[0] === 'c' && p[1].toLowerCase().startsWith(cityPart)).sort((a, b) => b[4] - a[4])[0];
      return ours ? { lat: ours[2], lon: ours[3], label: ours[1] } : null;
    }
    // Several towns share the name: prefer the one with the most of our locations nearby.
    const score = (t) => data.points.reduce((n, p) => n + (Math.abs(p[0] - t[1]) < 0.4 && Math.abs(p[1] - t[2]) < 0.5 ? 1 : 0), 0);
    const best = matches.length === 1 ? matches[0] : matches.map((t) => [score(t), t]).sort((a, b) => b[0] - a[0])[0][1];
    return { lat: best[1], lon: best[2], label: best[0] };
  }

  function fillDatalist(el) {
    el.innerHTML = places.filter((p) => p[0] === 'c' && p[4] >= 2).sort((x, y) => y[4] - x[4]).slice(0, 1500)
      .map((p) => `<option value="${esc(p[1])}"></option>`).join('');
  }

  // Static pages render badges at build time; expire stale ones in the browser.
  function refreshBadges(root = document) {
    root.querySelectorAll('.loc-conf[data-conf]').forEach((el) => { el.innerHTML = confInner(el.dataset.conf, el.dataset.result); });
  }

  return {
    load, get data() { return data; }, get places() { return places; },
    esc, dist, cls, label, fmtDate, confHTML, reportURL, locHTML, geocode, fillDatalist, refreshBadges, FRESH_DAYS,
  };
})();
