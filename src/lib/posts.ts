// Blog registry (newest first). Each post is a page in src/pages/blog/.
export const POSTS = [
  {
    slug: 'tire-pressure-cold-weather',
    title: 'Why does tire pressure drop in cold weather?',
    description: "Tires lose about 1 PSI for every 10°F drop. Why it happens, why the light comes on in the morning, and what to do (without overinflating).",
    date: '2026-10-26',
    tag: 'Car care',
  },
  {
    slug: 'how-to-check-tire-pressure',
    title: 'How to check tire pressure (and how often you should)',
    description: "Check your tires cold, once a month, against the number on your driver's door label. Step by step, with or without a gauge, and where to get it checked for free.",
    date: '2026-10-26',
    tag: 'How-to',
  },
  {
    slug: 'which-gas-stations-have-free-air',
    title: 'Which gas stations have free air? (2026 list)',
    description: 'The gas station chains and tire shops where air is free, how sure we are about each one, and the two states where free air is the law.',
    date: '2026-10-25',
    tag: 'Guides',
  },
  {
    slug: 'how-to-put-air-in-tires',
    title: 'How to put air in your tires at a gas station',
    description: 'Find your PSI, work the air machine, and avoid the mistakes that leave you with a tire light still on. Takes about five minutes.',
    date: '2026-10-25',
    tag: 'How-to',
  },
  {
    slug: 'tire-pressure-light-on',
    title: 'Tire pressure light on? What it means and what to do',
    description: 'A solid light, a flashing light, and why it always seems to come on the first cold morning of fall. What each one means and how to fix it.',
    date: '2026-10-25',
    tag: 'Car care',
  },
];
export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug)!;
