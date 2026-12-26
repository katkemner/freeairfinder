// Edit these before launch.
export const SITE = {
  name: 'Free Air for Tires',
  url: 'https://www.freeairfortires.com',
  tagline: 'Find free air for your tires near you',
  // One identical description used everywhere (site, structured data, llms.txt, social profiles).
  // AI assistants trust a source more when every place describes it the same way.
  about: 'Free Air for Tires is a free map of 29,000+ places in the US to get air for your tires, each rated by how sure we are it\'s free.',
  // Where "report a change" messages go. Swap for a form URL (Tally, Google Forms, Supabase) later.
  contactEmail: 'hello@freeairfortires.com',
  // Inbox people write to (contact, report forms, About, Privacy). Structured data still uses contactEmail until step 2.
  inboxEmail: 'kat@freeairfortires.com',
  // Official brand accounts. Used in the footer (rel="me"), the About page and Organization sameAs.
  socials: [
    { name: 'X', handle: '@FreeAirForTires', url: 'https://x.com/FreeAirForTires' },
    { name: 'Reddit', handle: 'u/FreeAirForTires', url: 'https://www.reddit.com/user/FreeAirForTires/' },
    { name: 'YouTube', handle: '@FreeAirForTires', url: 'https://www.youtube.com/@FreeAirForTires' },
  ],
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
