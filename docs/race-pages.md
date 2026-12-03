# Publishing the ten race-day pages (RD-063)

Ten static pages and a hub, built so a search crawler and a phone with JavaScript off both get a document.

| URL | File |
| --- | --- |
| `/races/` | `public/races/index.html` |
| `/races/im-australia/` | `public/races/im-australia/index.html` |
| `/races/im703-port-macquarie/` | `public/races/im703-port-macquarie/index.html` |
| `/races/im-cairns/` | `public/races/im-cairns/index.html` |
| `/races/im703-cairns/` | `public/races/im703-cairns/index.html` |
| `/races/im-new-zealand/` | `public/races/im-new-zealand/index.html` |
| `/races/im703-melbourne/` | `public/races/im703-melbourne/index.html` |
| `/races/im703-geelong/` | `public/races/im703-geelong/index.html` |
| `/races/im703-sunshine-coast/` | `public/races/im703-sunshine-coast/index.html` |
| `/races/im703-western-sydney/` | `public/races/im703-western-sydney/index.html` |
| `/races/noosa-triathlon/` | `public/races/noosa-triathlon/index.html` |

The canonical host is `https://race.trimomentum.com`. Do not publish a page under a different host and leave the canonical pointing at this one.

People reach them from the app footer: every screen has a **Race day** section with **All race day checklists** → `races/`. That link was added on 3 December 2026, after the pages first went live without one. If the footer changes, keep that link: it is the only internal path from the app to the ten pages.

## What each page says, and what it refuses to say

Each page has:

1. The organiser's own summary of the race, paraphrased.
2. A facts list: date, venue, distance, start format, swim, bike, run, transitions where they matter, cut-offs, the cut-off basis, recent race-day weather, and any on-course drink. Each fact carries a numbered source.
3. Course-specific planning notes, a week-before timeline, a race-morning list and three things to do.
4. "What this page does not assert": start time, check-in, briefing, racking, intermediate cut-offs, aid stations and parking, unless the organiser published them. This list is the point. Do not fill it in with a plausible guess.
5. One CTA to the free planner and one to the Race Weekend pack on Gumroad, tagged `?ref=races-<slug>`.
6. The sources, each with a link, and the date checked.

A page never carries a pacing or fuelling number. Those are still `UNCHECKED` in `pace.js` and `fuel.js`, and the page sends the reader to the planner for them.

## Where the content lives

- `content/races/*.js`: one plain CommonJS file per race, with the facts, the copy and the sources. This folder is not published.
- `scripts/build-race-pages.mjs`: reads the content and writes `public/races/`, `public/sitemap.xml` and `public/robots.txt`. It validates ten races, unique titles, descriptions and h1s, a source on every fact, and no draft markers.
- `public/css/races.css`: the one new stylesheet. App tokens only, no media or print rule, no outside file.

To change a page: edit `content/races/<slug>.js`, run `npm run build:races`, and commit the source and the generated HTML together. A CI check will not catch a stale page, so check the diff includes the built file.

To add a race:

1. Copy an existing content file and edit it, including at least two sources and a source on every fact.
2. Add it to `content/races/index.js`.
3. Run `npm run build:races`.
4. Nothing else: the hub, `sitemap.xml` and `tests/race-pages.test.js` all derive the set and the count from `content/races/index.js`.

## Before the merge

```sh
npm test
npm run smoke        # unchanged by this work, but run it: the app pages share app.css
```

Then look at the hub and one page at 390 px and 1280 px with JavaScript off. The pages load no script, so "off" is the normal state; check that the text, the facts and the buttons are all visible and that nothing scrolls sideways.

Also check:

- Every source link still opens and still says what the page says it says.
- The date checked is today's date if any fact changed.
- The pack link carries the race's `?ref=` and the page says the pack is paid and separate from the planner.

## Publication (owner action)

Merging to `main` is a release: Cloudflare Pages builds `main` with no build command and output folder `public`, usually within a minute or two. GitHub Pages also publishes `public/` after `npm test` passes.

1. Open a PR from `feat/race-pages`. The description lists the ten pages, the ten race choices, the sources checked, and what was not run.
2. Merge with a merge commit. Do not push to `main` directly.
3. Check the live URLs, in this order:
   - `https://race.trimomentum.com/races/`
   - one page, with JavaScript off: `https://race.trimomentum.com/races/im-australia/`
   - `https://race.trimomentum.com/sitemap.xml`
   - `https://race.trimomentum.com/robots.txt`
4. Confirm the live page's `<link rel="canonical">` is `https://race.trimomentum.com/...` and not a `github.io` host, and that the app footer's **Race day** link opens `races/`.
5. In Google Search Console (the `race.trimomentum.com` property), submit `sitemap.xml`. Then use URL Inspection → Request indexing for the hub and each of the ten pages. Do the same in Bing Webmaster Tools if it is set up.
6. The two-week check from the ticket: Search Console → Pages, confirm the ten URLs are "Indexed". If any is "Discovered – currently not indexed" after two weeks, the usual causes are thin duplication, no internal links or a slow host; the link graph and the unique facts are already there, so check the live HTML first.
7. Record the indexing date and any page that did not index in the Notion ticket (RD-063).

## Re-checking

The facts date quickly. Re-check each page before its race, and re-check all ten when the 2028 dates publish. The organiser's pages are the sources, and each page already names them. If a date or cut-off has changed, update the content file, rebuild, and change the checked date on the page in the same commit. If a fact cannot be confirmed, move it into "What this page does not assert" rather than leaving the old value.

The 2027 dates on the pages were read on 3 December 2026. IRONMAN Western Australia's 2027 date was not published on that date, which is why it is not one of the ten; its 2026 edition is on 6 December 2026.

## Rollback

Revert the merge commit on `main` and let Cloudflare rebuild. The pages are additive: the app, the guides and the truisms pages do not depend on them, so a revert removes the ten pages, the hub, the sitemap and the robots file without touching the planner.

## Why this did not wait for RD-059

RD-063 depends on RD-059 (the generated pack) in the backlog. These pages do not: the pack CTA points at the product that already exists on Gumroad. When RD-059 ships, the pack link and its copy can change to the generated export, and the pages do not need to be rebuilt for it.
