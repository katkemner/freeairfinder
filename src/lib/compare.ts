// The "largest free air map in the US" claim and the numbers behind it (shown on /about/#largest).
// Re-check the other maps every few months (scripts/refresh_data.py prints a reminder) and update this file.
import { locations } from './data';

export const COMPARE = {
  asOf: 'November 1, 2026',
  asOfShort: 'November 2026',
  rivals: [
    { name: 'FreeAirPumps.com', free: 21021, note: '28,624 places on its map; 21,021 marked free, likely free, required by law or free with service. The rest are marked unknown (7,065) or paid (538).' },
    { name: 'FreeAirPump.com', free: 12000, note: 'more than 12,000, as reported by The Penny Hoarder (its map can only be searched one area at a time, so we could not count it ourselves).' },
    { name: 'freeairpump.org', free: 7500, note: 'about 7,500, estimated from a random sample of 80 of its 4,028 city pages.' },
  ],
};

// Only make the claim with a clear lead (10%+) over the biggest comparable count.
const biggest = Math.max(...COMPARE.rivals.map((r) => r.free));
export const largestClaim = locations.length >= biggest * 1.1;
