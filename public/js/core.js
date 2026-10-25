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
  // Plain-language status labels (mirrored in src/lib/data.ts).
  const label = { confirmed: 'Free here', reported: 'Usually free · ask', law: 'Free by state law' };
  const labelWhy = {
    confirmed: 'This chain offers free air at all or most stores, according to several sources',
    reported: 'Listed as free on free-air lists, but not confirmed. Ask inside if the machine charges',
    law: 'State law requires free air here (with conditions)',
  };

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
  const info = (p) => p[11] || {};
  const confHTML = (p) => { const c = info(p).c; return c ? `<div class="loc-conf" data-conf="${esc(c[0])}" data-result="${esc(c[1])}">${confInner(c[0], c[1])}</div>` : ''; };
  const isFresh = (p) => { const c = info(p).c; return !!c && c[1] === 'working' && ageDays(c[0]) <= FRESH_DAYS; };

  // Amenity chips. Same rules as amenities() in src/lib/data.ts.
  const DAYS = { restroom: 180, autoPsi: 365, price: 7 };
  const ICONS = {
    hwy: '<path d="M5 3h14l-1.5 9.5L12 21l-5.5-8.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 7v3m0 3v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    ev: '<path d="M13 2 5 13h6l-1 9 8-11h-6z" fill="currentColor"/>',
    restroom: '<path d="M12 3v18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="6.5" cy="5" r="2" fill="currentColor"/><circle cx="17.5" cy="5" r="2" fill="currentColor"/><path d="M4.5 9h4l1 6H8v6H5v-6H3.5zM15.5 9h4v6h-1v6h-2v-6h-1z" fill="currentColor"/>',
    autopsi: '<path d="M4 16a8 8 0 1 1 16 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="m12 16 4-5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16" r="1.6" fill="currentColor"/>',
    price: '<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M4 21h12M8 8h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M15 10h1.5a1.5 1.5 0 0 1 1.5 1.5V17a1.5 1.5 0 0 0 3 0V8l-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  function amenities(p) {
    const x = info(p), out = [];
    if (x.hw) out.push({ id: 'hwy', text: `Easy highway access · ${x.hw[0]}`, title: `About ${(+x.hw[1]).toFixed(1)} mi of driving to or from ${x.hw[0]}` });
    if (x.ev) out.push({ id: 'ev', text: x.ev[0] ? 'EV fast charging' : 'EV charging', title: `On site: ${x.ev.slice(1).join(', ')}` });
    const rc = x.rc && ageDays(x.rc[1]) <= DAYS.restroom ? x.rc : null;
    if (rc && rc[0] === 1) out.push({ id: 'restroom', text: 'Clean restrooms', title: `Reported clean by a driver on ${fmtDate(rc[1])}` });
    else if (!rc && (data.restroomChains || []).includes(data.chains[p[2]])) out.push({ id: 'restroom', text: 'Top-rated restrooms', title: 'Chain rated among the best for restrooms in GasBuddy reports' });
    if (x.ap && x.ap[0] === 1 && ageDays(x.ap[1]) <= DAYS.autoPsi) out.push({ id: 'autopsi', text: 'Auto-stop air (set your PSI)', title: `Reported by a driver on ${fmtDate(x.ap[1])}` });
    if (x.pr && ageDays(x.pr[1]) <= DAYS.price) out.push({ id: 'price', text: `Regular $${(+x.pr[0]).toFixed(2)}`, title: `Reported by a driver on ${fmtDate(x.pr[1])}` });
    return out;
  }
  const has = (p, id) => amenities(p).some((a) => a.id === id);
  const amenityHTML = (p) => { const a = amenities(p); return a.length ? `<div class="amen">${a.map((m) => `<span class="amen-chip ${m.id}" title="${esc(m.title)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[m.id]}</svg>${esc(m.text)}</span>`).join('')}</div>` : ''; };

  // Filters shared by the locator and route planner: ids from amenities() plus 'fresh'.
  const FILTERS = [
    { id: 'open', label: 'Open now' },
    { id: 'hwy', label: 'Easy highway access' },
    { id: 'ev', label: 'EV charging' },
    { id: 'restroom', label: 'Good restrooms' },
    { id: 'autopsi', label: 'Auto-stop air' },
    { id: 'fresh', label: 'Working recently' },
  ];
  const passes = (p, active) => [...active].every((id) => (id === 'fresh' ? isFresh(p) : id === 'open' ? isOpen(p) : has(p, id)));
  function filterBar(el, onChange) {
    const active = new Set();
    el.innerHTML = FILTERS.map((f) => `<button type="button" class="fchip" data-f="${f.id}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true">${f.id === 'open' ? '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' : ICONS[f.id] || '<path d="M3.5 12.5 9 18 20.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'}</svg>${f.label}<span class="fcount"></span></button>`).join('');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('.fchip'); if (!b) return;
      const on = !active.has(b.dataset.f);
      on ? active.add(b.dataset.f) : active.delete(b.dataset.f);
      b.setAttribute('aria-pressed', on);
      onChange(active);
    });
    // Show how many of the current candidates have each amenity.
    const counts = (list) => el.querySelectorAll('.fchip').forEach((b) => {
      const n = list.filter((p) => passes(p, new Set([b.dataset.f]))).length;
      b.querySelector('.fcount').textContent = n ? n : '';
      b.classList.toggle('none', !n && !active.has(b.dataset.f));
    });
    return { active, counts };
  }

  // Weekly regional regular gas price (EIA) for a state.
  function priceLine(st) {
    const pr = data.prices; const s = pr && pr.byState[st];
    if (!s) return '';
    const ch = Math.abs(s.change) < 0.005 ? 'no change' : `${s.change < 0 ? '▼' : '▲'} ${Math.round(Math.abs(s.change) * 100)}¢ this week`;
    return `<div class="price-line" title="${esc(pr.source)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.price}</svg><div><div class="pl-main">Regular gas <strong>$${s.price.toFixed(2)}</strong> <span class="${s.change < 0 ? 'down' : 'up'}">${ch}</span></div><div class="pl-sub">${esc(s.area)} · week of ${fmtDate(pr.week, false)} · EIA</div></div></div>`;
  }
  const reportURL = (p) => `/report/?key=${encodeURIComponent(p[10])}&place=${encodeURIComponent(`${p[4]}, ${p[5]}, ${p[6]}, ${p[7]}`)}`;

  // ── Opening hours ────────────────────────────────────────────
  // Parses the OpenStreetMap-style hours in the data ("Mo-Fr 08:00-18:00; Sa 08:00-17:00; Su closed",
  // "24/7", "Mo-Su 06:00-02:00") and works out open/closed in the store's own time zone.
  const DAYN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const DAYLONG = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hoursCache = new Map();
  function parseHours(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (hoursCache.has(s)) return hoursCache.get(s);
    let week = null;
    if (s === '24/7') week = Array.from({ length: 7 }, () => [[0, 1440]]);
    else {
      week = Array.from({ length: 7 }, () => []);
      for (const rule of s.split(';').map((x) => x.trim()).filter(Boolean)) {
        const m = rule.match(/^([A-Za-z,\- ]+?)\s+(.+)$/);
        if (!m) { week = null; break; }
        const days = [];
        for (const part of m[1].split(',')) {
          const [a, b] = part.trim().split('-');
          const ia = DAYN.indexOf(a), ib = b ? DAYN.indexOf(b) : ia;
          if (ia < 0 || ib < 0) { week = null; break; }
          for (let i = ia; ; i = (i + 1) % 7) { days.push(i); if (i === ib) break; }
        }
        if (!week) break;
        const ivs = [];
        if (!/^(closed|off)$/i.test(m[2].trim())) {
          for (const r of m[2].split(',')) {
            const t = r.trim().match(/^(\d\d):(\d\d)-(\d\d):(\d\d)$/);
            if (!t) { week = null; break; }
            ivs.push([+t[1] * 60 + +t[2], +t[3] * 60 + +t[4]]);
          }
        }
        if (!week) break;
        for (const d of days) week[d] = ivs;
      }
    }
    hoursCache.set(s, week);
    return week;
  }
  const tzFmt = new Map();
  function localNow(tz) {
    try {
      let f = tzFmt.get(tz);
      if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZoneName: 'short' }); tzFmt.set(tz, f); }
      const parts = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
      return { day: DAYLONG.indexOf(parts.weekday), min: (+parts.hour % 24) * 60 + +parts.minute, abbr: parts.timeZoneName };
    } catch { return null; }
  }
  const fmtClock = (m) => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
  // -> { open: true|false, soon, text } or null when hours are unknown
  function openStatus(raw, tz) {
    const week = parseHours(raw);
    if (!week || !tz) return null;
    const now = localNow(tz);
    if (!now || now.day < 0) return null;
    // Lay the week out on a timeline (yesterday through next week) so overnight hours work.
    const ivs = [];
    for (let d = -1; d < 14; d++) for (const [s, e] of week[((d % 7) + 7) % 7]) {
      const start = d * 1440 + s, end = d * 1440 + (e <= s ? 1440 + e : e);
      ivs.push([start, end]);
    }
    ivs.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const iv of ivs) { const l = merged[merged.length - 1]; if (l && iv[0] <= l[1]) l[1] = Math.max(l[1], iv[1]); else merged.push([...iv]); }
    const t = now.day * 1440 + now.min, tzTxt = now.abbr ? ` ${now.abbr}` : '';
    const cur = merged.find(([s, e]) => s <= t && t < e);
    if (cur) {
      if (cur[1] - cur[0] >= 7 * 1440) return { open: true, text: 'Open 24 hours' };
      const left = cur[1] - t;
      const when = cur[1] % 1440 === 0 && left <= 1440 ? 'midnight' : fmtClock(cur[1]) + (left > 1440 ? ` ${DAYLONG[Math.floor(cur[1] / 1440) % 7]}` : '');
      return { open: true, soon: left <= 60, text: `${left <= 60 ? 'Closes soon' : 'Open now'} · Closes ${when}${tzTxt}` };
    }
    const next = merged.find(([s]) => s > t);
    if (!next) return { open: false, text: 'Closed' };
    const nd = Math.floor(next[0] / 1440);
    const day = nd === now.day ? '' : nd === now.day + 1 ? ' tomorrow' : ` ${DAYLONG[nd % 7]}`;
    return { open: false, text: `Closed · Opens${day} ${fmtClock(next[0])}${tzTxt}` };
  }
  const prettyHours = (raw) => String(raw || '').replace(/;\s*/g, ' · ').replace(/Mo-Su 00:00-24:00|24\/7/, 'Open 24 hours');
  const tzOf = (p) => (data && data.tzs ? data.tzs[p[12]] : null);
  function hoursInner(raw, tz) {
    const st = openStatus(raw, tz);
    if (!st) return raw ? `<span class="hrs-raw">${esc(prettyHours(raw))}</span>` : '';
    return `<span class="open-st ${st.open ? (st.soon ? 'soon' : 'open') : 'closed'}"><i></i>${esc(st.text)}</span>`;
  }
  const hoursHTML = (p) => (p[9] ? `<div class="loc-hours" data-hours="${esc(p[9])}" data-tz="${esc(tzOf(p) || '')}" title="${esc(prettyHours(p[9]))}">${hoursInner(p[9], tzOf(p))}</div>` : '');
  const isOpen = (p) => { const st = openStatus(p[9], tzOf(p)); return !!(st && st.open); };

  // One result card. opts: { num, right (html for the top-right pill), directions (url), extra (html) }
  function locHTML(p, i, opts = {}) {
    const c = cls(p), slug = data.chains[p[2]];
    const policyHref = slug !== 'state-law' ? `/chains/${slug}/` : '/free-air-laws/';
    const dir = opts.directions || `https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}`;
    const go = opts.goLabel || 'Directions';
    return `<li class="loc ${c}" data-i="${i}">
      <span class="loc-avatar num">${opts.num ?? i + 1}</span>
      <div class="loc-body">
        <div class="loc-top"><span class="loc-name">${esc(p[4])}</span>${opts.right || ''}</div>
        <div class="loc-status"><a class="badge ${c}" href="${policyHref}" title="${esc(labelWhy[c])}">${label[c]}</a>${hoursHTML(p)}</div>
        ${confHTML(p)}
        <div class="loc-addr">${esc(p[5])}, ${esc(p[6])}, ${esc(p[7])} ${esc(p[8])}</div>
        ${opts.extra || ''}
        ${amenityHTML(p)}
        <div class="loc-actions">
          <a class="go-btn" href="${dir}" target="_blank" rel="nofollow noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7z" fill="currentColor"/></svg>${go}</a>
          <a class="loc-link subtle report-link" href="${reportURL(p)}">Is it working?</a>
        </div>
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
    root.querySelectorAll('.loc-hours[data-hours]').forEach((el) => { el.innerHTML = hoursInner(el.dataset.hours, el.dataset.tz); });
  }

  return {
    load, get data() { return data; }, get places() { return places; },
    esc, dist, cls, label, labelWhy, fmtDate, openStatus, isOpen, hoursHTML, hoursInner, prettyHours, confHTML, isFresh, amenities, amenityHTML, passes, filterBar, priceLine, reportURL, locHTML, geocode, fillDatalist, refreshBadges, FRESH_DAYS,
  };
})();
