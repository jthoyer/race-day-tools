#!/usr/bin/env node
// Builds the static race-day pages in public/races/, the sitemap and robots.txt from content/races/.
//
// The pages are plain HTML with no script: they must read with JavaScript off, because search crawlers and
// a phone at 4:45am are both better served by a document than by a shell. Nothing here runs at serve time.
// Run `npm run build:races` after editing content/races/, then commit the generated files with the source.
//
// Every organiser fact on a page carries a numbered source and a date checked. If a fact has no source,
// it does not go on the page: that is the rule the app keeps, and these pages keep it too.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import content from '../content/races/index.js';

const { races } = content;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const SITE = 'https://race.trimomentum.com';
const PACK = 'https://jthoyer.gumroad.com/l/RaceWeekend';
const CHECKED = '3 December 2026';
const CHECKED_ISO = '2026-12-03';
const CSS_VERSION = 39; // public/css/app.css; must match public/index.html
const RACES_CSS_VERSION = 1; // public/css/races.css

// The content policy, identical on every page. public/_headers carries the same directives plus frame-ancestors.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'none'";

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rel(depth) {
  return '../'.repeat(depth);
}

function mark(depth) {
  return `<a class="mark" href="${rel(depth)}index.html" aria-label="TRI Momentum"><span class="tri" aria-hidden="true"><b>T</b><b>R</b><b>I</b></span><span class="word">Momentum</span></a>`;
}

function siteNav(depth, currentSlug) {
  const items = races
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((race) => {
      const href = `${rel(depth)}races/${race.slug}/`;
      if (race.slug === currentSlug) return `<li><span aria-current="page">${esc(race.name)}</span></li>`;
      return `<li><a href="${href}">${esc(race.name)}</a></li>`;
    })
    .join('\n          ');
  return `<nav class="more" aria-labelledby="more-h">
        <h2 id="more-h">All ten race day checklists</h2>
        <ul>
          ${items}
        </ul>
      </nav>`;
}

function factRows(facts, sources) {
  return facts
    .map((fact) => {
      const source = sources[fact.s];
      if (!source) throw new Error(`A fact points at source ${fact.s}, which does not exist: ${fact.k}`);
      return `<div><dt>${esc(fact.k)}<a class="ref" href="#s${fact.s + 1}" aria-label="Source ${fact.s + 1}">[${fact.s + 1}]</a></dt><dd>${esc(fact.v)}</dd></div>`;
    })
    .join('\n          ');
}

function section(section) {
  const id = section.id;
  const inner = [];
  if (section.p) for (const p of [].concat(section.p)) inner.push(`<p>${esc(p)}</p>`);
  if (section.timeline) {
    inner.push(
      `<ol class="timeline">
        ${section.timeline
          .map((item) => `<li><b>${esc(item.label)}</b>${esc(item.text)}</li>`)
          .join('\n        ')}
      </ol>`
    );
  }
  if (section.bullets) {
    inner.push(
      `<ul class="bullets">
        ${section.bullets.map((item) => `<li>${esc(item)}</li>`).join('\n        ')}
      </ul>`
    );
  }
  return `<section class="block" aria-labelledby="${id}">
        <h2 id="${id}">${esc(section.h2)}</h2>
        ${inner.join('\n        ')}
      </section>`;
}

function jsonLd(race, canonical) {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': canonical,
        url: canonical,
        name: race.metaTitle,
        description: race.metaDescription,
        isPartOf: { '@type': 'WebSite', name: 'TRI Momentum', url: `${SITE}/` },
        dateModified: CHECKED_ISO,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'TRI Momentum', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Race day checklists', item: `${SITE}/races/` },
          { '@type': 'ListItem', position: 3, name: race.name, item: canonical },
        ],
      },
      {
        '@type': 'SportsEvent',
        name: race.name,
        startDate: race.date,
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        url: race.officialUrl,
        description: race.organiserSummary,
        location: {
          '@type': 'Place',
          name: race.venue,
          address: {
            '@type': 'PostalAddress',
            addressLocality: race.city,
            addressRegion: race.region,
            addressCountry: race.country,
          },
        },
      },
    ],
  };
  // A JSON-LD block is data, not a script the policy has to allow, and Google reads it without JavaScript.
  return `<script type="application/ld+json">${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}</script>`;
}

