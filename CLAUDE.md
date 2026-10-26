# Free Air for Tires (freeairfortires.com)

Astro static site + Vercel. Data pipeline: `npm run data` / `npm run build`; monthly `npm run refresh`;
after a deploy `npm run indexnow`. See README.md for details.

## SEO keyword rules (agreed with the owner, Oct 2026). Follow these on every change.

Main keyword: **"free air for tires near me"**.

1. **Only the homepage targets the main keyword.** It owns it in the `<title>`, the H1 ("Free air for tires")
   and the hero line. No other page may use "free air for tires near me" in its title, H1 or H2s.
   Never create a second page (blog post, landing page) aimed at that phrase.
2. **The phrase can appear naturally elsewhere.** "Free Air for Tires" is the brand name and ends every
   page title; that's fine. Body text may mention free air for tires where it reads naturally.
3. **Other pages target a different intent with a modifier**, which supports the homepage:
   - city/state: "Free air for tires in Columbus, OH" / "Gas stations with free air in Ohio"
   - chain: "Does Wawa have free air for tires?"
   - laws / stats / guides: their own question ("Is air free at gas stations in California?")
4. **Blog posts:** one question per post, written as the title (e.g. "How to check tire pressure").
   Never put the main keyword in a post title. Mention free air once or twice in the text and link to the
   homepage. Add something real (our data, chain policies, state law). 1-2 posts a month, not batches.
5. **Links to the homepage use varied wording.** Exact-match "free air for tires near me" only sparingly
   (e.g. one in-text link per blog post, about 1 in 4 city pages). Mix with "find free air near you",
   "the free air map", "Free Air for Tires". No sitewide exact-match links (header/footer).
6. **Stay on one topic** (free air / tire inflation). No off-topic sections or pages (e.g. product buying
   guides, car washes, oil changes). Frey's rule: one thing, not 50 categories.
7. **No keyword stuffing, no thin templated pages.** City pages must keep real local data (stations, counts,
   hours, nearby). Don't mass-generate near-empty pages (station-level pages wait until the site has links).
8. **Accuracy over claims.** Never mark a chain above "reported" on listicle evidence alone (GetGo lesson).

Check after changes: Search Console → Performance → query "free air for tires near me" → Pages tab. The homepage
should get nearly all clicks; if another page keeps swapping with it, reword that page.
