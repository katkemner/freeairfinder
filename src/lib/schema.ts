// schema.org structured data (JSON-LD) for search engines and AI answer engines.
import { SITE } from '../config';
import { type Loc, chainBySlug, meter, dataDate, prettyHours } from './data';

export const ORG_ID = `${SITE.url}/#organization`;
export const SITE_ID = `${SITE.url}/#website`;

export const organization = {
  '@context': 'https://schema.org', '@type': 'Organization', '@id': ORG_ID,
  name: SITE.name, url: `${SITE.url}/`, logo: `${SITE.url}/icon-512.png`,
  description: SITE.about,
  email: SITE.contactEmail,
  sameAs: SITE.socials.map((s) => s.url),
  founder: { '@type': 'Person', name: 'Kat', url: `${SITE.url}/about/#who`, image: `${SITE.url}/img/photos/kat-free-air-for-tires-founder-480.jpg` },
};

export const website = {
  '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE_ID,
  name: SITE.name, url: `${SITE.url}/`, publisher: { '@id': ORG_ID }, inLanguage: 'en-US',
  potentialAction: { '@type': 'SearchAction', target: `${SITE.url}/?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
};

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${SITE.url}${it.path}` })),
  };
}

// "Mo-Fr 08:00-18:00; Sa 08:00-17:00" -> schema.org openingHours strings
const hoursList = (h: string) => (h === '24/7' ? ['Mo-Su 00:00-24:00'] : h.split(';').map((x) => x.trim()).filter((x) => /^[A-Z][a-z]/.test(x) && !/closed/i.test(x)));

export function place(l: Loc) {
  const chain = chainBySlug[l.chain];
  const m = meter(l);
  const type = l.kind === 'tire' ? 'TireShop' : l.kind === 'store' ? 'HardwareStore' : l.kind === 'air' ? 'Place' : l.kind === 'wash' ? 'AutoWash' : 'GasStation';
  return {
    '@type': type,
    name: l.status === 'law' ? l.brand : `${l.brand}${l.city ? ` ${l.city}` : ''}`,
    ...(chain ? { brand: { '@type': 'Brand', name: chain.name } } : {}),
    address: { '@type': 'PostalAddress', streetAddress: l.addr || undefined, addressLocality: l.city, addressRegion: l.state, postalCode: l.zip || undefined, addressCountry: 'US' },
    geo: { '@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lon },
    ...(l.hours ? { openingHours: hoursList(l.hours) } : {}),
    amenityFeature: [{ '@type': 'LocationFeatureSpecification', name: 'Free air for tires', value: m.level >= 4 }],
    description: `${m.text}. ${prettyHours(l.hours || '') || ''}`.trim(),
    ...(l.url ? { url: l.url } : {}),
    ...(l.phone ? { telephone: `+1-${l.phone.slice(0, 3)}-${l.phone.slice(3, 6)}-${l.phone.slice(6)}` } : {}),
  };
}

export function placeList(name: string, locs: Loc[], path: string) {
  return {
    '@context': 'https://schema.org', '@type': 'ItemList', name, url: `${SITE.url}${path}`,
    numberOfItems: locs.length,
    itemListElement: locs.slice(0, 200).map((l, i) => ({ '@type': 'ListItem', position: i + 1, item: place(l) })),
  };
}

export function dataset(total: number) {
  return {
    '@context': 'https://schema.org', '@type': 'Dataset',
    name: 'Free air for tires locations in the United States',
    description: `${total.toLocaleString('en-US')} US gas stations and tire shops with free air for tires, with a confidence level for each (chain policy, reported, store-by-store, or state law).`,
    url: `${SITE.url}/`, creator: { '@id': ORG_ID }, dateModified: dataDate, spatialCoverage: 'United States',
    isBasedOn: ['https://www.alltheplaces.xyz/', 'https://www.geonames.org/', 'https://www.eia.gov/petroleum/gasdiesel/'],
    license: `${SITE.url}/about/#data-use`,
    keywords: ['free air for tires', 'free air near me', 'free air pump', 'gas stations with free air'],
  };
}

export const pageDates = { datePublished: '2026-10-25', dateModified: dataDate };
