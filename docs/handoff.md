# Handoff: freeairfortires.com (Nov 30, 2026)

For whoever works on this site next. It covers what happened, what's live, what's running on its own, and what to watch.
Read CLAUDE.md (the SEO rules) and README.md first.

## 1. What happened (the short version)

- **Nov 24, 2026: Google stopped showing the site.** Google impressions went from about 16,000/day to almost 0, Google visitors
  from about 190/day to 0-1/day, and Google AI Overview/AI Mode appearances from 1,617/day to 3-6/day, all within about 12 hours.
- **Ruled out (with evidence):**
  - Manual action: Search Console says "No issues detected".
  - Removals: none.
  - Security issues: none. Google Safe Browsing: clean.
  - Crawl blocking: Vercel logs show Googlebot still crawling and getting 200s. robots.txt allows everything.
  - De-indexing: the homepage "URL is on Google".
- **Most likely cause:** a site-wide algorithmic demotion when the November 2026 core update finished rolling out (Nov 24).
  The site was 5 weeks old with about 2,400 templated city pages.
- **Not ruled out:** the edits made on Nov 23. Every city, state and chain page plus the homepage changed in one evening,
  the day before the drop. The edits themselves were small (paragraph splits, 2 homepage FAQs, a heading, a meta description,
  a chain-page section), but they changed every page at once.
- **Not affected:** Bing, DuckDuckGo, Yahoo, Ecosia and Copilot/AI search. They kept sending traffic.

Evidence and the full list of pages: docs/recovery-nov30.md.

## 2. What's live now (recovery changes, Nov 30)

1. **1,615 thin city pages are hidden from Google only** via `<meta name="googlebot" content="noindex, follow">`. They stay
   live for visitors, Bing and AI search. A city page stays in Google if it has 8+ places, or if it had 6+ Google visitors
   Oct 25 - Nov 23. The keep list is src/data/city_keep.json, and the rule is `cityIndexed()` in src/lib/data.ts.
   **923 city pages stay in Google.**
2. **Nov 23 page edits undone:** city and state summaries are one paragraph again; the homepage FAQs, heading and meta
   description are back to Nov 22; the chain pages' "How far is free air" section is removed; About, the chains list and
   stats are back to Nov 22.
3. **Kept:** blog posts; the chain pages for Walmart, GetGo, Casey's, Buc-ee's and AutoZone; Circle K (now cites Circle K
   Customer Care's Nov 27 email: "requires payment"); the Bing title and description length fixes.

**Kat's step after publishing:** Search Console > URL Inspection > homepage > Request indexing.

## 3. What to watch

- **Google Search Console > Performance > Search results, daily.** Watch impressions, not clicks. Recovery shows up as
  impressions climbing from near zero. Check weekly.
- **Realistic timeline:** recovery after core-update hits usually comes at a later core update. Google announced a
  December 2026 core update on Nov 24. Nothing is guaranteed.
- **Vercel Analytics:** Google referrer visitors per day. The baseline before the drop was 180-200/day.
- **Don't make site-wide changes while waiting.** Change a few pages, wait at least a week, then measure. Big batches make it
  impossible to tell what Google reacted to.
- **The levers most likely to help:** links from real sites (outreach), and fewer, stronger pages with first-hand info
  (Kat's photos, chain emails).

## 4. How the site works

- Astro static site on Vercel. Push to `main` deploys (project `freeairfinder`). Domains: www.freeairfortires.com (main),
  freeairfortires.com (308 redirect to www), freeairfinder.vercel.app (same content, canonical points to www).
- **Data:** `npm run refresh` weekly (All the Places, OSM/Overpass, EIA gas prices, Wawa, Big Brand, Tsunami), then `npm run build`.
- **IndexNow (Bing):** `node scripts/indexnow.mjs`. It caps at 200 URLs (exits 2 above that unless `--force`). Commit
  scripts/indexnow-manifest.json after each run. **The next run will see more than 200 changed pages because of the Nov 30
  revert: send the top pages by hand, don't `--force` all.**
- **Commits** need the co-author trailer used in the git log.

## 5. Known data problems (as of Nov 28)

- **All the Places** hasn't published a new run since Nov 14. That run has broken **Lowe's** (no geometry) and **QuikTrip**
  (tagged convenience, 220 instead of 1,123) files. Fix: after a refresh, `git checkout -- data/raw/lowes_us.geojson
  data/raw/quiktrip_us.geojson` and rerun `npm run data`. Check those two chains' counts every week.
- **BJ's** has 0 stores in every run since at least Oct 24, so there's no BJ's page yet (reminder set for Dec 5).
- **Overpass (OSM)** has been down two weeks running. Bike pumps, CA/CT gas stations and free air machines keep old data.
- **Container restarts** can lose `node_modules` (`npm ci`) and Python `xlrd` (`pip install "xlrd>=2.0.1"`).

## 6. Scheduled reminders (they fire into the old session; delete or move them if that session is retired)

| When | What | ID |
|---|---|---|
| Every Saturday | Weekly data refresh | trig_01PTE13zhu18VKhV7GmAw7jE |
| Every Monday | Reddit + Search Console check + Kat's open to-dos | trig_01F4qL8XRhseDL6TRgHiuqgu |
| Dec 1 | Spare tire blog post (consider skipping while recovering) | |
| Dec 2 | Indexing check | trig_017pP5P3AS2ZWUEMpLGsSnh4 |
| Dec 3 | Monthly AI visibility check | |
| Dec 4 | Kat: call Walmart Auto Care Centers | |
| Dec 5 | BJ's page, if store data exists | trig_016rpwmoBrb2mEfYJw41QcFA |
| Dec 7 | Homepage wording 2-week check (now moot: wording reverted) | trig_01PWxVPbFMtztRRRVKU4g4So |
| Dec 9 | Kat: Bing re-inspect Houston and Cincinnati | |
| Dec 14 | 3-week monitor | |
| Jan 4 | Flat repair post: Firestone offer ended Dec 31 | |
| Jan 15 | Yearly email cleanup | |
| Feb 22 | Quarterly Topic Share | |

Full list: docs/action-plan.md. Kat's own to-dos: docs/kat-todo.md.

## 7. Open items

- **Outreach drafts in Gmail, not sent:** MotorBiscuit (feedback@motorbiscuit.com), SuperMoney (content@supermoney.com,
  "Hi Andrew"), Motor1 (mustafa.gatollari@gmail.com). Switch From to kat@freeairfortires.com, and check the links aren't
  wrapped as google.com/url. Contacts and history: docs/outreach.md. Links are the most useful recovery work.
- **Kat's this-week list (docs/kat-todo.md):** Bing indexing requests, Google indexing requests, baseline screenshots,
  Cars.com follow-up, GoDaddy DNS and forwarding.
- **Pilot Flying J page:** an idea, not started. Kat's photos of the $2.50 machine at I-71 Exit 32 (Lebanon OH) are in
  research/photos/2026-11-28-flying-j-lebanon-oh/. Hold until Google traffic shows signs of recovery.
- **Circle K Customer Care email** (Nov 27, "requires payment") is the source for the Circle K page. Keep it.

## 8. Lessons (so it doesn't happen again)

1. Never change every page at once. Ship to a few pages, wait a week, then measure.
2. Treat "is this risky for SEO/spam?" as a real question. The answer is "unknown, test small", not "it's safe".
3. Watch Google impressions daily for a week after any change bigger than a few pages.
4. A young site with thousands of templated pages is fragile. Grow by adding unique, first-hand information, not more pages.
