// Vercel serverless function: turn a US street address (or place name) into coordinates.
// GET /api/geocode?q=1500 Market St, Philadelphia, PA
// 1. US Census Bureau geocoder (public domain, no key, exact for street addresses)
// 2. OpenStreetMap Nominatim as a fallback (landmarks, partial addresses). Their policy asks for
//    an identifying User-Agent and light use; results are cached at Vercel's edge for a day.
const UA = 'FreeAirFinder/1.0 (https://github.com/katkemner/freeairfinder)';

const titleCase = (s) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase())
  .replace(/\b(Nw|Ne|Sw|Se|Us|Pa|Ny|Nj)\b/g, (m) => m.toUpperCase())
  .replace(/, ([A-Za-z]{2}), (\d{5})$/, (_, st, zip) => `, ${st.toUpperCase()} ${zip}`);

async function census(q) {
  const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(q)}&benchmark=Public_AR_Current&format=json`;
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) return null;
  const m = (await r.json())?.result?.addressMatches?.[0];
  return m ? { lat: m.coordinates.y, lon: m.coordinates.x, label: titleCase(m.matchedAddress), source: 'census' } : null;
}

async function nominatim(q) {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=1&countrycodes=us&addressdetails=1`;
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) return null;
  const hit = (await r.json())?.[0];
  if (!hit) return null;
  const a = hit.address || {};
  const street = [a.house_number, a.road].filter(Boolean).join(' ');
  const town = a.city || a.town || a.village || a.hamlet || a.suburb || '';
  const st = (a['ISO3166-2-lvl4'] || '').replace('US-', '');
  const label = [street || hit.name, town, st].filter(Boolean).join(', ') || hit.display_name.split(',').slice(0, 3).join(',');
  return { lat: +hit.lat, lon: +hit.lon, label, source: 'osm' };
}

export default async function handler(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 200);
  res.setHeader('Content-Type', 'application/json');
  if (q.length < 3) return res.status(400).send(JSON.stringify({ error: 'Type an address, city or ZIP.' }));
  let hit = null;
  try { hit = await census(q); } catch {}
  if (!hit) { try { hit = await nominatim(q); } catch {} }
  // Cache identical searches at the edge so repeat lookups don't hit the free services.
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  if (!hit) return res.status(404).send(JSON.stringify({ error: 'not found' }));
  return res.status(200).send(JSON.stringify(hit));
}