function page(race) {
  const canonical = `${SITE}/races/${race.slug}/`;
  const sources = race.sources
    .map(
      (source, i) =>
        `<li id="s${i + 1}"><a href="${esc(source.url)}" rel="noopener">${esc(source.label)}</a>${source.detail ? ` — ${esc(source.detail)}` : ''}</li>`
    )
    .join('\n          ');

  const confirm = race.confirm.map((item) => `<li>${esc(item)}</li>`).join('\n          ');

  return `<!doctype html>
<html lang="en-AU">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <!-- The privacy promise, enforced by the browser: this page requests nothing from another host. It loads no script at all. -->
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <title>${esc(race.metaTitle)}</title>
    <meta name="description" content="${esc(race.metaDescription)}" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="TRI Momentum" />
    <meta property="og:title" content="${esc(race.metaTitle)}" />
    <meta property="og:description" content="${esc(race.metaDescription)}" />
    <meta property="og:url" content="${canonical}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${esc(race.metaTitle)}" />
    <meta name="twitter:description" content="${esc(race.metaDescription)}" />
    <link rel="stylesheet" href="../../css/app.css?v=${CSS_VERSION}" />
    <link rel="stylesheet" href="../../css/races.css?v=${RACES_CSS_VERSION}" />
    ${jsonLd(race, canonical)}
  </head>
  <body>
    <main class="races">
      <header class="top">
        ${mark(2)}
        <a class="back" href="../">All races</a>
      </header>

      <nav class="crumbs" aria-label="Breadcrumb">
        <a href="../../index.html">TRI Momentum</a>
        <span aria-hidden="true">&rsaquo;</span>
        <a href="../">Race day checklists</a>
        <span aria-hidden="true">&rsaquo;</span>
        <span>${esc(race.name)}</span>
      </nav>

      <article class="article race">
        <p class="label">${esc(race.distance)} &middot; ${esc(race.monthLabel)}</p>
        <h1>${esc(race.h1)}</h1>
        <p class="standfirst">${esc(race.lede)}</p>
        <ul class="chips">
          ${race.chips.map((chip) => `<li>${esc(chip)}</li>`).join('\n          ')}
        </ul>

        <section class="block" aria-labelledby="day-h">
          <h2 id="day-h">The day, as the organiser describes it</h2>
          <p>${esc(race.organiserSummary)}</p>
          <dl class="facts">
          ${factRows(race.facts, race.sources)}
          </dl>
          <p class="srcnote">Every organiser fact on this page — in the list above and in the notes below — was read from the numbered sources at the foot of the page on ${CHECKED}. Anything that is not a sourced organiser fact is our advice. Course maps and cut-offs can change; check them again in race week.</p>
        </section>

        ${race.sections.map(section).join('\n\n        ')}

        <section class="block unverified" aria-labelledby="confirm-h">
          <h2 id="confirm-h">What this page does not assert</h2>
          <p>These belong to the organiser, and the 2027 details are not on the sources below. Confirm them in the official athlete guide before you travel, then write them on your card with the source and the date you checked.</p>
          <ul class="bullets">
          ${confirm}
          </ul>
        </section>

        <section class="cta" aria-labelledby="cta-h">
          <h2 id="cta-h">Turn this into your own race plan</h2>
          <p>The free planner turns your fitness, your gut tolerance and the forecast into pace targets, carbohydrate and fluid for each leg, and a card you can tape to your top tube. It runs on your device and needs no account.</p>
          <a class="btn" href="../../index.html">Build your free race plan</a>
          <a class="btn ghost" href="${PACK}?ref=races-${race.slug}" target="_blank" rel="noopener">See the Race Weekend pack<span class="sr-only"> (Gumroad, opens in a new tab)</span></a>
          <p class="small-print">The Race Weekend Operations Pack is a paid template for your race-week itinerary, check-in and packing. It is not part of the free planner.</p>
        </section>

        ${siteNav(2, race.slug)}

        <section class="block sources" id="sources" aria-labelledby="sources-h">
          <h2 id="sources-h">Sources and dates</h2>
          <p>Read on ${CHECKED}. A source is listed for every organiser fact on this page, and the figure in brackets on each fact points to it.</p>
          <ol>
          ${sources}
          </ol>
          <p class="srcnote">Race-day weather figures are the organiser's own history table, not a forecast. Nothing on this page is medical advice.</p>
        </section>
      </article>

      <footer class="racefoot">
        <p><a href="../../index.html">TRI Momentum</a> &middot; <a href="../">All race day checklists</a> &middot; <a href="../../guides/race-fuel.html">Fuelling guide</a> &middot; <a href="../../guides/bike-pacing.html">Bike pacing guide</a></p>
      </footer>
    </main>
  </body>
</html>
`;
}

function hubJsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${SITE}/races/`,
    url: `${SITE}/races/`,
    name: 'Race day checklists for ten triathlons',
    description:
      'Ten race day checklists for Ironman, 70.3 and Olympic triathlons in Australia and New Zealand, with the facts the organiser publishes and the date each was checked.',
    isPartOf: { '@type': 'WebSite', name: 'TRI Momentum', url: `${SITE}/` },
    dateModified: CHECKED_ISO,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: races.length,
      itemListElement: races.map((race, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: race.name,
        url: `${SITE}/races/${race.slug}/`,
      })),
    },
  };
  return `<script type="application/ld+json">${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}</script>`;
}

function hub() {
  const order = { Ironman: 0, '70.3': 1, Olympic: 2 };
  const sorted = races.slice().sort((a, b) => order[a.distance] - order[b.distance] || a.date.localeCompare(b.date));
  const groups = ['Ironman', '70.3', 'Olympic']
    .map((distance) => {
      const inGroup = sorted.filter((race) => race.distance === distance);
      if (!inGroup.length) return '';
      return `<section class="block" aria-labelledby="g-${distance.replace('.', '')}">
        <h2 id="g-${distance.replace('.', '')}">${esc(distance)}</h2>
        <ul class="racelist">
          ${inGroup
            .map(
              (race) => `<li><a href="${race.slug}/"><span class="what">${esc(race.name)}</span><span class="when">${esc(race.dateText)} &middot; ${esc(race.venue)}</span><span class="go">Read the checklist</span></a></li>`
            )
            .join('\n          ')}
        </ul>
      </section>`;
    })
    .join('\n      ');

  return `<!doctype html>
