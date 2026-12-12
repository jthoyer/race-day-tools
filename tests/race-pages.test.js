// The ten race-day pages (RD-063). These are the checks the ticket asks for, in code:
// real HTML that renders without JavaScript, a unique title, description and h1 per race,
// internal links between the pages, one CTA to the pack and one to the planner, and no
// organiser fact without a source and a date checked.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const RACES = path.join(PUBLIC, 'races');
const CHECKED = '3 December 2026';

const { races } = require('../content/races/index.js');
const pages = Object.fromEntries(
  races.map((race) => [race.slug, fs.readFileSync(path.join(RACES, race.slug, 'index.html'), 'utf8')])
);
const hub = fs.readFileSync(path.join(RACES, 'index.html'), 'utf8');

function visibleText(src) {
  return src
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&middot;|&rsaquo;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

test('ten race pages and a hub exist, and every content file has exactly one page', () => {
  assert.equal(races.length, 10);
  const dirs = fs
    .readdirSync(RACES, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(dirs, races.map((race) => race.slug).sort());
  for (const race of races) assert.ok(fs.existsSync(path.join(RACES, race.slug, 'index.html')), race.slug);
  assert.ok(fs.existsSync(path.join(RACES, 'index.html')));
});

test('every page has a unique title, meta description and one h1', () => {
  const seen = { title: new Map(), description: new Map(), h1: new Map() };
  for (const race of races) {
    const src = pages[race.slug];
    const title = /<title>([^<]+)<\/title>/.exec(src);
    const description = /<meta name="description" content="([^"]*)"/.exec(src);
    const h1s = [...src.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => visibleText(m[1]));
    assert.ok(title, `${race.slug}: a title`);
    assert.ok(description, `${race.slug}: a description`);
    assert.equal(h1s.length, 1, `${race.slug}: exactly one h1`);
    assert.ok(h1s[0].length > 10, `${race.slug}: the h1 says something`);
    assert.ok(title[1].includes('TRI Momentum'), `${race.slug}: the title names TRI Momentum`);
    assert.ok(description[1].length >= 110 && description[1].length <= 165, `${race.slug}: description length ${description[1].length}`);
    for (const [kind, value] of [
      ['title', title[1]],
      ['description', description[1]],
      ['h1', h1s[0]],
    ]) {
      assert.ok(!seen[kind].has(value), `${race.slug}: duplicate ${kind} with ${seen[kind].get(value)}`);
      seen[kind].set(value, race.slug);
    }
    assert.equal(h1s[0], visibleText(`<x>${race.h1}</x>`), `${race.slug}: h1 comes from the content file`);
    assert.ok(title[1].includes(race.metaTitle.replace(/ · TRI Momentum$/, '')), `${race.slug}: title from the content file`);
  }
});

