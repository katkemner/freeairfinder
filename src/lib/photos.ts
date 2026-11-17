// Our own photos (taken by the site owner, Nov 2026). Files live in public/img/photos/ as
// <name>-800.webp, <name>-1200.webp and <name>-1200.jpg (the JPG is for social/AI previews and schema).
// Metadata (EXIF/GPS) is stripped when the files are made.
export interface Photo { name: string; w: number; h: number; alt: string; caption?: string }

const P = (name: string, ratio: '4:3' | '16:9', alt: string, caption?: string): Photo =>
  ({ name, w: 1200, h: ratio === '4:3' ? 900 : 675, alt, caption });

export const PHOTOS = {
  hoseOnValve: P('air-hose-on-tire-valve', '4:3', 'Hand pressing a gas station air hose chuck onto a tire valve stem', 'Press the chuck straight onto the valve stem in one firm motion.'),
  machine35: P('air-machine-set-35-psi', '4:3', 'Automatic tire inflator at a gas station set to 35 PSI, with steps: connect hose, set pressure, inflate', 'Digital machines fill to the number you set, then stop on their own.'),
  gauge345: P('tire-pressure-gauge-34-5-psi', '4:3', 'Digital tire pressure gauge on a valve stem reading 34.5 PSI', 'A digital gauge reading 34.5 PSI. Compare it to the number on your door sticker.'),
  machineExcel35: P('digital-air-machine-35-psi', '4:3', 'Digital air machine display reading 35 PSI with plus and minus buttons', 'Set the PSI with the plus and minus buttons before you connect the hose.'),
  dashLight: P('tire-pressure-light-on-dashboard', '4:3', 'Car dashboard with the amber tire pressure warning light on', 'The tire pressure light: a horseshoe shape with an exclamation point.'),
  dashCold: P('tire-pressure-low-warning-37f', '16:9', 'Dashboard showing 37°F at 8:15 AM with a Tire Pressure Low, Add Air warning', 'A cold morning (37°F) is when the low pressure warning usually shows up.'),
  nitrogenCap: P('nitrogen-green-valve-cap', '16:9', 'Green N2 valve cap on a tire, the sign the tire was filled with nitrogen', 'A green cap marked N2 means the tire was filled with nitrogen.'),
  sheetz: P('sheetz-free-air-machine', '4:3', 'Red Sheetz air machine next to a Sheetz gas station canopy', 'The free air machine at a Sheetz store.'),
  valveChuck: P('tire-valve-stem-air-chuck', '16:9', 'Air chuck pressed onto a tire valve stem, where most tire pressure sensors are mounted', 'Most tire pressure sensors sit inside the wheel, attached to the valve stem.'),
  // Illustrative image supplied by the owner (not a photo of a specific station on our map).
  outOfOrder: P('air-machine-out-of-order', '4:3', 'Gas station free air machine with an Out of Order, Temporarily Out of Service sign taped to it', 'Out of order? Ask inside before you give up on a free air machine.'),
} as const;

// Chain pages that have our own photo of the chain's air machine.
export const CHAIN_PHOTOS: Record<string, keyof typeof PHOTOS> = { sheetz: 'sheetz' };

export const photoSrc = (p: Photo, w: 800 | 1200 = 1200, ext: 'webp' | 'jpg' = 'webp') => `/img/photos/${p.name}-${w}.${ext}`;
