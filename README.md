# Race-day tools

Pace targets and a timed nutrition plan for Sprint, Olympic, 70.3 and Ironman triathlon, on one race card you can email to yourself as a PDF. It's a static web app. It runs on the athlete's device with no account and no health data held. Two things can leave the device, each only when the person taps: a PDF of the race card, when the athlete types an address and taps to email it, and a short feedback message, when they send one from the footer (it carries no plan data). A third thing leaves without a tap, and it is anonymous: a count of visits, screens reached and race cards made by distance, with no id, no name and nothing from the plan (see *Counts* below). Every screen carries the TRI Momentum name; the repo stays `race-day-tools`.

This is the first build of the race-day tool suite: the **Race Pacing Planner** and the **Race Fuel Planner** (shown to people as nutrition), in a four-step flow: choose a race, choose pacing, review nutrition, get the race card. Countdown and Debrief come later. The plan and the acceptance criteria are in [docs/spec.md](docs/spec.md).

> **Not ready to publish.** Most pacing and fuelling ranges are typical values that have not yet been checked against current sources. See *Numbers to verify* below.

## Run it

```sh
npm run serve        # python3 -m http.server 8000 -d public, then open http://localhost:8000
```

Or open `public/index.html` straight from disk. There is nothing to build.

## Check it

```sh
npm test             # unit tests for the maths (Node 20+)
npm run smoke        # walks the whole journey in Chromium at phone size (needs Playwright)
```

Set `SHOTS=some/dir` before `npm run smoke` to save a screenshot of every screen.

## Race day pages (3 December 2026)

Ten crawlable pages, one per race, at `/races/<slug>/`, plus a hub at `/races/`: IRONMAN Australia, IRONMAN 70.3 Port Macquarie, IRONMAN Cairns, IRONMAN 70.3 Cairns, IRONMAN New Zealand, IRONMAN 70.3 Melbourne, IRONMAN 70.3 Geelong, IRONMAN 70.3 Sunshine Coast, IRONMAN 70.3 Western Sydney and Noosa Triathlon.

- Each page is plain HTML with no script at all: no `<script src>`, and the only `<script>` is the JSON-LD block. It renders with JavaScript off, carries the app's content policy, and asks no other host for anything.
- Every organiser fact (date, venue, course, cut-offs, start format, recent weather) sits in the facts list with a numbered source and the date checked. Each page also lists what it does **not** assert, because the organiser has not published it. Nothing is filled in with a plausible guess.
- Each page carries one CTA to the Race Weekend pack on Gumroad, tagged `?ref=races-<slug>`, and one to the free planner. The pack is described as a paid template, not part of the planner.
- The pages link to the hub and to every other race, and the hub links to all ten. `public/sitemap.xml` lists the ten, the hub, the app, the how-it-works page, the three guides and both truisms pages; `public/robots.txt` points to it.
- No page carries a pacing or fuelling range. Those stay in `pace.js` and `fuel.js`, and the pages send the reader to the planner for them.
- The pages are generated from `content/races/*.js` by `npm run build:races`, and the generated HTML is committed. The site still has no build step: the script is a maintenance tool, and `public/` is the published tree. To add a race, add one file in `content/races/`, add it to `content/races/index.js`, and run the script; the sitemap, the hub and the tests all read that list.
- The source of each fact is the organiser's own race page or course page. The ten were chosen for the product's home market: nine IRONMAN or 70.3 races in Australia and New Zealand, plus Noosa. Adding a different race is a content change, not a code change.
- The footer of every app screen carries a **Race day** group in its menu, with "All race day checklists" first (to `races/`) and then one link to each of the ten race pages. They open in this tab, send nothing and count nothing, and they are the only links from the app to the pages (3 and 4 December 2026). The list in `app.js` (`RACE_LINKS`) is checked against `content/races/index.js`.
- The publication runbook, including Search Console submission and the re-check date, is in [docs/race-pages.md](docs/race-pages.md).

## Look

The app uses the same design tokens as the Balance Tri Club apps, so it feels familiar to club members. It shares only the look: no sign-in, data or club branding. The tokens live in `public/css/app.css`.

