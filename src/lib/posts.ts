// Blog registry (newest first). Each post is a page in src/pages/blog/.
export const POSTS = [
  { slug: 'free-flat-tire-repair', title: 'Where can I get a flat tire fixed for free?',
    description: "Discount Tire, America's Tire and Big Brand Tire fix flats free on any tire. Who else repairs flats for free (Les Schwab, Costco, Walmart+), and when a tire can't be repaired.",
    date: '2026-11-23', tag: 'How-to' },
  { slug: 'air-machine-broken-or-not-free', photo: 'outOfOrder' as const, title: 'Air machine broken or not free? What to do',
    description: "The gas station air machine is dead or wants $2. Ask inside, know the California and Connecticut free air laws, and where air is free instead.",
    date: '2026-11-17', tag: 'How-to', heroCaption: true },
  { slug: 'nitrogen-vs-air-in-tires', photo: 'nitrogenCap' as const, title: 'Nitrogen vs. air in tires: is nitrogen worth it?',
    description: "Nitrogen keeps tires full a little longer, but not enough to matter for most drivers. What the tests show, what it costs, and whether you can top off with regular air.",
    date: '2026-11-09', tag: 'Car care' },
  {
    slug: 'what-does-a-tire-pressure-sensor-do', photo: 'valveChuck' as const,
    title: 'What does a tire pressure sensor (TPMS) do?',
    description: "TPMS stands for tire pressure monitoring system. What your car's tire pressure sensors do, where they are, how long they last, what a sensor fault means, and why you still need a gauge.",
    date: '2026-11-05',
    tag: 'Car care',
  },
  {
    slug: 'tire-pressure-cold-weather', photo: 'dashCold' as const,
    title: 'Why does tire pressure drop in cold weather?',
    description: "Tires lose about 1 PSI for every 10°F drop. Why it happens, why the light comes on in the morning, and what to do (without overinflating).",
    date: '2026-10-26',
    tag: 'Car care',
  },
  {
    slug: 'how-to-check-tire-pressure', photo: 'gauge345' as const,
    title: 'How to check tire pressure (and how often you should)',
    description: "Check your tires cold, once a month, against the number on your driver's door label. Step by step, with or without a gauge, and where to get it checked for free.",
    date: '2026-10-26',
    tag: 'How-to',
  },
  {
    slug: 'how-to-put-air-in-tires', photo: 'hoseOnValve' as const,
    title: 'How to put air in your tires at a gas station',
    description: 'Find your PSI, work the air machine, and avoid the mistakes that leave you with a tire light still on. Takes about five minutes.',
    date: '2026-10-25', updated: '2026-11-23',
    tag: 'How-to',
  },
  {
    slug: 'tire-pressure-light-on', photo: 'dashLight' as const,
    title: 'Tire pressure light on or blinking? What it means and how to reset it',
    description: 'What a solid or blinking tire pressure light means, why it comes on when it gets cold, and how to reset it after you add air (button, dashboard menu, or a short drive).',
    date: '2026-10-25',
    updated: '2026-11-05',
    tag: 'Car care',
  },
];
export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug)!;