<html lang="en-AU">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <!-- The privacy promise, enforced by the browser: this page requests nothing from another host. It loads no script at all. -->
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <title>Race day checklists for ten triathlons · TRI Momentum</title>
    <meta name="description" content="Race day checklists for ten Ironman, 70.3 and Olympic triathlons in Australia and New Zealand, with the course, cut-offs and weather the organiser publishes." />
    <link rel="canonical" href="${SITE}/races/" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="TRI Momentum" />
    <meta property="og:title" content="Race day checklists for ten triathlons · TRI Momentum" />
    <meta property="og:description" content="Ten race day checklists, built from what the organiser publishes and dated when it was checked." />
    <meta property="og:url" content="${SITE}/races/" />
    <link rel="stylesheet" href="../css/app.css?v=${CSS_VERSION}" />
    <link rel="stylesheet" href="../css/races.css?v=${RACES_CSS_VERSION}" />
    ${hubJsonLd()}
  </head>
  <body>
    <main class="races">
      <header class="top">
        ${mark(1)}
        <a class="back" href="../index.html">Race planner</a>
      </header>

      <article class="article">
        <p class="label">Race day checklists</p>
        <h1>Ten races, planned before race week</h1>
        <p class="standfirst">Each page gathers what the organiser publishes for one race: the date, the course, the cut-offs and how the start works, with the source and the date it was checked. Then it turns that into the decisions you make before race week.</p>
        <p>These pages do not guess. A fact appears only with a source beside it; the things the organiser has not published are listed plainly as unchecked. Course maps and cut-offs change between editions, so check them again in race week.</p>
      </article>

      ${groups}

      <section class="cta" aria-labelledby="cta-h">
        <h2 id="cta-h">From the page to your own plan</h2>
        <p>The free planner works for any race: enter the distance, your fitness, your gut tolerance and the forecast, and it returns pace targets, carbohydrate and fluid for each leg, and a printable card.</p>
        <a class="btn" href="../index.html">Build your free race plan</a>
        <a class="btn ghost" href="${PACK}?ref=races-hub" target="_blank" rel="noopener">See the Race Weekend pack<span class="sr-only"> (Gumroad, opens in a new tab)</span></a>
        <p class="small-print">The Race Weekend Operations Pack is a paid template for your race-week itinerary, check-in and packing. It is not part of the free planner.</p>
      </section>

      <section class="block sources" aria-labelledby="method-h">
        <h2 id="method-h">How these pages are built</h2>
        <p>Every fact was read from the organiser's own race and course pages on ${CHECKED}, and every page lists its sources. The pages are static HTML: they render with JavaScript off, and they ask no other host for anything.</p>
        <p class="srcnote">Nothing here is medical advice.</p>
      </section>

      <footer class="racefoot">
        <p><a href="../index.html">TRI Momentum</a> &middot; <a href="../guides/race-fuel.html">Fuelling guide</a> &middot; <a href="../guides/bike-pacing.html">Bike pacing guide</a> &middot; <a href="../truisms/">Truisms</a></p>
      </footer>
    </main>
  </body>
</html>
`;
}

function sitemap() {
  const urls = [
    `${SITE}/`,
    `${SITE}/races/`,
    `${SITE}/how/`,
    `${SITE}/guides/bike-pacing.html`,
    `${SITE}/guides/race-fuel.html`,
    `${SITE}/guides/gut-carbs.html`,
    `${SITE}/truisms/`,
    `${SITE}/truisms/research/`,
    ...races.map((race) => `${SITE}/races/${race.slug}/`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc><lastmod>${CHECKED_ISO}</lastmod></url>`).join('\n')}
</urlset>
`;
}

const ROBOTS = `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`;

// Validation: a duplicate title, description or H1 is the quickest way to make ten pages worth one.
function validate(list) {
  if (list.length !== 10) throw new Error(`Expected ten races, found ${list.length}`);
  for (const key of ['slug', 'metaTitle', 'metaDescription', 'h1']) {
    const seen = new Map();
    for (const race of list) {
      if (seen.has(race[key])) throw new Error(`Duplicate ${key}: ${race[key]} (${race.slug} and ${seen.get(race[key])})`);
      seen.set(race[key], race.slug);
    }
  }
  for (const race of list) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(race.date)) throw new Error(`${race.slug}: date must be YYYY-MM-DD`);
    if (!race.sources || race.sources.length < 2) throw new Error(`${race.slug}: at least two sources`);
    for (const fact of race.facts) {
      if (!race.sources[fact.s]) throw new Error(`${race.slug}: fact "${fact.k}" has no source`);
    }
    if (/UNCHECKED|TODO|TBD/.test(JSON.stringify(race))) throw new Error(`${race.slug}: draft marker in content`);
  }
}

validate(races);

// Clear only the generated pages, so a deleted race leaves no orphan behind.
rmSync(join(PUBLIC, 'races'), { recursive: true, force: true });
for (const race of races) {
  const dir = join(PUBLIC, 'races', race.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page(race));
}
mkdirSync(join(PUBLIC, 'races'), { recursive: true });
writeFileSync(join(PUBLIC, 'races', 'index.html'), hub());
writeFileSync(join(PUBLIC, 'sitemap.xml'), sitemap());
writeFileSync(join(PUBLIC, 'robots.txt'), ROBOTS);

console.log(`Built ${races.length} race pages, the hub, sitemap.xml and robots.txt.`);
