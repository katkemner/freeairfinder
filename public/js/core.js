// Shared browser code for the locator and the route planner:
// data loading, place search (geocoding), badges and result cards.
window.FAFCore = (function () {
  const FRESH_DAYS = 90;
  let data = null, places = null, confirmed = new Set(), mixed = new Set(), loadingPts = null, loadingPlaces = null;
  // Content hashes from the page, so the big files can be cached long-term and still update after a deploy.
  const V = (window.FAF_CONFIG && window.FAF_CONFIG.v) || {};
  const dataURL = (name) => `/data/${name}.json${V[name] ? `?v=${V[name]}` : ''}`;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Spelled-out units: "2.8 miles", "1 mile", "7 minutes", "1 hour 5 minutes".
  const num = (n) => (n < 10 ? (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '') : String(Math.round(n)));
  const miles = (n) => { const t = num(n); return `${t} ${t === '1' ? 'mile' : 'miles'}`; };
  const minutes = (n) => { const m = Math.max(1, Math.round(n)); return `${m} ${m === 1 ? 'minute' : 'minutes'}`; };
  const duration = (n) => { const h = Math.floor(n / 60), m = Math.round(n % 60); return h ? `${h} ${h === 1 ? 'hour' : 'hours'}${m ? ` ${m} ${m === 1 ? 'minute' : 'minutes'}` : ''}` : minutes(m); };
  const R = 3958.8, rad = Math.PI / 180;
  const dist = (a, b, c, d) => { const x = Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

  // Full store list (big): only fetched when someone searches.
  function loadPoints() {
    // Gas stations from OpenStreetMap (ODbL) live in their own file and are added to the list here.
    const osm = fetch(dataURL('osmgas')).then((r) => (r.ok ? r.json() : { points: [] })).catch(() => ({ points: [] }));
    return (loadingPts ??= Promise.all([fetch(dataURL('points')).then((r) => r.json()), osm])
      .then(([a, o]) => { a.points = a.points.concat(o.points || []); data = a; confirmed = new Set(a.confirmed || []); mixed = new Set(a.mixed || []); return data; }));
  }
  // City list for the search box: fetched when someone starts typing or searches.
  function loadPlaces() {
    return (loadingPlaces ??= fetch(dataURL('places')).then((r) => r.json()).then((b) => { places = b; return places; }));
  }
  function load() { return Promise.all([loadPoints(), loadPlaces()]).then(() => ({ data, places })); }
  // Public bike pumps (OpenStreetMap, ODbL; their own file): loaded only when the Bike pumps filter is turned on.
  // Each becomes a point like the others: [lat, lon, chainIdx, 0, brand, place, town, state, '', hours, key, {bk:2, gs:0}, -1, '']
  let bikePoints = [], loadingBikes = null;
  function loadBikes() {
    return (loadingBikes ??= Promise.all([loadPoints(), fetch(dataURL('bikes')).then((r) => r.json())]).then(([, b]) => {
      let idx = data.chains.indexOf('bike-pump');
      if (idx < 0) { idx = data.chains.push('bike-pump') - 1; (data.kinds ||= [])[idx] = 'bike'; }
      (data.chainGas ||= {})['bike-pump'] = 0;
      const nm = (pl, air) => (!pl ? (air ? 'Public air pump' : 'Public bike pump') : /bike|pump|air/i.test(pl) ? pl : `${pl} ${air ? 'air pump' : 'bike pump'}`);
      bikePoints = b.pumps.map((q) => [q[0], q[1], idx, 0, nm(q[2], q[6]), q[6] ? 'Public air pump' : 'Public bike repair stand', q[3], q[4], '', q[5], `bike-${q[7]}`, q[8] ? { bk: 2, gs: 0, ck: q[8] } : { bk: 2, gs: 0 }, -1, '']);
      return bikePoints;
    }));
  }
  const isBikePump = (p) => data && data.chains[p[2]] === 'bike-pump';
  // "123 Main St, Fresno, CA 93701"; some mapped gas stations have no street address, so skip empty parts.
  const fullAddr = (p) => [p[5], p[6], `${p[7]}${p[8] ? ' ' + p[8] : ''}`].filter(Boolean).join(', ');
  // Small file for the country-wide dots: [classes, flat [lat*100, lon*100, classIndex, ...]]
  const loadOverview = () => Promise.all([
    fetch(dataURL('overview')).then((r) => r.json()),
    fetch(dataURL('osmgas')).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
  ]).then(([[CLS, flat], o]) => [CLS, o.dots ? flat.concat(o.dots) : flat]);

  // Point fields: [lat, lon, chainIdx, law, brand, addr, city, state, zip, hours, key, conf]
  const cls = (p) => (p[3] === 1 ? 'law' : confirmed.has(data.chains[p[2]]) ? 'confirmed' : mixed.has(data.chains[p[2]]) ? 'mixed' : 'reported');
  // 'Sometimes free' places sort behind sure options that are about as close.
  const sortPenalty = (p) => (cls(p) === 'mixed' ? 1 : 0);
  // Plain-language status labels (mirrored in src/lib/data.ts).
  const label = { confirmed: 'Free here', reported: 'Usually free · ask', mixed: 'Sometimes free · ask', law: 'Free by state law' };
  const labelWhy = {
    confirmed: 'This chain offers free air at all or most stores, according to several sources',
    reported: 'Listed as free on free-air lists, but not confirmed. Ask inside if the machine charges',
    mixed: 'Air is set store by store: many have a free machine, some charge. Ask inside or check the machine',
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
  const month = (ym) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const ICONS = {
    hwy: '<path d="M5 3h14l-1.5 9.5L12 21l-5.5-8.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 7v3m0 3v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    ev: '<path d="M13 2 5 13h6l-1 9 8-11h-6z" fill="currentColor"/>',
    restroom: '<path d="M12 3v18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="6.5" cy="5" r="2" fill="currentColor"/><circle cx="17.5" cy="5" r="2" fill="currentColor"/><path d="M4.5 9h4l1 6H8v6H5v-6H3.5zM15.5 9h4v6h-1v6h-2v-6h-1z" fill="currentColor"/>',
    get wc() { return this.restroom; },
    get rr() { return this.restroom; },
    bike: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h6l2 7M10 9 8.5 6H7M12 16l4-7M14 6h2.5"/></g>',
    autopsi: '<path d="M4 16a8 8 0 1 1 16 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="m12 16 4-5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16" r="1.6" fill="currentColor"/>',
    price: '<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M4 21h12M8 8h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M15 10h1.5a1.5 1.5 0 0 1 1.5 1.5V17a1.5 1.5 0 0 0 3 0V8l-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  function amenities(p) {
    const x = info(p), out = [];
    if (x.hw) out.push({ id: 'hwy', text: `Easy highway access · ${x.hw[0]}`, title: `About ${miles(+x.hw[1])} of driving to or from ${x.hw[0]}` });
    if (x.ev) out.push({ id: 'ev', text: x.ev[0] ? 'EV fast charging' : 'EV charging', title: `On site: ${x.ev.slice(1).join(', ')}` });
    const rc = x.rc && ageDays(x.rc[1]) <= DAYS.restroom ? x.rc : null;
    if (rc && rc[0] === 1) out.push({ id: 'restroom', text: 'Clean restrooms', title: `Reported clean by a driver on ${fmtDate(rc[1])}` });
    else if (!rc && x.gr && x.gr[0] === 2) out.push({ id: 'restroom', text: 'Clean restrooms (reviews)', title: `Google reviewers often mention clean restrooms here (checked ${month(x.gr[1])})` });
    else if (!rc && (data.restroomChains || []).includes(data.chains[p[2]])) out.push({ id: 'restroom', text: 'Top-rated restrooms', title: 'Chain rated among the best for restrooms in GasBuddy reports' });
    else if (x.gr && x.gr[0] === 1) out.push({ id: 'wc', text: 'Restroom on site', title: `From the Google Maps listing (checked ${month(x.gr[1])})` });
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
  // The simple set used on the homepage and the city/state/chain lists.
  const SIMPLE_FILTERS = [
    { id: 'open', label: 'Open now' },
    { id: 'h24', label: '24 hours' },
    { id: 'rr', label: 'Restroom' },
    { id: 'pc', label: 'Pressure check' },
    { id: 'bike', label: 'Bike pumps' },
  ];
  // Free tire pressure check by staff, from the chain's own site (points.json pressureCheck).
  const PC_TEXT = { free: 'Free pressure check', ask: 'Potential pressure check', members: 'Potential pressure check' };
  const pcText = (p) => { const t = data && data.pressureCheck && data.pressureCheck[data.chains[p[2]]]; return t ? PC_TEXT[t] : ''; };
  const is24 = (raw) => /24\/7|Mo-Su 00:00-24:00/.test(raw || '');
  const passes = (p, active) => [...active].every((id) => (id === 'fresh' ? isFresh(p) : id === 'open' ? isOpen(p) : id === 'h24' ? is24(p[9]) : id === 'rr' ? hasRestroom(p) : id === 'pc' ? !!pcText(p) : id === 'bike' ? (info(p).bk || 0) >= 1 : has(p, id)));
  function filterBar(el, onChange, list = FILTERS) {
    const active = new Set();
    el.innerHTML = list.map((f) => `<button type="button" class="fchip" data-f="${f.id}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true">${f.id === 'open' ? '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' : ICONS[f.id] || '<path d="M3.5 12.5 9 18 20.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'}</svg>${f.label}<span class="fcount"></span></button>`).join('');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('.fchip'); if (!b) return;
      const on = !active.has(b.dataset.f);
      on ? active.add(b.dataset.f) : active.delete(b.dataset.f);
      b.setAttribute('aria-pressed', on);
      onChange(active);
    });
    // Show how many of the current candidates have each amenity.
    const counts = (list) => el.querySelectorAll('.fchip').forEach((b) => {
      if (b.dataset.f === 'bike') return; // bike pumps live in their own file, so this list can't count them
      const n = list.filter((p) => passes(p, new Set([b.dataset.f]))).length;
      b.querySelector('.fcount').textContent = n ? n : '';
      b.classList.toggle('none', !n && !active.has(b.dataset.f));
    });
    const set = (ids) => {
      active.clear(); ids.forEach((id) => list.some((f) => f.id === id) && active.add(id));
      el.querySelectorAll('.fchip').forEach((b) => b.setAttribute('aria-pressed', active.has(b.dataset.f)));
    };
    return { active, counts, set };
  }

  // Weekly regional regular gas price (EIA) for a state.
  function priceLine(st) {
    const pr = data.prices; const s = pr && pr.byState[st];
    if (!s) return '';
    const ch = Math.abs(s.change) < 0.005 ? 'no change' : `${s.change < 0 ? '▼' : '▲'} ${Math.round(Math.abs(s.change) * 100)}¢ this week`;
    return `<div class="price-line" title="${esc(pr.source)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.price}</svg><div><div class="pl-main">Regular gas <strong>$${s.price.toFixed(2)}</strong> <span class="${s.change < 0 ? 'down' : 'up'}">${ch}</span></div><div class="pl-sub">${esc(s.area)} · week of ${fmtDate(pr.week, false)} · EIA</div></div></div>`;
  }
  // "Oct 2026" from "2026-10"
  const monthLabel = (ym) => (ym ? new Date(`${ym.slice(0, 7)}-15T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
  function freshHTML(p) {
    const sn = info(p).sn, ym = (data.checked || {})[data.chains[p[2]]];
    const when = sn ? `Drivers report free air · used ${monthLabel(sn)} · ` : ym ? `Free air checked ${monthLabel(ym)} · ` : '';
    return `<span class="loc-fresh">${when}<a href="${reportURL(p)}" rel="nofollow">Report a problem</a></span>`;
  }
  const reportURL = (p) => `/report/?key=${encodeURIComponent(p[10])}&place=${encodeURIComponent([p[4], p[5], p[6], p[7]].filter(Boolean).join(', '))}`;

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

  // ── Confidence meter: how sure we are the air is free, in tires (5 = certain) ──
  // Same rules as meter() in src/lib/data.ts.
  const TIRES = '<svg class="tire" viewBox="0 0 24 24"><circle class="t" cx="12" cy="12" r="11.5"/><circle class="tr" cx="12" cy="12" r="9.7" fill="none" stroke-width="1.3" stroke-dasharray="1.7 1.5"/><circle class="r" cx="12" cy="12" r="6.6"/><circle class="h" cx="12" cy="12" r="4.4"/></svg>'.repeat(5);
  const LAW_NOTE = { CA: 'Free with a fuel purchase · CA law', CT: 'Free while open · CT law' };
  function meter(p) {
    const c = cls(p), slug = data.chains[p[2]], x = info(p);
    const recent = x.c && ageDays(x.c[0]) <= FRESH_DAYS ? x.c : null;
    if (recent && recent[1] !== 'working') return { level: 1, text: 'May not be free right now' };
    if (c === 'law') return { level: 5, text: LAW_NOTE[p[7]] || 'Free by state law' };
    const wash = (data.withWash || []).includes(slug);
    if (wash && c === 'confirmed') return { level: 5, text: 'Free with any car wash' };
    if (wash) return { level: 4, text: 'Free with a car wash · ask' };
    if (c === 'confirmed' || (recent && recent[1] === 'working')) return { level: 5, text: 'Free air' };
    const paid = (data.paidNotes || {})[slug];
    if (c === 'mixed') return { level: 2, text: `Sometimes free · ${paid || 'otherwise about $1.50–$2.50'}` };
    return { level: 4, text: `Usually free · ${paid || 'ask first'}` };
  }
  function meterHTML(p, href) {
    const m = meter(p), c = cls(p);
    return `<a class="meter m${m.level} ${c}" href="${href}" title="${esc(labelWhy[c])}" aria-label="Free air confidence: ${m.level} of 5 tires. ${esc(m.text)}"><span class="tires" aria-hidden="true">${TIRES}</span><span class="meter-text">${esc(m.text)}</span></a>`;
  }

  // Point field 13: store phone as 10 digits ('' if unknown).
  const fmtPhone = (d) => (d && d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : '');
  const callHTML = (p) => (p[13] ? `<a class="call-btn" href="tel:+1${p[13]}" aria-label="Call ${esc(p[4])} at ${fmtPhone(p[13])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/></svg><span class="call-word">Call</span><span class="call-num">${fmtPhone(p[13])}</span></a>` : '');

  // One result card. opts: { num, right (html for the top-right pill), directions (url), extra (html) }
  function locHTML(p, i, opts = {}) {
    const c = cls(p), slug = data.chains[p[2]];
    const policyHref = slug === 'state-law' ? '/free-air-laws/' : slug === 'community' ? '/about/#community' : `/chains/${slug}/`;
    const dir = opts.directions || `https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}`;
    const go = opts.goLabel || 'Directions';
    return `<li class="loc ${c}" data-i="${i}">
      <span class="loc-avatar num">${opts.num ?? i + 1}</span>
      <div class="loc-body">
        <div class="loc-top"><span class="loc-name">${esc(p[4])}</span>${opts.right || ''}</div>
        <div class="loc-status">${meterHTML(p, policyHref)}${hoursHTML(p)}</div>
        ${confHTML(p)}
        <div class="loc-addr">${esc(fullAddr(p))}</div>
        ${opts.extra || ''}
        ${amenityHTML(p)}
        <div class="loc-actions">
          <a class="go-btn" href="${dir}" target="_blank" rel="nofollow noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7z" fill="currentColor"/></svg>${go}</a>
          ${callHTML(p)}
          ${freshHTML(p)}
        </div>
      </div></li>`;
  }

  const CFG = window.FAF_CONFIG || {};

  // ── Driving times (OSRM table) from one point to many ─────────
  // Returns [{ min, mi }] in the same order as pts, or null if the router isn't reachable.
  // Privacy: the visitor's own position is rounded to 3 decimals (about 100 m) before it leaves the browser.
  async function driveTimes(from, pts) {
    if (!CFG.routerUrl || !pts.length) return null;
    const coords = [`${from.lon.toFixed(3)},${from.lat.toFixed(3)}`, ...pts.map((p) => `${(+p[1]).toFixed(5)},${(+p[0]).toFixed(5)}`)].join(';');
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(`${CFG.routerUrl.replace(/\/$/, '')}/table/v1/driving/${coords}?sources=0&annotations=duration,distance`, { signal: ctl.signal });
      clearTimeout(t);
      const j = await r.json();
      if (j.code !== 'Ok') return null;
      return pts.map((_, i) => { const sec = j.durations[0][i + 1], m = j.distances[0][i + 1]; return sec == null ? null : { min: Math.max(1, Math.round(sec / 60)), mi: m / 1609.34 }; });
    } catch { return null; }
  }

  // ── Search dropdown (replaces the browser's datalist) ─────────
  async function suggest(raw) {
    const q = String(raw || '').trim().toLowerCase();
    if (q.length < 2 || !places) return [];
    if (/^\d{3,5}$/.test(q)) {
      const shard = (await getJSON(`/data/zips/${q.slice(0, 3)}.json`)) || {};
      return Object.entries(shard).filter(([z]) => z.startsWith(q)).slice(0, 7).map(([z, v]) => ({ value: z, label: z, sub: v[2] }));
    }
    const [cityPart, stPart = ''] = q.split(',').map((x) => x.trim());
    if (!cityPart) return [];
    const stOk = (label) => !stPart || label.toLowerCase().endsWith(', ' + stPart.slice(0, 2));
    const out = places.filter((p) => p[0] === 'c' && p[1].toLowerCase().startsWith(cityPart) && stOk(p[1]))
      .sort((a, b) => b[4] - a[4]).slice(0, 7)
      .map((p) => ({ value: p[1], label: p[1], sub: `${p[4]} free air spot${p[4] === 1 ? '' : 's'}`, hot: true }));
    if (out.length < 7) {
      const letter = /[a-z]/.test(cityPart[0]) ? cityPart[0] : '_';
      const towns = (await getJSON(`/data/towns/${letter}.json`)) || [];
      const seen = new Set(out.map((o) => o.value.toLowerCase()));
      for (const t of towns) {
        if (out.length >= 7) break;
        const l = t[0].toLowerCase();
        if (l.startsWith(cityPart) && stOk(t[0]) && !seen.has(l)) { out.push({ value: t[0], label: t[0], sub: 'Town' }); seen.add(l); }
      }
    }
    return out;
  }
  function autocomplete(input, onPick) {
    const host = input.parentElement;
    host.classList.add('ac-host');
    const box = document.createElement('ul');
    box.className = 'ac'; box.setAttribute('role', 'listbox'); box.id = `${input.id}-ac`; box.hidden = true;
    host.appendChild(box);
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', box.id); input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('list');
    input.addEventListener('focus', () => { loadPlaces(); }, { once: true });
    let items = [], active = -1, seq = 0, timer = null;
    const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
    const paint = () => {
      box.innerHTML = items.map((it, i) => `<li role="option" id="${box.id}-${i}" class="${i === active ? 'on' : ''}" data-i="${i}"><span class="ac-label">${esc(it.label)}</span><span class="ac-sub ${it.hot ? 'hot' : ''}">${esc(it.sub)}</span></li>`).join('');
      box.hidden = !items.length; input.setAttribute('aria-expanded', String(!!items.length));
      if (active >= 0) input.setAttribute('aria-activedescendant', `${box.id}-${active}`); else input.removeAttribute('aria-activedescendant');
    };
    const pick = (it) => { input.value = it.value; close(); onPick && onPick(it.value); };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => { const my = ++seq; await loadPlaces(); const r = await suggest(input.value); if (my !== seq) return; items = r; active = -1; paint(); }, 90);
    });
    input.addEventListener('keydown', (e) => {
      if (box.hidden || !items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % items.length; paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + items.length) % items.length; paint(); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
      else if (e.key === 'Escape') close();
    });
    box.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(items[+li.dataset.i]); } });
    input.addEventListener('blur', () => setTimeout(close, 120));
    return { close };
  }

  // ── Filters on static city / state pages ──────────────────────
  // Cards carry data-amen / data-fresh; open status comes from the hours element.
  function staticFilters(bar, root) {
    const cards = [...root.querySelectorAll('li.r2')];
    const groups = [...root.querySelectorAll('[data-group]')];
    const has = (li, id) => {
      if (id === 'open') { const h = li.querySelector('.r2-hrs'); const st = h && openStatus(h.dataset.hours, h.dataset.tz); return !!(st && st.open); }
      return (li.dataset.f || '').split(' ').includes(id);
    };
    const active = new Set();
    bar.innerHTML = SIMPLE_FILTERS.map((f) => `<button type="button" class="fchip" data-f="${f.id}" aria-pressed="false">${f.label}<span class="fcount"></span></button>`).join('');
    const empty = document.createElement('p'); empty.className = 'muted filter-empty'; empty.hidden = true;
    empty.textContent = 'No locations here match those filters. Try turning one off.';
    bar.after(empty);
    const apply = () => {
      let shown = 0;
      cards.forEach((li) => { const ok = [...active].every((id) => has(li, id)); li.hidden = !ok; if (ok) shown++; });
      empty.hidden = shown > 0;
      groups.forEach((g) => { g.hidden = !!active.size && !g.querySelector('li.r2:not([hidden])'); });
      bar.querySelectorAll('.fchip').forEach((b) => {
        const n = cards.filter((li) => has(li, b.dataset.f)).length;
        b.querySelector('.fcount').textContent = n || '';
        b.classList.toggle('none', !n && !active.has(b.dataset.f));
      });
    };
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('.fchip'); if (!b) return;
      const on = !active.has(b.dataset.f); on ? active.add(b.dataset.f) : active.delete(b.dataset.f);
      b.setAttribute('aria-pressed', on); apply();
    });
    apply();
    setInterval(apply, 60000);
  }

  // Turn "City, ST", "City" or a ZIP into a point. Needs load() first.
  const cache = {};
  const getJSON = (u) => (cache[u] ??= fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  // Street addresses and landmarks go to /api/geocode (US Census geocoder, OpenStreetMap fallback).
  const looksLikeAddress = (q) => /^\s*\d+[a-z]?\s+[a-z0-9]/i.test(q) || /\b(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|way|ct|court|hwy|highway|pkwy|parkway|pl|place|ter|terrace|cir|circle|pike|tpke)\b\.?/i.test(q);
  async function addressLookup(raw) {
    try {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(raw)}`);
      if (!r.ok) return null;
      const j = await r.json();
      return j && typeof j.lat === 'number' ? { lat: j.lat, lon: j.lon, label: j.label, exact: true } : null;
    } catch { return null; }
  }
  async function geocode(raw) {
    await load();
    const q = String(raw || '').trim().toLowerCase();
    if (!q) return null;
    if (looksLikeAddress(raw)) {
      const hit = await addressLookup(String(raw).trim());
      if (hit) return hit;
    }
    const local = await geocodeLocal(q);
    // Nothing matched a city or ZIP: try it as a place name (e.g. "Lincoln Financial Field").
    return local || (q.length >= 4 ? addressLookup(String(raw).trim()) : null);
  }
  async function geocodeLocal(q) {
    const zip = q.match(/\b(\d{5})\b/);
    if (zip) {
      const shard = await getJSON(`/data/zips/${zip[1].slice(0, 3)}.json`);
      const z = shard && shard[zip[1]];
      if (z) return { lat: z[0], lon: z[1], label: `${zip[1]} (${z[2]})`, zipCenter: zip[1] };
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


  // ── Simple rows + details sheet. Mirrors placeType/freeShort/sheetData in src/lib/data.ts. ──
  const KIND_LABEL = { gas: 'Gas station', tire: 'Tire shop', store: 'Store', bike: 'Bike repair stand', air: 'Air machine', wash: 'Car wash' };
  const slugOf = (p) => data.chains[p[2]];
  const placeType = (p) => { const sl = slugOf(p); if (info(p).kd) return KIND_LABEL[info(p).kd]; return (data.typeLabels || {})[sl] || KIND_LABEL[(data.kinds || [])[p[2]]] || 'Gas station'; };
  function cleanRestroom(p) {
    const x = info(p), rc = x.rc && ageDays(x.rc[1]) <= DAYS.restroom ? x.rc : null;
    if (rc) return rc[0] === 1 ? 'driver' : '';
    return x.gr && x.gr[0] === 2 ? 'reviews' : '';
  }
  const hasRestroom = (p) => !!cleanRestroom(p) || ((info(p).gr || [0])[0] >= 1) || (data.restroomChains || []).includes(slugOf(p));
  const LAW_SHORT = { CA: 'Free with fuel', CT: 'Free air' };
  function freeShort(p) {
    if (isBikePump(p)) return { text: 'Mapped pump', tone: 'mapped' };
    const c = cls(p), x = info(p), recent = x.c && ageDays(x.c[0]) <= FRESH_DAYS ? x.c : null;
    if (recent && recent[1] !== 'working') return { text: 'May not be free', tone: 'bad' };
    if (c === 'law') return { text: LAW_SHORT[p[7]] || 'Free by law', tone: 'free' };
    if ((data.withWash || []).includes(slugOf(p))) return { text: 'Free with a wash', tone: 'free' };
    const members = /member/i.test((data.paidNotes || {})[slugOf(p)] || '');
    if (c === 'confirmed' || recent) return { text: members ? 'Free for members' : 'Free air', tone: 'free' };
    if (c === 'mixed') return { text: 'Sometimes free', tone: 'maybe' };
    return { text: members ? 'Free for members' : 'Usually free', tone: 'free' };
  }
  // "Open 24h" / "Open til 7 PM" / "Closes soon" / "Closed · opens 6 AM" / "Closed"
  function shortOpen(raw, tz) {
    const st = openStatus(raw, tz);
    if (!st) return is24(raw) ? { text: 'Open 24h', open: true } : null;
    if (st.text === 'Open 24 hours') return { text: 'Open 24h', open: true };
    const tzRe = / [A-Z]{2,5}$/;
    if (st.open) { const m = st.text.match(/Closes (.+)$/); return { text: st.soon ? 'Closes soon' : `Open til ${m ? m[1].replace(tzRe, '') : ''}`.trim(), open: true }; }
    const m = st.text.match(/Opens (\d.*)$/);
    return { text: m ? `Closed · opens ${m[1].replace(tzRe, '')}` : 'Closed', open: false };
  }
  // Fill in the open/closed text on rows rendered at build time (and keep it current).
  function hydrateRows(root = document) {
    root.querySelectorAll('.r2-hrs[data-hours]').forEach((el) => {
      const o = shortOpen(el.dataset.hours, el.dataset.tz);
      el.textContent = o ? o.text : '';
      el.classList.toggle('open', !!(o && o.open)); el.classList.toggle('closed', !!(o && !o.open));
      const line = el.closest('.r2-when'); if (line) line.hidden = !o;
    });
  }
  // Line icons; mirrors src/lib/icons.ts.
  const LINE = {
  gauge: '<svg viewBox="0 0 24 24"><path d="M4 16a8 8 0 1 1 16 0"/><path d="m12 16 4-5"/><circle cx="12" cy="16" r="1.3"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  wc: '<svg viewBox="0 0 24 24"><circle cx="7" cy="4.5" r="1.8"/><circle cx="17" cy="4.5" r="1.8"/><path d="M7 8v13M4.5 9h5v6h-5zM17 8l-3 8h6l-3-8M15.5 16v5M18.5 16v5"/></svg>',
  road: '<svg viewBox="0 0 24 24"><path d="M4 20 8 4M20 20 16 4M12 5v2M12 11v2M12 17v2"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M5 16h14M5 16v2.5M19 16v2.5M3.5 12.5 6 7h12l2.5 5.5V16h-17z"/><circle cx="7.5" cy="13" r=".9"/><circle cx="16.5" cy="13" r=".9"/></svg>',
  bike: '<svg viewBox="0 0 24 24"><circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h6l2 7M10 9 8.5 6H7M12 16l4-7M14 6h2.5"/></svg>',
  yes: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" stroke-width="2.6"/></svg>',
  no: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke-width="2.6"/></svg>',
  maybe: '<svg viewBox="0 0 24 24"><path d="M9.2 9a2.9 2.9 0 1 1 4.2 2.6c-.9.5-1.4 1.2-1.4 2.2M12 17.5v.01" stroke-width="2.4"/></svg>',
  air: '<svg viewBox="0 0 24 24"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7"/></svg>',
  };
  const ICON = (k) => `<span class="r2-ic" aria-hidden="true">${LINE[k] || esc(k)}</span>`;
  const GO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7z" fill="currentColor"/></svg>';
  // What the air is for (mirrors pumpFor in src/lib/data.ts). info.bk: 1 = bike pump too, 2 = bike pump only.
  const pumpFor = (p) => { const b = info(p).bk; return b === 2 ? ['bike', 'Bike pump'] : b === 1 ? ['bike', 'Car + bike pump'] : ['car', 'Car tires']; };
  // Gas line (mirrors gasLine in src/lib/data.ts). info.gs overrides the chain's usual value (1 yes, 0 no, -1 not sure).
  const gasFor = (p) => { const x = info(p), sl = slugOf(p); const g = x.gs !== undefined ? x.gs : (data.chainGas || {})[sl];
    return g === 1 ? ['yes', 'Sells gas'] : g === 0 ? ['no', 'No gas'] : sl === 'costco' ? ['maybe', 'Gas at most Costcos (members)'] : ['maybe', 'Gas not confirmed']; };
  const BIKE_TIP = ['bike', 'Bike tires?', 'the air hose fits car-style (Schrader) valves; thin road-bike (Presta) valves need a $2 adapter'];
  function sheetData(p, dist) {
    const x = info(p), sl = slugOf(p), f = freeShort(p), clean = cleanRestroom(p), facts = [];
    const chainName = (data.chainNames || {})[sl] || p[4];
    if (clean) facts.push(['wc', 'Clean restrooms', clean === 'driver' ? 'reported by a driver' : 'from Google reviews']);
    else if (x.gr && x.gr[0] >= 1) facts.push(['wc', 'Restroom on site', 'from the Google listing']);
    else if ((data.restroomChains || []).includes(sl)) facts.push(['wc', 'Chain known for good restrooms', 'GasBuddy ratings']);
    if (x.hw) facts.push(['road', `Near ${x.hw[0]}`, `${num(+x.hw[1])} mi of driving off the exit`]);
    if (x.ev) facts.push(['bolt', x.ev[0] ? 'EV fast charging' : 'EV charging', x.ev.slice(1).join(', ')]);
    const c = cls(p), ym = (data.checked || {})[sl];
    const why = p[3] === 1 ? (p[7] === 'CA' ? 'California law: free air for fuel customers' : 'Connecticut law: free air while open')
      : x.om ? 'Mapped as free by OpenStreetMap volunteers'
      : x.sn ? `Drivers report free air · used ${monthLabel(x.sn)}`
      : c === 'confirmed' ? `Free air is ${chainName} policy` : c === 'mixed' ? `Free at some ${chainName} stores; ask inside` : `Listed as free at ${chainName}; ask inside if it charges`;
    if (isBikePump(p)) facts.push(['bike', 'Mapped by OpenStreetMap volunteers', x.ck ? `last checked ${monthLabel(x.ck)}` : '']);
    else facts.push(['air', why, x.om ? `map updated ${monthLabel(x.om)}` : p[3] === 1 || x.sn ? '' : ym ? `checked ${monthLabel(ym)}` : '']);
    if (x.bk === 1) facts.push(['bike', 'Public bike pump next door', 'mapped by OpenStreetMap volunteers']);
    if (!x.bk) facts.push(BIKE_TIP);
    return {
      name: p[4], addr: isBikePump(p) ? p[5] : fullAddr(p), lat: p[0], lon: p[1], dist,
      note: isBikePump(p) ? 'Public pumps sometimes break or go missing. Check before you rely on it, and tell us if this one doesn\u2019t work.' : '',
      type: placeType(p), pump: pumpFor(p), gas: gasFor(p), free: f.text, tone: f.tone, hours: p[9] || '', tz: tzOf(p) || '', phone: p[13] || '',
      clean: !!clean, facts, why: sl === 'state-law' ? '/free-air-laws/' : sl === 'community' ? '/about/#community' : sl === 'bike-pump' ? '/about/#bike-pumps' : `/chains/${sl}/`,
      report: reportURL(p), go: `https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}`,
    };
  }
  // One result row for the homepage. dist = straight-line or driving miles.
  // opts (route planner): lead = text in place of the distance, extra = [icon, text] line, go = directions URL.
  function rowHTML(p, i, dist, opts = {}) {
    const f = freeShort(p), o = shortOpen(p[9], tzOf(p)), clean = cleanRestroom(p);
    const d = sheetData(p, dist);
    if (opts.go) d.go = opts.go;
    if (opts.extra) d.extra = opts.extra;
    return `<li class="r2" data-i="${i}" data-key="${esc(p[10])}" data-d="${esc(JSON.stringify(d))}">
      <button type="button" class="r2-open" aria-label="Details for ${esc(p[4])}, ${esc(p[5])}">
        <span class="r2-name">${esc(p[4])}</span>
        <span class="r2-line">${opts.lead ? `<b class="r2-mi">${esc(opts.lead)}</b><span class="dotsep"> · </span>` : dist != null ? `<b class="r2-mi">${miles(dist).replace(' miles', ' mi').replace(' mile', ' mi')}</b><span class="dotsep"> · </span>` : ''}<span class="r2-free ${f.tone}">${f.text}</span></span>
        ${o ? `<span class="r2-meta r2-when">${ICON('clock')}<span class="r2-hrs ${o.open ? 'open' : 'closed'}">${esc(o.text)}</span></span>` : ''}
        ${opts.extra ? `<span class="r2-meta">${ICON(opts.extra[0])}${esc(opts.extra[1])}</span>` : ''}
        <span class="r2-meta">${ICON('pin')}${esc(placeType(p))}</span>
        <span class="r2-meta">${ICON(pumpFor(p)[0])}${pumpFor(p)[1]}</span>
        <span class="r2-meta gas-${gasFor(p)[0]}">${ICON(gasFor(p)[0])}${gasFor(p)[1]}</span>
        ${pcText(p) ? `<span class="r2-meta">${ICON('gauge')}${pcText(p)}</span>` : ''}
        ${clean ? `<span class="r2-meta">${ICON('wc')}Clean restrooms</span>` : ''}
      </button>
      <a class="r2-go" href="${d.go}" target="_blank" rel="nofollow noopener" aria-label="Directions to ${esc(p[4])}">${GO_SVG}</a>
    </li>`;
  }
  // Details sheet (a native <dialog>: Esc and the back gesture close it, focus stays inside).
  let sheetEl = null, sheetMap = null;
  function openSheet(d) {
    if (!sheetEl) {
      sheetEl = document.createElement('dialog');
      sheetEl.className = 'sheet';
      sheetEl.setAttribute('aria-labelledby', 'sheet-name');
      document.body.appendChild(sheetEl);
      sheetEl.addEventListener('click', (e) => { if (e.target === sheetEl || e.target.closest('.sh-x')) sheetEl.close(); });
      sheetEl.addEventListener('close', () => { if (sheetMap) { sheetMap.remove(); sheetMap = null; } });
    }
    const o = d.hours ? openStatus(d.hours, d.tz) : null;
    const hrs = o ? o.text : is24(d.hours) ? 'Open 24 hours' : '';
    const fmtP = (n) => (n && n.length === 10 ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : '');
    sheetEl.innerHTML = `<div class="sh-in">
      <div class="sh-map" aria-hidden="true"></div>
      <div class="sh-body">
        <button type="button" class="sh-x" aria-label="Close">✕</button>
        <h2 id="sheet-name" class="sh-name">${esc(d.name)}</h2>
        <p class="sh-addr">${esc(d.addr)}${d.dist != null ? ` · <b>${miles(d.dist)}</b>` : ''}</p>
        <p class="sh-line"><span class="r2-free ${d.tone}">${esc(d.free)}</span></p>
        ${hrs ? `<span class="r2-meta r2-when">${ICON('clock')}<span class="r2-hrs ${o && !o.open ? 'closed' : 'open'}">${esc(hrs)}</span></span>` : ''}
        ${d.extra ? `<span class="r2-meta">${ICON(d.extra[0])}${esc(d.extra[1])}</span>` : ''}
        <span class="r2-meta">${ICON('pin')}${esc(d.type)}</span>
        ${d.pump ? `<span class="r2-meta">${ICON(d.pump[0])}${esc(d.pump[1])}</span>` : ''}
        ${d.gas ? `<span class="r2-meta gas-${d.gas[0]}">${ICON(d.gas[0])}${esc(d.gas[1])}</span>` : ''}
        ${d.clean ? `<span class="r2-meta">${ICON('wc')}Clean restrooms</span>` : ''}
        <a class="sh-go" href="${d.go}" target="_blank" rel="nofollow noopener">${GO_SVG}Directions</a>
        ${d.phone ? `<a class="sh-call" href="tel:+1${d.phone}">Call ${fmtP(d.phone)}</a>` : ''}
        <ul class="sh-facts">${d.facts.map(([ic, t, sub]) => `<li>${ICON(ic)}<span><b>${esc(t)}</b>${sub ? ` <span class="muted">· ${esc(sub)}</span>` : ''}</span></li>`).join('')}</ul>
        ${d.note ? `<p class="bk-note">${esc(d.note).replace('tell us', `<a href="${d.report}" rel="nofollow">tell us</a>`)}</p>` : ''}
        <p class="sh-links"><a href="${d.why}">Why we list it as free</a> · <a href="${d.report}" rel="nofollow">Report a problem</a></p>
      </div></div>`;
    sheetEl.showModal();
    sheetEl.querySelector('.sh-x').focus();
    if (window.L) {
      const el = sheetEl.querySelector('.sh-map');
      sheetMap = L.map(el, { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, keyboard: false }).setView([d.lat, d.lon], 15);
      FAF.tiles(sheetMap);
      L.marker([d.lat, d.lon], { icon: FAF.tag(d.tone === 'free' ? 'free' : 'ask', d.tone === 'mapped' ? 'BIKE' : d.tone === 'maybe' ? 'ASK' : 'FREE', true) }).addTo(sheetMap);
    }
  }
  // Any simple row on any page: tap the row (not the Go button) to open the sheet.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.r2-open'); if (!b) return;
    const li = b.closest('li.r2'); if (!li || !li.dataset.d) return;
    try { openSheet(JSON.parse(li.dataset.d)); } catch {}
  });
  document.addEventListener('DOMContentLoaded', () => { hydrateRows(); setInterval(() => hydrateRows(), 60000); });

  return {
    loadBikes, isBikePump, get bikePoints() { return bikePoints; },
    rowHTML, openSheet, hydrateRows, shortOpen, freeShort, placeType, hasRestroom, cleanRestroom, SIMPLE_FILTERS,
    load, loadPoints, loadPlaces, loadOverview, get data() { return data; }, get places() { return places; },
    esc, dist, miles, minutes, duration, cls, sortPenalty, label, meter, meterHTML, driveTimes, suggest, autocomplete, staticFilters, labelWhy, fmtDate, openStatus, isOpen, hoursHTML, hoursInner, prettyHours, confHTML, isFresh, amenities, amenityHTML, passes, filterBar, priceLine, reportURL, locHTML, geocode, fillDatalist, refreshBadges, FRESH_DAYS,
  };
})();
