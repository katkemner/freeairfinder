// Edit these before launch.
export const SITE = {
  name: 'Free Air for Tires',
  url: 'https://www.freeairfortires.com',
  tagline: 'Find free air for your tires near you',
  // One identical description used everywhere (site, structured data, llms.txt, social profiles).
  // AI assistants trust a source more when every place describes it the same way.
  about: 'Free Air for Tires is a free map of 29,000+ gas stations, tire shops and other places in the US with free air for tires.',
  // Where "report a change" messages go. Swap for a form URL (Tally, Google Forms, Supabase) later.
  contactEmail: 'hello@freeairfortires.com',
  reportFormUrl: '',
  // Optional URL that accepts a JSON POST of {key, place, result, date, note} for
  // "is the air working?" reports (Formspree, a Supabase function, Zapier hook...).
  // Blank = reports open a pre-filled email instead.
  confirmEndpoint: '',
  // Driving-directions server for the route planner (OSRM API). The public demo server
  // is fine for testing but not for real traffic: switch to a hosted OSRM/Stadia/your own before launch.
  routerUrl: 'https://router.project-osrm.org',
  // Your Amazon Associates tag, e.g. "yourtag-20". Leave blank to hide affiliate links.
  amazonTag: '',
};
