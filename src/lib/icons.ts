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