| Token | Value | Use |
| --- | --- | --- |
| Ink | `#182542` | Text and dark surfaces, including the race card header |
| Yellow | `#f8c44f` | The one primary button on a screen |
| Text blue | `#0070a8` | Links. Never use the club's brand blue `#00a3e0` for text on white: it fails contrast at 2.9:1 |
| Muted | `#566177` | Secondary text |
| Line | `#d9dfe8` | Borders |
| Canvas | `#f7f8fa` | Page background |
| Green | `#116b43` | Done |
| Yellow hover (`--accent-hover`) | `#f6cf69` | The labels and edit buttons on an ink band (the race card header and the race strip), and the yellow button on hover |
| Light blue (`--info-bg`) | `#eaf7fc` | Step 4, the race card, in the status row, the Race plan panel and the step list |
| Truism blue (`--truism-blue`) | `#0b23ef` | The stage behind a truism on the front page. Nowhere else in `css/app.css`; the truism cards use the same blue in `css/truisms.css` |

- DM Sans for body and controls, Outfit for headings and the wordmark. Both are open fonts (SIL Open Font License). They ship in `public/fonts/`, so no page asks another host for anything. The licence text is in `public/fonts/LICENSE.txt`.
- A 9 px corner radius on buttons, inputs and cards.
- The race strip: an ink band under the status row on pacing and step 3 (the race, its countdown, Edit race and Edit taper). It scrolls with the page, like the status row. It is the race card header's band, closed, and uses `--accent-hover` for its buttons.
- The status row and the Race plan panel: a read-only row under the header on every step and the race card, except step 3 with no race ("Step 2 of 4", the step's name, "Next: ..." and four bars; after race day, "Race done" and one green "Plan complete" bar). A "Race plan" button in the header opens a panel with the four step links and a locked "Review your race" row. In the panel, done is a green circle with a tick, the current step is ink and says "You are here", and step 4 stays on the light blue with a blue ring until it is current. Neither is sticky.
- The front page split (18 Nov 2026): one random truism per page load on a truism-blue stage, the left two thirds from 1024 px wide and on top below that (the one width breakpoint, a `min-width: 1024px` media query), with the truism centred in the stage and sized from the 480 px column (a square of live text, at most 720 px), and the front page content in the right third, set in from both edges (24 to 56 px, scaling with the screen) and the footer (About accordion, menu and feedback row) under both. From 1024 px wide the stage is the screen's height less 200 px, never under 640 px or over 800 px, so the footer's About bar shows before any scrolling (4 Dec 2026). Every truism also uses navy `#0a0a8c`, lime `#d5ff4f` and lavender `#cad0ff`, on its stat cards only. In `css/app.css` nothing else uses these four colours; the truism cards use the same four in `css/truisms.css`.
- The wordmark: three ink boxes holding white T, R and I, then "Momentum" in Outfit.
- Controls at least 44 px high and wide.
- The footer (rebuilt 4 Dec 2026, option E), on every app screen and below the screen, all on ink (`--ink`) with white text and yellow headings: first the About text as an accordion, closed until opened ("TRI Momentum - Race Day" with a plus), then the menu in four groups (Guides, More from TRI Momentum, Race day with the ten race pages, Truisms), then a feedback row, "Give feedback" in heavy capitals beside an outlined white pill, "Tell us what to fix", with a yellow arrow, and last a rule above "A guide, not medical advice." and "Back to the top". The side by side front page runs straight from the truism stage into the ink. The pill is outlined, so each screen keeps its one yellow action. The old light-blue band and its navy are retired. The guide pages have none. The button opens an inline card (not a modal) with a textarea and an email field in the same field style. Its buttons use a new class, `.fbtn`, which only joins the existing ghost-button rules (the ghost button's look without being a `.btn`); no new colour, font or component.
- One yellow action per screen; secondary actions are grey or outlined.
- Phone first, and light only.
- The truism cards (`public/truisms/`) keep their own colours, as the owner drew them: a blue card (`#0b23ef`), a lime stat card (`#d5ff4f`), a lavender one (`#cad0ff`) and dark blue text on both (`#0a0a8c`). These are not the app's tokens, and they sit in `css/truisms.css`, not `css/app.css`. The page behind a card uses the app's canvas colour.

## Hosting

**Cloudflare Pages:** https://race.trimomentum.com. The Pages project is `race-day-tools`, built from `main`, output folder `public`, no build command. Read from the Cloudflare account on 16 November 2026. `public/sitemap.xml` and `public/robots.txt` are served from the same folder; the canonical host in every race page is `https://race.trimomentum.com`.

**GitHub Pages, the old copy:** https://jthoyer.github.io/race-day-tools/ still publishes (it answered on 16 November 2026). Step 11 of the host move retires it.

`.github/workflows/pages.yml` runs `npm test` on every push to `main` and, if it passes, publishes `public/` to the GitHub Pages copy. Cloudflare builds `main` on its own, through its Git integration, and does not wait for that check ([docs/host-move.md](docs/host-move.md)). Whether the `unit` check is required on `main` is a GitHub setting this repo cannot show: look in the repo's Settings, under Rules. **Merging to `main` is a release**, live within a minute or two.

Set up outside the repo, so a rebuild would lose it: in the repo's **Settings → Pages**, *Source* is **GitHub Actions**.

GitHub Pages can't set response headers, so each page carries its content policy in a `<meta>` tag; `connect-src 'self'` means the page can call only its own address, for the three functions (`/api/send`, `/api/feedback` and `/api/event`), and no other host. On GitHub Pages those functions do not exist and an address or a message would be posted to GitHub, so the email block and the feedback footer are hidden on `github.io` (`canEmailHere` in `public/js/card.js`); they appear when the app is served from Cloudflare or localhost. `public/_headers` keeps the full set (it adds `X-Frame-Options`, `frame-ancestors` and the others a `<meta>` tag can't) for a host that reads it, such as Cloudflare, the club apps' host.

The move to Cloudflare Pages, in order, with its checks and its roll-back, is in [docs/host-move.md](docs/host-move.md). Steps 1 to 10 are mostly done and step 11 is open: see the table there. Whether `race.trimomentum.com` is the long-term domain is still open (D4).

**Owner set-up for email, as of 16 November 2026.** Checked means read from the Cloudflare account or the live site that day, with no write. The email block shows on `race.trimomentum.com`, and **RD-005 is still open**: every range below is `UNCHECKED`, and the PDF carries them off the device.

- Create the Resend account and a send-only key. Done: a commit on 16 November says the send works. No agent has sent one.
- Set `RESEND_API_KEY` and `MAIL_FROM` as secrets on the host, never in the repo. Done. Checked: production holds both names and preview holds none. The values were not read.
- A separate sending subdomain with SPF, DKIM and DMARC. Partly. Checked: the subdomain is `mail.trimomentum.com`, with a DKIM key and Resend's two CNAMEs. DMARC is `v=DMARC1; p=none;`, which only monitors. The zone has no SPF TXT record, and whether Resend's CNAME covers it is not checked. Whether Resend shows the domain verified is not checked.
- A Cloudflare rate-limiting rule on POST `/api/send`; the in-code limiter is best-effort per instance and is not a real limit. Done. Checked: "Limit email sends" blocks an IP for 10 seconds after more than 5 POSTs in 10 seconds. **11 Dec 2026 (RD-082):** the same rule now also covers POST `/api/feedback`, added through the Cloudflare API at the owner's request. Read back: it matches `/api/send`, `/api/event` and `/api/feedback`, so the three paths share one count for each IP and colo. That is not stricter than email, and it does not bound a flood from many addresses. The zone is on the Free plan, which I believe allows one rate-limit rule (not confirmed); a separate, stricter feedback rule is not done.
- Resend usage alerts or a cap. Not recorded. The feedback function sends with the same Resend key as `/api/send`, so the two share one provider quota even though their in-memory limiters are separate.
- **Feedback (17 Nov 2026), partly set up.** Done on 18 November 2026: `FEEDBACK_TO` is an encrypted secret in the Pages project's Production variables (never in the repo; Preview is unset on purpose, so feedback sent from a preview deploy shows "isn't working right now"). Production was redeployed, and one test message with no reply address got `{"result":"sent"}` from the live function. Whether it reached the inbox is for the owner to confirm. Still open, and a go-live condition: ~~the "Limit email sends" rule covers `/api/send` only~~ (the rule now covers `/api/feedback` too, 11 Dec 2026, on a shared count; a stricter separate rule is still open). Original wording: add a rate-limiting rule for POST `/api/feedback`, stricter than the email one (check first whether the plan allows a second rule, or whether one rule can cover both paths, which then share one count). A scripted flood with a forged Origin from many addresses passes the same-origin check and uses the shared Resend quota, which can stop race-card email. Also set a Resend usage alert, and consider a separate Resend API key for feedback so its quota and revocation are apart. Redeploy production after setting the variable, then send one feedback with no address and one with an address, and check both arrive, that Reply-To is set only on the second, and that the subject holds no typed text. The Resend Reply-To field name (`reply_to` in `feedback.js`) was checked against Resend's send-email docs on 4 December 2026 (RD-083): the body field is `reply_to`, a string or an array, and the endpoint, Bearer header and the other body fields in `feedback.js` match the docs too. The check was a read of the docs. No test message was sent, so the checks below still stand. Feedback sends no plan data, so RD-005 does not hold it back; the owner is asked to confirm that.
- The host move from GitHub Pages to Cloudflare Pages (step 5). Mostly done; step 11 is open. Steps and checks: [docs/host-move.md](docs/host-move.md). Cloudflare deploys through its Git integration and does not wait for the `npm test` check unless branch protection requires it.
- Check Resend's data retention against the "We don't keep it" wording. Not checked.
- Check the Resend request shape (endpoint, header, body) against Resend's docs. Done 12 December 2026, by reading the send-email docs: the endpoint, the Bearer header and the body fields in `send.js` match, and test A14 pins them. No test message was sent.

## Counts

Decided 18 Nov 2026 (D3): the app adds up anonymous counts, so the owner can see where people come from, where they stop and how many race cards each distance makes. Setup, the table and the dashboard refresh are in [docs/analytics.md](docs/analytics.md).

- **Sent:** one same-origin POST to `/api/event` with exactly `kind` and `key`. `visit` (where from: a `utm_source` label, the referring site's host name, or `direct`), `step` (home, race, pacing1 to pacing3, nutrition, card, products), `card` (the distance of a race card with a complete plan) and `emailed` (the distance, after the person's own email tap sent). Nothing else: no id, no cookie, no race name, date or number.
- **Kept:** one row for each UTC day, kind and key, with a count, in a Cloudflare D1 table. No address, no user agent, nothing finer than the day.
- **Off** on `github.io`, for Do Not Track and for Global Privacy Control. One count for each thing for each page load, so a reload counts again.
- **Not owner-checked yet:** the wording in the footer's About text, and the two go-live steps in *Owner set-up for counts* (docs/analytics.md).

## Outside link

Decided 2 Dec 2026: the race card carries a link to another site, "See the pack on Gumroad", to the owner's paid Race Weekend Operations Pack (criterion 36 in [docs/spec.md](docs/spec.md)). It is a plain link in a new tab, with `rel="noopener"`. It is not a request by the app, so the content policy is unchanged and nothing leaves the device when the page shows it. No count is kept for it and no plan data goes in the link: Gumroad's own page shows visits. The owner is asked to confirm the wording, and that a link to a paid product fits while the app stays free (D6).

Decided 3 Dec 2026: the footer of every app screen carries two plain links under the Truisms links, "70.3 Fuel Rehearsal Workbook" and "Race Weekend Operations Pack", each tagged "On Gumroad". The pack is the same product as the race card link (one `PACK_URL`). The workbook link is "70.3 Fuel Rehearsal Workbook" tagged "On Gumroad" (the product's own name, so the word "fuel" is allowed there, an exception to criterion 26), to the owner's paid PDF workbook, under the Truisms links (criterion 37). Same rules as the pack link: a new tab with `rel="noopener"`, not a request by the app, no count, no plan data in the link, the content policy unchanged. The product page was live when this was decided. The owner is asked to confirm the wording (D6 stays open).

Since 1 Jan 2027 (RD-092) each pack link ends in a fixed label, `?ref=app-card` or `?ref=app-footer`, as the race pages already do with `?ref=races-<slug>`. Gumroad's own analytics can then show where a click came from. The label is the same for everyone, carries no plan data, and the app still counts nothing.

## Contributing

Branches, checks, the safety rules and the policy on AI agents are in [CONTRIBUTING.md](CONTRIBUTING.md). Agents also follow [AGENTS.md](AGENTS.md).

## How it fits together

| File | What it does |
| --- | --- |
| `public/index.html` | The app shell. Loads the scripts in order. |
| `public/js/pace.js` | Pacing maths: targets per leg, leg times, finish range, and the approximate km beside a gel time (`kmAt`). No DOM. |
| `public/js/fuel.js` | Nutrition maths (the file keeps its older name): carbs per leg, gel times, drink servings, carry list. No DOM. |
| `public/js/time.js` | Parsing and formatting times and dates. |
| `public/js/store.js` | The one details store, in `localStorage`, shared by every tool. |
| `public/js/ui.js` | DOM helpers. Text always goes in as text, never as HTML. |
| `public/js/card.js` | The race card as a PDF: the sheet (the words the PDF holds, no DOM), the one-page A4 drawing of the top-tube strip, and the address check. Reads the saved plan; does no maths. |
| `public/js/vendor/` | jsPDF, vendored at a pinned version with its licence, unedited. Draws the PDF on the device. |
| `public/js/app.js` | The screens: home (the front page, split into the truism stage and the front page column, with a Learn more link to the footer's About section, and coming back), step 1 race, step 2 pacing in three parts, step 3 nutrition, step 4 race card, My products, and the status row and Race plan panel (Race, Pacing, Nutrition, Race card) that join them. The race strip, an ink band under the status row on pacing and step 3, shows the race and its countdown with Edit race and Edit taper. |
| `public/js/embed.js` | The tool inside a guide page. One step works alone; saving starts a plan. |
| `public/guides/` | Three guides with the tool inside: bike pacing (draft), "How many gels for a 70.3?" (`race-fuel.html`, RD-001; quotes only checked bike figures) and "How many carbs can my gut handle?" (`gut-carbs.html`, RD-012, 12 Dec 2026), which starts with no gut figure. |
| `public/how/index.html` | The how-it-works page at `/how/` (RD-032, 12 Dec 2026): why the app exists, and the four steps to a race card. Plain HTML, no script, no request. The front page links to it ("How it works", beside "Learn more"). |
| `public/js/truisms.js` | The front page truisms: the list of 13 (all live text: the 12 square cards of D01 and D02, which were landscape images until 18 Nov 2026, and the fuelling truism), the pick, and the stage built once per page load. The list and the pick load in Node. Loaded by the app page only. |
| `public/js/feedback.js` | The feedback footer and its inline panel, built once outside `<main>` so a redraw never wipes the draft, plus the rules that load in Node (message length, the reply address, the page shape). Loaded by the app page only, not the guides. |
| `public/js/stats.js` | The anonymous counts: which screen a hash opens, where a visit came from, and the one-count-a-page-load rule. The rules load in Node. Keeps nothing in storage. Loaded by the app page only. |
| `functions/api/event.js` | The third server function. Takes `{ kind, key }`, checks both against fixed lists, and adds one to a daily row in D1 (`env.STATS`). Stores no id and no address; logs only a status code and a count. Runs only on Cloudflare. |
| `functions/api/send.js` | A server function (a Cloudflare Pages Function). Takes `{ email, pdf }`, checks them, and sends one email with the PDF through Resend. Stores nothing durable (the limiter keeps hashes of the address and visitor in memory only); logs only a status code and a count. Runs only on Cloudflare; the key and sender come from its environment. |
| `functions/api/feedback.js` | The second server function. Takes `{ message, email, page, website }`, checks them, and sends one plain-text email to the address in `FEEDBACK_TO`, with the sender's address as Reply-To when given. Own limiter, apart from `send.js`. Stores nothing durable; logs only a status code and a count. Runs only on Cloudflare; the key, sender and recipient come from its environment. |
| `content/races/` | The ten race pages' facts and copy, one plain CommonJS file per race. Not published: the build script reads it. |
| `scripts/build-race-pages.mjs` | Builds `public/races/`, `sitemap.xml` and `robots.txt` from `content/races/`. Run with `npm run build:races`; the output is committed. |
| `public/races/` | The ten static race-day pages and the hub. No script, no other host, every organiser fact sourced and dated. |
| `public/css/races.css` | The one stylesheet the race pages add. App tokens only, no media or print rule, no outside file. |
| `public/sitemap.xml`, `public/robots.txt` | The crawlable index for the ten pages, the hub and the main pages, and the robots file that points to it. |
| `public/truisms/` | The truism cards: one static page for each graphic of the Race-Day Blueprint wiki, D01 to D14 (84). Every card is a square, with two to five stat cards. A card is one rule on one card, in the owner's words. No script, image or link, and no request of its own. Each loads `css/truisms.css` and nothing else. `index.html` lists every card by topic, in the app's look: every topic, D01 to D14, as a grid of tiles that link to each card, with a search box, topic chips and a filter for the cards that have research notes (18 Nov 2026). The footer of every app screen links to it, and to the research notes, under a Truisms heading beside the guides. `research/index.html` holds the research notes: one card for each of 16 truisms, with the mechanism, the numbers on the card, a source, what the study did, a check and the race-day use. Each source PubMed could hold was checked there on 18 November 2026 and is tagged paper exists, closest paper or not confirmed (two of the six not confirmed are a book and an engineering paper that PubMed does not hold); a match shows only that the paper exists, and every figure stays UNCHECKED. The two pages link to each other, and a tile links to its note. |
| `public/css/truisms.css` | The one stylesheet the cards share. From 1024 px wide up a card is the 1024 by 1024 square the owner drew, scaled to the page and never larger. Narrower, the type stops shrinking at 14 px or more, a long card grows taller than a square, and under 560 px each stat card stacks its figure under its words. It uses container query units and no `@media` rule. Outfit comes from `public/fonts/`. |
| `public/css/truism-grid.css` | The tiles of the grid on `public/truisms/index.html`: the card blue, lime and lavender, a 220 px minimum, no `@media` rule, plus the page switch, counts and filter bar both truisms pages share. Loaded by the index and the research page only. Keeps the owner's card colours out of `css/app.css`. |
| `public/css/truism-research.css` | The research cards on `public/truisms/research/index.html`: the card blue for the header, lime and lavender for the number chips, no `@media` rule, type of 14 px or more. Loaded by that page only. |
| `public/js/truism-filter.js` | Search and filter on both truisms pages. Sets `hidden` on items that do not match; builds no HTML, makes no request and saves nothing. Both pages are complete without it. The matching rule loads in Node. |
| `public/_headers` | Security headers and the content policy. |
| `public/fonts/` | DM Sans and Outfit as variable `.woff2` files, in two subsets each (Latin, and Latin Extended for other letters), with their licence. Declared at the top of `css/app.css`. |
| `tests/` | Unit tests (`node --test`). |
| `scripts/smoke.mjs` | Browser smoke test. |

The maths files work in the browser and in Node, so the tests run with no browser.

### Safety rules in the code

- Planned carbs never pass the gut figure the athlete enters, on any leg. A drink too strong on its own gets fewer servings, never added water.
- The plan works out no fluid amount, sip, bottle count or sodium target (decided 4 Dec 2026, RD-005, built 4 Dec 2026). The athlete picks how many servings of the drink an hour they plan on the bike, and only those servings count towards carbs. A drink too strong for the carb limit gets fewer servings, never added water. A sweat rate shows only if the athlete types their own (the typical figures were removed on 1 January 2027), as context and not an intake target, and the plan says to drink to thirst and no more. A plan with a drink saved before servings existed is called out of date (owner, 4 Dec 2026), because its gel times came from the old fluid share. The mix gate (also built 4 Dec 2026): on the bike, the plan stays at or below 60 g/h unless the leg is over 2.5 h and every product is confirmed as a glucose and fructose mix, and the gut cap still applies. See criterion 39 in [docs/spec.md](docs/spec.md).
- Every pacing target is shown as a provisional estimate (built 5 Dec 2026, criterion 39(d)): pacing part 3, the race card and the emailed PDF say "Provisional estimate, not a validated race target.", and a Sprint or Ironman adds that its estimates are especially limited. No pacing number changed. The words are in `pace.js`.
- Finish times are always a range, and the leg times always add up to it, with the athlete's own T1 and T2 too.
- Gel times the athlete sets are refused if they would pass the gut figure. The suggested times stay.
- "Not medical advice" appears beside every plan.

## Numbers to verify before launch

All of these sit at the top of `pace.js` and `fuel.js`, each marked `UNCHECKED` unless the table or the file says checked. On 1 January 2027 the owner checked the 70.3 and Ironman bike carb ceiling (90 g/h), the Olympic bike ceiling (60 g/h) and the carb mix gate, against cycling sources, and the 70.3 and Ironman run ceiling (60 g/h), against triathlon and running sources (RD-005). Change them there, never in the screens. The Olympic distance is stored as `standard` in the code and in saved plans, so older saves still load; only the label changed. Sprint (`sprint`) and Ironman (`ironman`) were added on 18 November 2026. Their rows are first guesses with no source, not checked values, except where the table says. The Ironman carb ceilings copy 70.3. The Sprint ceilings are 30 g/h on both legs.

| Number | Where | Current value |
| --- | --- | --- |
| Bike intensity factor | `BIKE_IF` | 70.3: 0.73–0.77 rolling; Olympic: 0.83–0.88 rolling; Sprint: 0.89–0.94 rolling; Ironman: 0.67–0.71 rolling |
| Heat and old-test cuts | `HOT_IF_CUT`, `OLD_TEST_IF_CUT` | 0.02 each |
| Run off the bike | `RUN_FACTOR`, `RUN_HEAT` | 70.3: 1.08–1.13 × threshold; Sprint: 0.98–1.03; Ironman: 1.18–1.30; hot +4% |
| Swim in open water | `SWIM_FACTOR` | 70.3: 1.06–1.12 × CSS; Sprint: 1.02–1.07; Ironman: 1.08–1.14 |
| Heart-rate and effort targets | `BIKE_HR`, `RUN_HR`, `EFFORT` | see file |
| Bike speed model | `BIKE_MODEL`, `COURSE_TIME` | CdA 0.29, Crr 0.005, rolling +4%, hilly +10% |
| Changeovers, our guide | `T1`, `T2` | 70.3: T1 4–5, T2 2–4 min; Olympic: T1 2–3, T2 1–2 min (they add up to the old combined 6–9 and 3–5); Sprint: T1 1–2, T2 1–2; Ironman: T1 5–8, T2 3–6 |
| Taper length | `TAPER` | guide 14 days for a 70.3, 10 for an Olympic or a Sprint, 21 for an Ironman, shown as a starting point, not a rule (criterion 39(f)); offered 10, 14, 21; a picked day 1–42 days out |
| Gel before the swim | `PRE_SWIM_GEL_MIN` | 15 minutes, optional; shown on the race card PDF beside the swim |
| Gut figure warnings | `LOW_GUT`, `HIGH_GUT` | a note under 30 g/h, and over 60 g/h (RD-034, 1 Jan 2027). They only warn |
| Carb mix gate (built 4 Dec 2026) | `MIX_FREE_CARBS`, `MIX_LONG_BIKE_MIN` | bike 60 g/h unless the leg is over 150 min and every product is a confirmed glucose and fructose mix. **Checked** 1 Jan 2027 |
| Carb ceilings | `CARB_CEILING` | **Checked** 1 Jan 2027: 70.3 and Ironman bike 90 and run 60, Olympic bike 60. Not checked: both Sprint figures and the Olympic run. 70.3: bike 90, run 60 g/h; Olympic: 60, 30; Sprint: 30, 30; Ironman: 90, 60 (copied from 70.3) |
| Bike and run times we accept | `BIKE_MIN`, `RUN_MIN` | bike 0:20–15:00, run 0:15–9:00 (wide enough for a fast Sprint and for every time pacing can hand over, which for a very slow Ironman is about 14 h and 8 h 15) |
| Bike drink servings an hour (input limit, built 4 Dec 2026) | `DRINK_SERVINGS` | 0 to 4 in halves, starting at 1 |
| Gel timing limits | `TIMING_EVERY`, `END_GAP` | a gel every 5–120 min; none in the last 10 min of a leg |
| Carb list on My products | `CARB_PICK` | 20–50 g in 5 g steps (a figure off the list goes under Other) |

The front page truisms (18 Nov 2026) carry figures too: the owner's content, in the 13 truisms (the 12 of D01 and D02 were read off the owner's landscape graphics on 18 Nov 2026, and the owner is asked to check them against the originals in the git history). All are UNCHECKED, this change does not alter any of them, they are never read from or written to `pace.js` or `fuel.js`, and the pull request lists each one for the owner to sign off. Five disagree with the ranges above, and one is for the owner to settle:

1. Olympic "about 90% FTP", against `BIKE_IF` Olympic (`standard`) 0.81 to 0.89 of FTP (rolling 0.83 to 0.88).
2. 70.3 "about 75 to 80% FTP", against `BIKE_IF` 70.3 0.71 to 0.78 (rolling 0.73 to 0.77).
3. "500-1000 mg sodium" with no time unit, against the sodium range the plan used to hold (300 to 1,000 mg an hour, removed 4 Dec 2026).
4. Olympic "~60 g/hr carbs" (shown as STANDARD FUEL), against `CARB_CEILING` Olympic: 60 on the bike but 30 on the run.
5. 70.3 "60-90 g/hr carbs", against `CARB_CEILING` 70.3: 90 on the bike but 60 on the run, and shown with no word that the plan never passes the gut figure the athlete enters.
6. For the owner, not a disagreement: "Weeks 15 to 16: sharp taper" before a week 18 race, against the `TAPER` guide (14 days for a 70.3, 10 for an Olympic), and "105% watts cap", which does not say 105% of what.

Reworded 5 Dec 2026 (criterion 39(e) in [docs/spec.md](docs/spec.md)): the six figures above are gone from the truisms, on the front page and on their card pages. The research notes are unchanged.

**Email must not go live while any of these ranges is marked UNCHECKED (RD-005):** the PDF carries them off the device and has no DRAFT mark (the owner decided no DRAFT mark, 13 Nov 2026).

Good places to check them: the ACSM position stands on nutrition and on fluid replacement, and the consensus statements on exercise-associated hyponatraemia. [docs/source-register.md](docs/source-register.md) lists every range with the source read so far (the 2026 UCI cycling statement and a 2023 taper meta-analysis), what each covers, and which rows are checked.

## Open decisions

These are from the blueprint and stay open. The code leaves room for each.

- **D2** Restoring a purchase with no accounts. No payments yet.
- **D3** Counting without tracking health data. Decided 18 Nov 2026: anonymous counts only (*Counts* below). No cookies, ids, third-party tools or per-person tracking.
- **D4** Hosting and an offline copy. The email path is decided (13 Nov 2026); the offline copy and the host move are open.
- **D6** Where the paywall sits in pace set-up. Everything is free in this build.

Decided:

- **D5** The name, and the fit with TRI Momentum (owner, 9 November 2026). The suite is TRI Momentum's wedge, not a separate business, so it has no name of its own: every screen header and tab title says TRI Momentum. The repo stays `race-day-tools`.

## Sources

The Notion page "Strategy: Race-day tool suite" (product row RD-000) and its tool pages, and the race-day blueprint of 2 November 2026 (Option A's race plan with C's race card). Card keys in code comments, such as `RP-05-W2`, point to that blueprint.
