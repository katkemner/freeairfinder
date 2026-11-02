// Small inline icons for amenity chips (also copied into public/js/core.js).
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const AMENITY_ICONS: Record<string, string> = {
  hwy: svg('<path d="M5 3h14l-1.5 9.5L12 21l-5.5-8.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 7v3m0 3v2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  ev: svg('<path d="M13 2 5 13h6l-1 9 8-11h-6z" fill="currentColor"/>'),
  restroom: svg('<path d="M12 3v18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="6.5" cy="5" r="2" fill="currentColor"/><circle cx="17.5" cy="5" r="2" fill="currentColor"/><path d="M4.5 9h4l1 6H8v6H5v-6H3.5zM15.5 9h4v6h-1v6h-2v-6h-1z" fill="currentColor"/>'),
  get wc() { return this.restroom; },
  autopsi: svg('<path d="M4 16a8 8 0 1 1 16 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="m12 16 4-5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16" r="1.6" fill="currentColor"/>'),
  price: svg('<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M4 21h12M8 8h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M15 10h1.5a1.5 1.5 0 0 1 1.5 1.5V17a1.5 1.5 0 0 0 3 0V8l-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
};

// Line icons for result rows and the details sheet (24x24, stroke = currentColor). Mirrored in public/js/core.js (LINE).
export const LINE_ICONS: Record<string, string> = {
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
  gauge: '<svg viewBox="0 0 24 24"><path d="M4 16a8 8 0 1 1 16 0"/><path d="m12 16 4-5"/><circle cx="12" cy="16" r="1.3"/></svg>',
  air: '<svg viewBox="0 0 24 24"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7"/></svg>',
};
export const icon = (k: string) => `<span class="r2-ic" aria-hidden="true">${LINE_ICONS[k] ?? ''}</span>`;
