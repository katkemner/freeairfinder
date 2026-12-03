# AI visibility tracking

Goal (from Marina Mogilko's GEO playbook, Oct 2026): get named or cited when people ask AI assistants where to get
free air. Track a fixed set of questions every month and judge trends over weeks, not days.

How we measure:
- **Google AI Overviews and Google results:** Ahrefs `serp-overview` for each question below (records which pages the
  AI Overview cites). Our Ahrefs plan does not include Brand Radar (ChatGPT/Perplexity tracking is a paid add-on).
- **ChatGPT and Perplexity:** manual. Once a month, ask the 10 starred (*) questions in a logged-out/private window,
  note whether Free Air for Tires is named or linked, and paste results in the log at the bottom.

## Questions we track (US search volume per month)

| Question | Volume | Our page that should win |
|---|---|---|
| * free air near me | 31,000 | Homepage |
| * free tire air near me | 9,500 | Homepage |
| free air for tires near me | 9,100 | Homepage |
| gas stations with free air | 5,700 | Homepage |
| * free air for tires | 5,200 | Homepage |
| free air pump near me | 3,500 | Homepage |
| * what gas stations have free air | 2,100 | Homepage |
| free tire pressure check near me | 900 | Blog: free tire pressure check (Nov 24) |
| * does sheetz have free air | 900 | /chains/sheetz/ |
| * does wawa have free air | 800 | /chains/wawa/ |
| * where can i get free air for my tires | 700 | Homepage |
| * does circle k have free air | 500 | /chains/circle-k/ |
| bike pump near me | 350 | City pages (bike pump section) |
| * does quiktrip have free air | 300 | /chains/quiktrip/ |
| * is air free at gas stations in california | 200 | /free-air-laws/ |
| is it safe to drive with low tire pressure | 200 | (planned safety post) |
| does discount tire fill tires for free | 150 | /chains/discount-tire/ |
| does costco have free air | 100 | /chains/costco/ |

## Competitors we compare against

Directories: FreeAirPump.com (DR 23), FreeAirPumps.com (new, DR 0), freeairpump.org, BikeRepairStations.com and the Dero
Fixit map (bike pumps). Articles AI quotes: Cars.com, The Penny Hoarder (+ Yahoo copy), Money Talks News, MoneyPantry,
MoneySmartFamily, SlashGear, AirTalk Wireless, TagMobile. Community: Reddit, Facebook groups, Yelp city searches, Quora.

## Baseline: Google AI Overviews (Ahrefs snapshots from October 2026)

Note: some snapshots were taken before freeairfortires.com launched (Oct 25), so "not cited" is expected for now.

| Question | AI Overview? | Sources the AI Overview cites | We're cited? | Top organic results |
|---|---|---|---|---|
| free air near me | Yes | FreeAirPump (home + map), Yelp (Wichita), Discount Tire store page, Facebook post, freeairpump.org | No | Yelp, Reddit, FreeAirPump |
| free tire air near me | Yes | Reddit (r/wichita x2), Yelp, **FreeAirPumps.com map**, Discount Tire | No | Yelp, Reddit, FreeAirPump |
| free air for tires | Yes | FreeAirPump, Reddit, YouTube (Lowe's), Yahoo (Penny Hoarder copy), Facebook, Cars.com | No | Reddit, Yelp, FreeAirPump |
| free air pump near me | Yes | FreeAirPump (x3), Money Talks News, Penny Hoarder, **FreeAirPumps.com (Renton city page)** | No | FreeAirPump, Money Talks News, Penny Hoarder, FreeAirPumps |
| what gas stations have free air | Yes | FreeAirPump, TikTok, TagMobile blog, Facebook (CA law video), AirTalk Wireless blog | No | FreeAirPump, Reddit, Facebook groups, Cars.com |
| where can i get free air for my tires | Yes | FreeAirPump (x2), Cars.com, Quora, **FreeAirPumps.com** | No | FreeAirPump, Cars.com, MoneySmartFamily, SlashGear |
| does sheetz have free air | Yes | Facebook groups (x4), Reddit | No | Reddit, Money Talks News, Facebook, Stewart's |
| does wawa have free air | Yes | Wawa.com, Reddit r/Wawa | No | Wawa.com, Reddit, FreeAirPump |
| does circle k have free air | Yes | Reddit (x2), MoneyPantry, Facebook, **FreeAirPumps.com chain page** | No | FreeAirPump, Facebook, Reddit |
| does quiktrip have free air | Yes | Reddit, QuikTrip Facebook, AirTalk Wireless, Facebook posts, Quora | No | Reddit, QuikTrip locator, FreeAirPump |
| is air free at gas stations in california | Yes | Reddit r/bayarea, CA law PDF (cdfa.ca.gov), Conejo Valley Guide | No | Reddit, CA law PDF, Consumer Watchdog |
| is it safe to drive with low tire pressure | Yes | Dealer blogs, J.D. Power, O'Reilly, wikiHow, Quora, YouTube | No | Dealer blogs, Reddit, Quora |
| bike pump near me | No (local map) | — | No | FreeAirPump, BikeRepairStations.com, Dero Fixit map |
| does discount tire fill tires for free | No | — | No | Discount Tire, Reddit, Facebook |

### What the baseline says

1. **The AI Overview cites FreeAirPump on 6 of the 8 "where/which" questions.** Its advantage is links and age, not data.
2. **FreeAirPumps.com (new, like us) is already cited on 4 questions**, with city and chain pages, the same structure we have.
   New sites can get cited quickly once indexed.
3. **Reddit and Facebook groups are cited on almost every question**, and they are the *only* sources for the chain
   questions (Sheetz, QuikTrip). Real, helpful answers in those threads (with a link when it truly helps) are earned media.
4. **Chain questions are the easiest opening:** the AI Overview has no dedicated page to cite for "does Sheetz have free air",
   and our chain pages answer exactly that question.
5. **The articles AI cites are the outreach targets** in docs/outreach.md (Cars.com, Penny Hoarder, Money Talks News, MoneyPantry).

## Nov 3, 2026 check (Ahrefs SERP snapshots; Ahrefs refreshes them on its own schedule, some are a few weeks old)

All 18 tracked questions checked. 15 show a Google AI Overview (not "free air for tires near me", "bike pump near me" or
"does discount tire fill tires for free"). **We are cited in 0 of 15.** Ahrefs snapshots are taken from one US location
(often Wichita, KS), so the local results it shows reflect that city.

What changed since October:
- **First top-10 result:** our Wichita city page ranks #8 organically for "free air near me" (Wichita snapshot).
  Search Console also shows city pages in the top 10 across many cities (see search-console-baseline.md).
- **FreeAirPumps.com is gaining fast.** It's now cited in AI Overviews for "gas stations with free air", "free air for
  tires", "where can i get free air for my tires" and "does circle k have free air" (its chain page), and ranks #3
  organically for "gas stations with free air", plus state, city and Sheetz pages in the top 10. It was cited on 4 in October.
- **New sources the AI Overviews lean on:** AirTalk Wireless blog (4 questions: gas stations with free air, what gas stations
  have free air, Sheetz, QuikTrip), Money Talks News (3), Yahoo copy of Penny Hoarder (3), Cars.com (2), SlashGear law explainer,
  MoneyPantry (Circle K), billtrack50 (a free-air bill), Discount Tire, Goodyear and Just Tires (pressure check question).
- **Chain questions:** Wawa's AI Overview now cites only wawa.com and Reddit; Sheetz's cites Sheetz's own Facebook posts.
  Our chain pages aren't in the top 10 for any chain question yet.
- **"free tire pressure check near me":** AI Overview cites Discount Tire, Goodyear, Just Tires and Money Talks News. Our post
  on this publishes Nov 24, and the new Pressure check filter covers it.

Suggested action: add **AirTalk Wireless** (airtalkwireless.com/blog/what-gas-stations-have-free-air-near-me) to outreach.
It's cited in 4 AI Overviews and is a company blog, so a "here's a free map your readers can use" note has a real chance.
Cars.com and Money Talks News stay top priorities (already on the list).

## Dec 3, 2026 check (Ahrefs serp-overview, US, one location)

- Google AI Overviews citing freeairfortires.com: **0 of 17** (Nov: 0 of 15). Caveat: most snapshots are from Nov 24-30, while
  Google had demoted the site; they don't reflect the Dec 1 recovery yet. Four are older (Costco Oct 30, safety Oct 31,
  California Nov 10, "what gas stations" Nov 18).
- freeairpump.com is cited in 12 of 17 AI Overviews; reddit.com in 12. freeairpumps.com in 8. freeairnear.me shows up on 2
  ("gas stations with free air", "free air pump near me"). Family Handyman, Money Talks News, Yahoo Finance (Penny Hoarder copy),
  MoneySmartFamily and AirTalk Wireless are the articles quoted.
- Organic top 10: only city pages (Wichita, Indianapolis); the homepage isn't top 10 for any main-family term in these snapshots.
- Bing/Copilot (Kat's Dec 2 screenshot): Copilot's answer for "free air for tires" (Cincinnati) cites freeairfortires.com on almost
  every line; homepage #4 organic on Bing.
- Next check Jan 3; compare against post-recovery snapshots.

## Monthly log

| Month | Google AI Overviews citing us (of 12) | ChatGPT naming us (of 10*) | Perplexity naming us (of 10*) | Notes |
|---|---|---|---|---|
| Oct 2026 (baseline) | 0 | not checked | not checked | Site launched Oct 25 |
| Nov 2026 | 0 (of 15 questions with an AI Overview) | waiting on Kat | waiting on Kat | First organic top-10: Wichita city page #8 for "free air near me" |
| Dec 2026 | 0 (of 17 questions with an AI Overview) | waiting on Kat | waiting on Kat | SERPs dated Nov 18-Dec 3, mostly during the Google drop (Nov 24-30). Top 10: Wichita #7 (free air for tires, free tire pressure check), Indianapolis #7 (free air pump near me), Wichita #9 (where can i get free air) |