test('each page reads without JavaScript and asks no other host for anything', () => {
  for (const race of races) {
    const src = pages[race.slug];
    assert.doesNotMatch(src, /<script\s+(?:src|type="module")/i, `${race.slug}: loads a script`);
    const scripts = [...src.matchAll(/<script\b([^>]*)>/gi)];
    for (const script of scripts) assert.match(script[1], /type="application\/ld\+json"/, `${race.slug}: a script that is not JSON-LD`);
    for (const link of src.matchAll(/<link\b[^>]*\brel="(?:stylesheet|preload|icon)"[^>]*>/gi)) assert.doesNotMatch(link[0], /\bhref="(?:https?:)?\/\//i, `${race.slug}: loads a stylesheet from another host`);
    for (const media of src.matchAll(/<(?:img|iframe)\b[^>]*>/gi)) assert.doesNotMatch(media[0], /\bsrc="(?:https?:)?\/\//i, `${race.slug}: loads media from another host`);
    assert.match(src, /<meta http-equiv="Content-Security-Policy" content="[^"]*connect-src 'self'[^"]*form-action 'none'[^"]*"/, `${race.slug}: the app content policy`);
    assert.ok(visibleText(src).length > 2500, `${race.slug}: enough text (${visibleText(src).length})`);
  }
});

test('the content policy is identical to the app page and the guides', () => {
  const policyOf = (src) => /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(src)[1];
  const app = policyOf(fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8'));
  for (const race of races) assert.equal(policyOf(pages[race.slug]), app, race.slug);
  assert.equal(policyOf(hub), app);
});

test('every page carries one CTA to the pack and one to the planner', () => {
  for (const race of races) {
    const src = pages[race.slug];
    const pack = [...src.matchAll(/href="https:\/\/jthoyer\.gumroad\.com\/l\/RaceWeekend(?:\?ref=[^"]+)?"/g)];
    assert.equal(pack.length, 1, `${race.slug}: one pack link`);
    assert.match(src, /<a class="btn" href="\.\.\/\.\.\/index\.html">Build your free race plan<\/a>/, `${race.slug}: one planner button`);
    assert.match(src, new RegExp(`\\?ref=races-${race.slug}"`), `${race.slug}: the pack link is tagged`);
    assert.match(src, /Race Weekend Operations Pack is a paid template/, `${race.slug}: says the pack is paid`);
    assert.match(src, /is not part of the free planner/, `${race.slug}: says the pack is not the planner`);
  }
});

test('the pages link to the hub and to every other race', () => {
  for (const race of races) {
    const src = pages[race.slug];
    assert.match(src, /<a class="back" href="\.\.\/">All races<\/a>/, `${race.slug}: a way back to the hub`);
    for (const other of races) {
      if (other.slug === race.slug) {
        assert.match(src, /<span aria-current="page">[^<]+<\/span>/, `${race.slug}: marks itself in the list`);
        continue;
      }
      assert.match(src, new RegExp(`href="\\.\\.\\/\\.\\.\\/races\\/${other.slug}\\/"`), `${race.slug}: links to ${other.slug}`);
    }
  }
  for (const race of races) assert.match(hub, new RegExp(`<a href="${race.slug}/">`), `hub links to ${race.slug}`);
});

test('every organiser fact has a source, and the date checked is on the page', () => {
  for (const race of races) {
    const src = pages[race.slug];
    assert.ok(src.includes(CHECKED), `${race.slug}: says when the facts were checked`);
    const ids = new Set([...src.matchAll(/<li id="s(\d+)">/g)].map((m) => m[1]));
    assert.ok(ids.size >= 2, `${race.slug}: at least two sources`);
    for (const id of ids) assert.ok(src.includes(`<li id="s${id}">`), `${race.slug}: source ${id} exists`);
    const refs = [...src.matchAll(/href="#s(\d+)"/g)].map((m) => m[1]);
    assert.ok(refs.length >= 5, `${race.slug}: facts point at sources`);
    for (const ref of refs) assert.ok(ids.has(ref), `${race.slug}: source ${ref} is missing`);
    const sourceLinks = [...src.matchAll(/<li id="s\d+"><a href="(https:\/\/[^"]+)"/g)];
    assert.equal(sourceLinks.length, ids.size, `${race.slug}: every source is a link`);
    for (const link of sourceLinks) assert.ok(!link[1].includes('example.test'), `${race.slug}: a real source link`);
    assert.match(src, /What this page does not assert/, `${race.slug}: names what is unverified`);
  }
});

test('the canonical address and the structured data match the content', () => {
  for (const race of races) {
    const src = pages[race.slug];
    const canonical = `https://race.trimomentum.com/races/${race.slug}/`;
    assert.match(src, new RegExp(`<link rel="canonical" href="${canonical.replace(/\./g, '\\.')}"`), race.slug);
    assert.match(src, new RegExp(`<meta property="og:url" content="${canonical.replace(/\./g, '\\.')}"`), race.slug);
    const blocks = [...src.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(blocks.length, 1, `${race.slug}: one JSON-LD block`);
    const data = JSON.parse(blocks[0][1]);
    const graph = data['@graph'];
    const event = graph.find((node) => node['@type'] === 'SportsEvent');
    const page = graph.find((node) => node['@type'] === 'WebPage');
    const crumbs = graph.find((node) => node['@type'] === 'BreadcrumbList');
    assert.ok(event && page && crumbs, `${race.slug}: the expected structured data`);
    assert.equal(event.startDate, race.date, `${race.slug}: structured date matches`);
    assert.equal(page.url, canonical);
    assert.equal(page.dateModified.slice(0, 10), '2026-12-03');
    assert.equal(crumbs.itemListElement.at(-1).item, canonical);
    assert.equal(event.location.address.addressCountry, race.country);
  }
});

test('the pages are dated, not stale, and do not put a fuelling or pacing number in HTML', () => {
  for (const race of races) {
    const text = visibleText(pages[race.slug]);
    assert.ok(text.includes(race.dateText), `${race.slug}: shows its date`);
    assert.doesNotMatch(text, /\b\d+\s*(?:g\/h|g\/hr|grams? (?:an|per) hour)\b/i, `${race.slug}: a carbohydrate target in the page`);
    assert.doesNotMatch(text, /\b\d+\s*(?:watts?|W)\b/, `${race.slug}: a power target in the page`);
    assert.match(text, /medical advice/i, `${race.slug}: the disclaimer`);
  }
});

test('the sitemap and robots file cover every race and the hub', () => {
  const sitemap = fs.readFileSync(path.join(PUBLIC, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<loc>https:\/\/race\.trimomentum\.com\/races\/<\/loc>/);
  for (const race of races) assert.match(sitemap, new RegExp(`<loc>https://race\\.trimomentum\\.com/races/${race.slug}/</loc>`), race.slug);
  assert.equal((sitemap.match(/<loc>/g) || []).length, 8 + races.length, 'the main pages (with /how/ and three guides) plus the ten races');
  const robots = fs.readFileSync(path.join(PUBLIC, 'robots.txt'), 'utf8');
  assert.match(robots, /^User-agent: \*\nAllow: \//);
  assert.match(robots, /Sitemap: https:\/\/race\.trimomentum\.com\/sitemap\.xml/);
});

test('the pages load the app stylesheet and one race stylesheet, with a version on each', () => {
  const appVersion = /app\.css\?v=(\d+)/.exec(fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8'))[1];
  const css = fs.readFileSync(path.join(PUBLIC, 'css', 'races.css'), 'utf8');
  assert.doesNotMatch(css, /@media[^{]*\bprint\b/);
  assert.doesNotMatch(css, /url\(\s*(?:https?:)?\/\//, 'no outside file');
  for (const race of races) {
    const src = pages[race.slug];
    for (const match of src.matchAll(/(?:src|href)="((?:\.\.\/)*css\/[^"]+)"/g)) {
      assert.match(match[1], /\?v=\d+$/, `${race.slug}: ${match[1]} has a version`);
      if (match[1].includes('app.css')) assert.equal(/v=(\d+)$/.exec(match[1])[1], appVersion, `${race.slug}: app.css is at the app version`);
      const file = path.resolve(path.dirname(path.join(RACES, race.slug, 'index.html')), match[1].replace(/\?.*$/, ''));
      assert.ok(fs.existsSync(file), `${race.slug}: ${match[1]} exists`);
    }
  }
});
