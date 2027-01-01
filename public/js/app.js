/*
 * TRI Momentum: the app. One race plan, built in four steps, written to one race card.
 * 1 Choose a race, 2 Choose pacing (three parts), 3 Review nutrition, 4 the race card. The owner's four-step flow,
 * 8-9 Nov 2026. Code names such as fuel.js and #/fuel are older than the word "nutrition" and stay as they are.
 * Everything is saved on this device as you go. No account, no server.
 */
(function (root) {
  'use strict';

  var RD = root.RD;
  var h = RD.ui.h;
  var T = RD.time;
  var store = RD.store;

  var S = store.load();
  var raw = {}; // what the person is typing, before it parses
  var errors = {}; // field -> message, shown after they press Next
  // Which part of the race header is open for editing: 'race', 'taper' or null. The race card band and the race strip
  // (RD-041) share it. They are never on the same screen, and render() resets it on every new visit.
  var cardEdit = null;
  // Whether the Race plan panel (the four step links) is open. In memory only. Like cardEdit it is reset by render() on
  // every new visit, and a quiet refresh() keeps it. It is a separate flag: opening one never closes the other.
  var planOpen = false;
  var planCurrent = null; // the step the screen on view is (see stepRoute), for the panel rows
  // The email block on the race card (RD-039). The typed address and the last result live here, in memory, so a redraw
  // of the card keeps them. Nothing here is saved: a reload, or a new visit to the card, starts blank.
  var mail = blankMail();
  var mailEls = null; // the live elements of the email block, so a reply can update it where it stands
  var view = document.getElementById('view');

  function commit() { store.save(S); }

  // ---------- formatting ----------

  // The four distances, shortest first. 'standard' is stored for Olympic so older saves load.
  var DIST_LABEL = { sprint: 'Sprint', standard: 'Olympic', '70.3': '70.3', ironman: 'Ironman' };
  var DIST_ARTICLE = { sprint: 'a Sprint', standard: 'an Olympic', '70.3': 'a 70.3', ironman: 'an Ironman' };
  var DISTANCE_CHOICES = ['sprint', 'standard', '70.3', 'ironman'].map(function (v) { return { value: v, label: DIST_LABEL[v] }; });
  // A real, finite number. Note null >= 0 is true in JavaScript, so a plain comparison is not enough.
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  var HEAT = [
    { value: 'mild', label: 'Mild', hint: 'Under 22°C' },
    { value: 'warm', label: 'Warm', hint: '22–28°C' },
    { value: 'hot', label: 'Hot', hint: 'Over 28°C' }
  ];
  var COURSE = [
    { value: 'flat', label: 'Flat', hint: 'Little climbing' },
    { value: 'rolling', label: 'Rolling', hint: 'Short climbs' },
    { value: 'hilly', label: 'Hilly', hint: 'Long climbs' }
  ];
  function legsText(d) {
    var l = RD.pace.LEGS[d];
    return l ? 'Swim ' + l.swim + ' km · Bike ' + l.bike + ' km · Run ' + l.run + ' km' : '';
  }
  function range(a, b, f) {
    var x = f ? f(a) : a;
    var y = f ? f(b) : b;
    return x === y ? String(x) : x + '–' + y;
  }
  function hm(r) { return range(r[0], r[1], T.fmtHM); }
  function pace(r) { return range(r[0], r[1], T.fmtPace); }
  function longDate(iso) {
    var d = T.addDays(iso, 0);
    return d ? d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  }
  // "Mon, 16 Nov": the short form on the taper line and on the race strip, so the two never format a date differently.
  function shortDate(d) { return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function daysText(n) {
    if (n == null) return '';
    if (n > 1) return n + ' days to go';
    if (n === 1) return 'Tomorrow';
    if (n === 0) return 'Race day';
    return 'Race done';
  }
  // "Spring 70.3" stays as it is; "Lake Run" becomes "Lake Run · 70.3".
  function raceTitle(r) {
    var name = r.name || 'My race';
    var dist = DIST_LABEL[r.distance];
    if (!dist || name.toLowerCase().indexOf(dist.toLowerCase()) !== -1) return name;
    return name + ' · ' + dist;
  }
  function minutesList(times) { return times.map(T.fmtHM).join(' · '); }
  // RD-025. A gel time with about how far into the leg it is: "0:40 (~22 km)". The time comes first and is the rule;
  // the km is a guide from an even pace. A leg time that cannot be read gives the time alone.
  function kmOf(p, leg, t) { var k = RD.pace.kmAt(p.distance, leg, t, p[leg].minutes); return k == null ? '' : '~' + k + ' km'; }
  function showsKm(p, leg) { return p[leg].gels > 0 && p[leg].gelTimes.some(function (t) { return !!kmOf(p, leg, t); }); }
  // ---------- taper (RD-011, RD-031) ----------

  function isoOf(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // When the taper starts, from the race date and the taper length: the athlete's own, else our guide (pace.js).
  // null when there is no race date, so nothing is shown rather than a made-up date.
  function taperInfo(r) {
    if (!r || !r.date) return null;
    var days = T.daysUntil(r.date);
    var len = RD.pace.taperDays(r.distance, r.taperDays);
    var start = T.addDays(r.date, -len);
    if (days == null || !start) return null;
    var shortDay = shortDate(start);
    var tDays = T.daysUntil(isoOf(start));
    return {
      len: len, own: len === r.taperDays, iso: isoOf(start),
      // The short form for the race card band and the home screen. Nothing after race day.
      short: days < 0 ? '' : tDays > 0 ? 'Taper starts ' + shortDay : 'In your taper'
    };
  }

  // ---------- inputs bound to the store ----------

  function get(path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, S);
  }
  function set(path, v) {
    var keys = path.split('.');
    var o = S;
    for (var i = 0; i < keys.length - 1; i++) { if (o[keys[i]] == null) o[keys[i]] = {}; o = o[keys[i]]; }
    o[keys[keys.length - 1]] = v;
    commit();
  }

  // kind: 'num' | 'clock' (m:ss, stored as seconds) | 'hm' (h:mm, stored as minutes) | 'text'
  function bound(path, kind, opts) {
    var v = get(path);
    var shown = raw[path] != null ? raw[path]
      : v == null ? ''
        : kind === 'clock' ? T.fmtPace(v)
          : kind === 'hm' ? T.fmtHM(v)
            : String(v);
    var node = RD.ui.field({
      name: path.replace(/\./g, '-'),
      label: opts.label,
      unit: opts.unit,
      type: opts.type,
      inputmode: kind === 'num' ? 'decimal' : kind === 'text' ? null : 'numeric',
      placeholder: opts.placeholder,
      value: shown,
      disabled: opts.disabled,
      error: errors[path],
      oninput: function (e) {
        var text = e.target.value;
        // Times can be typed as digits ("130" is 1:30) or with a dot ("1.30"). See time.js, tidyTime.
        var parsed = kind === 'num' ? RD.ui.num(text)
          : kind === 'clock' ? T.parseClock(T.tidyTime(text))
            : kind === 'hm' ? T.parseHM(T.tidyTime(text))
              : text;
        if (kind !== 'text' && parsed == null && text.trim() !== '') raw[path] = text;
        else delete raw[path];
        set(path, kind !== 'text' && text.trim() === '' ? null : parsed);
        // An error stays on screen until the next Next, so take it off as soon as what is typed reads. A field with
        // its own rule (opts.invalid, which reads the store) keeps it until the entry passes that rule.
        // A new one waits for the person to leave the field or press Next.
        var reads = opts.invalid ? !opts.invalid() : kind !== 'text' && parsed != null;
        if (errors[path] && reads) clearFieldError(e.target, path);
        if (opts.live) opts.live();
      },
      // When the person leaves a time field, show the time we read, so a slip is easy to see.
      onchange: kind === 'clock' || kind === 'hm' ? function (e) {
        var p = kind === 'clock' ? T.parseClock(T.tidyTime(e.target.value)) : T.parseHM(T.tidyTime(e.target.value));
        if (p != null) e.target.value = kind === 'clock' ? T.fmtPace(p) : T.fmtHM(p);
      } : null
    });
    // opts.invalid() gives a message when the entry can't be used. It shows once the person leaves the field, in place,
    // with no redraw: a redraw here would swallow the tap on whatever they are moving to.
    if (opts.invalid) {
      node.addEventListener('focusout', function (e) {
        var m = e.target.tagName === 'INPUT' ? opts.invalid() : '';
        if (m) showFieldError(e.target, path, m);
      });
    }
    return node;
  }

  // Take an error message off a field without redrawing the screen, so typing is not interrupted.
  function clearFieldError(input, path) {
    delete errors[path];
    var msg = document.getElementById(input.id + '-err');
    if (msg) msg.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }

  // Put an error message by a field without redrawing the screen.
  function showFieldError(input, path, msg) {
    errors[path] = msg;
    var errId = input.id + '-err';
    var el = document.getElementById(errId);
    if (el) el.textContent = msg;
    else input.closest('.row-wrap').appendChild(h('p', { class: 'error', id: errId, role: 'alert' }, msg));
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', errId);
  }

  // True when something typed in this field can't be read.
  function unreadable(path) { return raw[path] != null; }

  // ---------- chrome ----------

  function topBar(left, right) {
    return h('header', { class: 'top' }, left, right);
  }
  // The wordmark (the owner's, 9 Nov 2026): three ink boxes holding white T, R and I, then "Momentum" in Outfit.
  // In a header it is a link home. The front page has none (owner, 18 Nov 2026): each truism carries the logo.
  function wordmark() {
    var kids = [h('span', { class: 'tri', 'aria-hidden': 'true' }, h('b', null, 'T'), h('b', null, 'R'), h('b', null, 'I')),
      h('span', { class: 'word' }, 'Momentum')];
    return h('a', { class: 'mark', href: '#/', 'aria-label': 'TRI Momentum' }, kids);
  }
  function backLink(href, text) {
    return h('a', { class: 'back', href: href },
      svg('M15 5l-7 7 7 7'), text || 'Back');
  }
  // A quiet link under the actions, such as "Back: choose a race".
  function quietLink(href, text) { return h('a', { class: 'back', href: href }, text); }
  // A stroke icon from one path, or several (an array).
  function svg(d, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    var px = String(size || 18);
    s.setAttribute('width', px); s.setAttribute('height', px); s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    [].concat(d).forEach(function (one) { var p = document.createElementNS(ns, 'path'); p.setAttribute('d', one); s.appendChild(p); });
    return s;
  }
  var TICK = 'M5 12l5 5 9-10';

  // The four steps, and where each opens. Home and the Race plan panel both read this, so they never disagree about what is done.
  // Race is done when the race has a date, Pacing when pace is saved, Nutrition when nutrition is saved. The race card
  // (step 4) is done only once pace and nutrition are both saved, and the panel never shows it done (it is the goal).
  // A saved date counts only when it is a real calendar day. "2026-02-31" is text, not a date: it earns no tick and no date line (RD-052).
  function hasRealDate(r) { return !!(r && T.addDays(r.date, 0)); }

  function stepState(r) {
    return {
      race: hasRealDate(r),
      pacing: !!(r && r.pace),
      nutrition: !!(r && r.fuel),
      card: !!(r && r.pace && r.fuel)
    };
  }
  function pacingHref(r) { return r && r.pace ? '#/pacing/3' : '#/pacing/1'; }

  // The Race plan button, panel and status row (17 Nov 2026) replace the four-circle step bar and the old header link.
  // The button is in the header and opens a panel in the page, directly under it, with the four step links and a locked "Review your race"
  // row. The status row under the panel is read-only: the step the screen is, what is next, and four bars. Nothing here
  // is a modal: the page behind stays usable and nothing is inert. Fixed words only; the race name is never shown here.
  var STEP_IDS = ['race', 'pacing', 'nutrition', 'card'];
  var STEP_LABELS = ['Race', 'Pacing', 'Nutrition', 'Race card'];
  var PLAN_BTN_ID = 'race-plan-btn';
  var PLAN_PANEL_ID = 'race-plan-panel';
  // After race day: the date reads, and is before today. A blank or unreadable date is never after race day, and race
  // day itself (0) is not either. isNum, because null < 0 is false but null >= 0 is true.
  function afterRaceDay(r) {
    var days = r ? T.daysUntil(r.date) : null;
    return isNum(days) && days < 0;
  }
  // The rows of the panel, for the screen that is `current` (a step id). Done comes from what is saved, the marker from the
  // screen. Step 4 never shows done. With no race (solo step 3) nothing is done.
  function planRows(current) {
    var r = S.race;
    var done = stepState(r);
    var hrefs = ['#/setup/1', pacingHref(r), '#/fuel', '#/card'];
    var rows = STEP_IDS.map(function (id, i) {
      var now = id === current;
      var isDone = i < 3 && done[id] && !now;
      var goal = i === 3 && !now;
      var cls = ['r', isDone ? 'done' : '', goal ? 'goal' : '', now ? 'now' : ''].filter(Boolean).join(' ');
      var status = now ? 'You are here' : isDone ? 'Done' : goal ? 'Last step' : '';
      return h('a', {
        href: hrefs[i], id: 'plan-step-' + (i + 1), class: cls, 'aria-current': now ? 'step' : null,
        onclick: function (e) {
          // The address already shown fires no hashchange, so nothing would close the panel: close it here.
          if (e.currentTarget.getAttribute('href') === location.hash) { e.preventDefault(); setPlan(false); focusPlanButton(); }
        }
      }, h('span', { class: 'c', 'aria-hidden': 'true' }, isDone ? svg(TICK, 14) : String(i + 1)),
        STEP_LABELS[i], status ? h('span', { class: 'st' }, status) : null);
    });
    // The locked row: a plain block, not a link, button or field, so it has no tab stop and nothing to activate.
    rows.push(h('p', { class: 'label sep' }, 'After the race'));
    rows.push(h('div', { class: 'locked' },
      h('span', { class: 'c', 'aria-hidden': 'true' }, svg('M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z', 14)),
      'Review your race', h('span', { class: 'st' }, 'Coming later')));
    return rows;
  }
  function focusPlanButton() { var b = document.getElementById(PLAN_BTN_ID); if (b) b.focus(); }
  // Open or close the panel in place, with no redraw, so focus, typing and scroll stay where they are. Its rows exist only
  // while it is open, so nothing in it (and no aria-current) is on the page when it is closed.
  function setPlan(open) {
    planOpen = open;
    var btn = document.getElementById(PLAN_BTN_ID);
    var panel = document.getElementById(PLAN_PANEL_ID);
    if (btn) btn.setAttribute('aria-expanded', String(open));
    if (!panel) return;
    RD.ui.clear(panel);
    if (open) planRows(planCurrent).forEach(function (row) { panel.appendChild(row); });
    panel.hidden = !open;
  }
  // The header's button. S0, S5, My products and the guides call topBar without it. Step 3 with no race has no button
  // either: three of the panel's links would leave the solo plan, and two would make a blank race behind it.
  function planButton(current) {
    if (!S.race) return null;
    planCurrent = current;
    return h('button', {
      type: 'button', id: PLAN_BTN_ID, class: 'planbtn', 'aria-expanded': String(planOpen), 'aria-controls': PLAN_PANEL_ID,
      onclick: function () { setPlan(!planOpen); }
    }, 'Race plan', svg('M6 9l6 6 6-6', 16));
  }
  // The panel, closed and empty unless planOpen (a quiet redraw while it is open keeps it open).
  function planPanel(current) {
    if (!S.race) return null;
    planCurrent = current;
    return h('nav', { id: PLAN_PANEL_ID, class: 'planpanel', 'aria-label': 'Your four steps', hidden: !planOpen }, planOpen ? planRows(current) : null);
  }
  // The status row. Read-only: no link, button or tab stop. Not shown with no race (solo step 3), where there is no button either.
  function statusRow(current) {
    var r = S.race;
    if (!r) return null;
    var n = STEP_IDS.indexOf(current) + 1;
    var after = afterRaceDay(r);
    var done = stepState(r);
    var next = !after && n < 4 ? 'Next: ' + STEP_LABELS[n] : null;
    var bars = after
      ? h('div', { class: 'complete' }, h('i', { 'aria-hidden': 'true' }), 'Plan complete')
      : h('div', { class: 'fours', 'aria-hidden': 'true' }, STEP_IDS.map(function (id, i) {
        var cls = id === current ? 'now' : i === 3 ? 'goal' : done[id] ? 'done' : '';
        return h('i', { class: cls || null });
      }));
    return h('div', { class: 'here', role: 'group', 'aria-label': 'Where you are' },
      h('div', { class: 'here-top' },
        h('p', { class: 'now-t' }, h('span', { class: 'label' }, after ? 'Race done' : 'Step ' + n + ' of 4'), STEP_LABELS[n - 1]),
        next ? h('p', { class: 'next' }, next) : null),
      bars);
  }
  // The part bar on the three pacing parts.
  var PARTS = ['Your fitness', 'Course and heat', 'Your targets'];
  function partBar(n) {
    var segs = [];
    for (var i = 1; i <= PARTS.length; i++) segs.push(h('span', { class: 'seg' + (i < n ? ' done' : i === n ? ' now' : '') }));
    return h('div', { class: 'progress' },
      h('p', { class: 'label' }, 'Pacing · part ' + n + ' of ' + PARTS.length),
      h('div', { class: 'segs three', 'aria-hidden': 'true' }, segs),
      h('p', { class: 'help parts' }, PARTS.map(function (t, i) { return [i ? ' · ' : null, i === n - 1 ? h('b', null, t) : t]; })));
  }
  function title(text, sub) {
    return h('div', null, h('h1', { tabindex: '-1' }, text), sub ? h('p', { class: 'sub' }, sub) : null);
  }
  function note(text) { return h('p', { class: 'foot' }, text); }

  // ---------- routing ----------

  // #/setup/1 is step 1 (the guides link to it). #/pacing/1 to #/pacing/3 are the parts of step 2. #/fuel is step 3.
  // The old addresses still open a live screen: #/setup/2 and #/setup/3 open part 1, #/setup/4 part 2, #/setup/5 part 3,
  // and #/saved opens the race card.
  var routes = {
    '': home,
    setup: setup,
    pacing: pacing,
    saved: raceCard,
    fuel: fuelStep,
    card: raceCard,
    products: products
  };

  function render() {
    var hash = (location.hash || '').replace(/^#\/?/, '');
    var parts = hash.split('/');
    var fn = routes[parts[0]] || home;
    if (!render.quiet) {
      aboutShown = false;
      cardEdit = null; // a new visit opens with the race card header, or the race strip, closed
      planOpen = false; // and with the Race plan panel closed
      if (!mail.busy) mail = blankMail(); // and with an empty email field: the address is not kept
      // The "targets saved" line shows on the first arrival at step 3 only, and stays while that screen redraws.
      if (savedNote === 'shown') savedNote = false;
      else if (savedNote === 'pending') savedNote = parts[0] === 'fuel' ? 'shown' : false;
    }
    if (!render.quiet) RD.stats.step(location.hash);
    RD.ui.clear(view);
    var out = fn(parts.slice(1));
    view.appendChild(out);
    var h1 = view.querySelector('h1');
    if (h1 && !render.quiet) {
      // On the front page a tall truism sits above the h1, and focus() would scroll it out of view: stay at the top.
      if (view.querySelector('.truism')) { root.scrollTo(0, 0); h1.focus({ preventScroll: true }); } else h1.focus();
    }
    render.quiet = false;
  }
  // Re-render after a tap on the same screen without stealing focus from where the person is.
  function refresh() {
    var y = root.scrollY;
    var a = document.activeElement;
    var active = a && a.id;
    var caret = a && typeof a.selectionStart === 'number' && a.type === 'text' ? [a.selectionStart, a.selectionEnd] : null;
    render.quiet = true;
    render();
    if (active) {
      var el = document.getElementById(active);
      if (el) {
        el.focus();
        if (caret && el.type === 'text') el.setSelectionRange(caret[0], caret[1]);
      }
    }
    root.scrollTo(0, y);
  }
  function go(path) {
    errors = {};
    if (location.hash === '#/' + path) render();
    else location.hash = '#/' + path;
    root.scrollTo(0, 0);
  }

  // ---------- home ----------

  // A race with no name, date, pace or nutrition is the same as no race: show the front page.
  // (Opening step 1 and then leaving it with nothing typed leaves such a race behind.)
  function isBlankRace(r) { return !r || (!r.name && !r.date && !r.pace && !r.fuel); }

  // The guides, in the footer of every app screen (footer redesign, 18 Nov 2026; before that the front page only, owner,
  // 9 Nov 2026). A new guide is one more entry here. The links carry no Draft tag (owner, 3 Dec 2026); each guide page still
  // says on the page that its ranges are not yet checked.
  var GUIDES = [
    { href: 'guides/race-fuel.html', title: 'How many gels for a 70.3?' },
    { href: 'guides/bike-pacing.html', title: 'How hard should you ride a 70.3 bike?' },
    { href: 'guides/gut-carbs.html', title: 'How many carbs can my gut handle?' }
  ];
  function guideLinks() {
    return h('section', { class: 'guides', 'aria-label': 'Guides' },
      h('h3', null, 'Guides'),
      h('ul', null, GUIDES.map(function (g) {
        return h('li', null, h('a', { href: g.href }, g.title));
      })));
  }

  // The truisms, under the guides in the same footer column (18 Nov 2026): a heading and two plain links, one to every truism card
  // and one to the research notes. A separate section from the guides, so the guides list stays the guides. No Draft tag on the
  // links (owner, 3 Dec 2026); both pages still say on the page that their figures are unchecked.
  var TRUISM_LINKS = [
    { href: 'truisms/index.html', title: 'All the truisms' },
    { href: 'truisms/research/index.html', title: 'The research behind them' }
  ];
  function truismLinks() {
    return h('section', { class: 'tlinks', 'aria-label': 'Truisms' },
      h('h3', null, 'Truisms'),
      h('ul', null, TRUISM_LINKS.map(function (g) {
        return h('li', null, h('a', { href: g.href }, g.title));
      })));
  }

  // The race day pages, in the footer's Race day group (3 Dec 2026; the ten races added 4 Dec 2026): "All race day checklists" first,
  // then one plain link to each race page. Static pages, each organiser fact sourced and dated. A page, not a tool: no tag, no
  // request, no count, and each opens in this tab, because it is part of this site. The slugs and names are those of
  // content/races/index.js; tests/race-pages.test.js checks this list against it, so the two cannot drift apart.
  var RACE_LINKS = [
    { slug: 'im-australia', name: 'IRONMAN Australia' },
    { slug: 'im703-port-macquarie', name: 'IRONMAN 70.3 Port Macquarie' },
    { slug: 'im-cairns', name: 'IRONMAN Cairns' },
    { slug: 'im703-cairns', name: 'IRONMAN 70.3 Cairns' },
    { slug: 'im-new-zealand', name: 'IRONMAN New Zealand' },
    { slug: 'im703-melbourne', name: 'IRONMAN 70.3 Melbourne' },
    { slug: 'im703-geelong', name: 'IRONMAN 70.3 Geelong' },
    { slug: 'im703-sunshine-coast', name: 'IRONMAN 70.3 Sunshine Coast' },
    { slug: 'im703-western-sydney', name: 'IRONMAN 70.3 Western Sydney' },
    { slug: 'noosa-triathlon', name: 'Noosa Triathlon' }
  ];
  function raceLinks() {
    return h('section', { class: 'rlinks', 'aria-label': 'Race day' },
      h('h3', null, 'Race day'),
      h('ul', null,
        h('li', { class: 'all' }, h('a', { href: 'races/' }, 'All race day checklists')),
        RACE_LINKS.map(function (r) { return h('li', null, h('a', { href: 'races/' + r.slug + '/' }, r.name)); })));
  }

  // The owner's two paid products, under the truisms in the same footer column (3 Dec 2026, criterion 37): a heading and two plain
  // links, the 70.3 Fuel Rehearsal Workbook and the Race Weekend Operations Pack (PACK_URL, also on the race card), both sold on Gumroad. Not a request: the app sends nothing when it shows or when it is
  // tapped, no count is kept, and nothing from the plan goes in the link. It opens in a new tab and says "On Gumroad", so nobody
  // takes it for part of this free app. Fixed words only.
  var WORKBOOK_URL = 'https://jthoyer.gumroad.com/l/FuelRehearsal';
  function workbookLinks() {
    return h('section', { class: 'plinks', 'aria-label': 'More from TRI Momentum' },
      h('h3', null, 'More from TRI Momentum'),
      h('ul', null,
        h('li', null,
          h('a', { href: WORKBOOK_URL, target: '_blank', rel: 'noopener' },
            '70.3 Fuel Rehearsal Workbook', h('span', { class: 'tag' }, 'On Gumroad'), h('span', { class: 'sr-only' }, ' (opens in a new tab)'))),
        h('li', null,
          h('a', { href: PACK_URL + '?ref=app-footer', target: '_blank', rel: 'noopener' },
            'Race Weekend Operations Pack', h('span', { class: 'tag' }, 'On Gumroad'), h('span', { class: 'sr-only' }, ' (opens in a new tab)')))));
  }

  // One of the four steps, as on the front page and the coming-back screen.
  // o: { state: 'done' | 'now' | 'todo' or '' for the plain front-page look, goal, desc, link: [href, text] }
  function stepItem(n, name, o) {
    return h('li', { class: 'step' + (o.state ? ' ' + o.state : '') + (o.goal ? ' goal' : '') },
      h('span', { class: 'dot', 'aria-hidden': 'true' }, o.state === 'done' ? svg(TICK, 14) : String(n)),
      h('div', null,
        h('p', { class: 't' }, name, o.state === 'done' ? h('span', { class: 'sr-only' }, ', done') : null),
        o.desc ? h('p', { class: 'd' }, o.desc) : null),
      o.link ? h('a', { href: o.link[0] }, o.link[1]) : null);
  }

  var COUNT_SENTENCE = ['Four steps to go.', 'One step done, three to go.', 'Two steps done, two to go.', 'Three steps done, one to go.', 'All four steps done.'];
  var STEP_NAMES = ['Choose a race', 'Choose pacing', 'Review nutrition', 'Get your race card for your top tube'];
  var OUT_OF_DATE = 'Out of date: Edit to update it';
  var SWEAT_NEEDED = 'Add your sweat rate on step 3, or use a typical value.';

  // Back to the top: scroll to the top and focus the screen's h1 ("Race with a plan." on the front page). Used by the legal row and
  // by the link under the About text.
  function backToTop(e) { e.preventDefault(); window.scrollTo(0, 0); document.querySelector('h1').focus({ preventScroll: true }); }

  // The footer's link area (18 Nov 2026, rebuilt 4 Dec 2026 as option E), in two pieces so the feedback row can sit between
  // them on the same ink: `top` is the About accordion (closed, a native details) and the menu (Guides, More from TRI Momentum,
  // Race day, Truisms); `end` is the legal row. The feedback row, built by feedback.js, goes between the two. Built once, so a
  // redraw never touches it. Fixed words only.
  function siteFooter() {
    var gets = ['Pace targets for the swim, bike and run, with your finish time as a range.',
      'A nutrition plan with gel times for the bike and the run. It never plans more carbs per hour than your gut handles. It plans no fluid amount, and you pick your drink servings.',
      'One race card that puts both plans on a single page.'];
    var top = h('section', { class: 'sitefoot', id: 'about', 'aria-labelledby': 'about-h' },
      h('div', { class: 'sf-in' },
        h('details', { class: 'sf-about' },
          h('summary', null, h('h2', { id: 'about-h', tabindex: '-1' }, 'TRI Momentum - Race Day'), h('span', { class: 'sf-ind', 'aria-hidden': 'true' })),
          h('div', { class: 'sf-cols' },
            h('div', { class: 'sf-col' },
              h('h3', null, 'What you get'),
              h('ul', null, gets.map(function (t) { return h('li', null, t); }))),
            h('div', { class: 'sf-col' },
              h('h3', null, 'How to get it'),
              h('p', null, 'Tap Get started and work through the four steps. Choose your race, set your pacing, then review your nutrition. Your race card is ready at the end.'),
              h('p', null, "It's free, and you don't need an account. Your plan saves on this device only."),
              h('p', null, 'Want a copy? You can email your race card to yourself as a PDF. Your plan leaves your device only if you ask: emailing your card, or sending us feedback. We also add up anonymous counts of visits, steps and race cards. They hold no name, no address and nothing from your plan. Turn on Do Not Track and we count nothing.'),
              h('a', { class: 'sf-top', href: '#/', onclick: backToTop }, 'Back to the top')))),
        h('div', { class: 'sf-menu' }, guideLinks(), workbookLinks(), raceLinks(), truismLinks())));
    var end = h('div', { class: 'sitefoot sf-end' },
      h('div', { class: 'sf-in' },
        h('div', { class: 'sf-legal' },
          h('p', null, 'A guide, not medical advice.'),
          h('a', { class: 'sf-top', href: '#/', onclick: backToTop }, 'Back to the top'))));
    return { top: top, end: end };
  }

  // "Learn more" on the front page: open the About accordion, scroll to it and focus its heading. The address does not change.
  function openAbout(e) {
    e.preventDefault();
    var s = document.getElementById('about');
    s.querySelector('details').open = true;
    s.scrollIntoView({ block: 'start' });
    s.querySelector('h2').focus({ preventScroll: true });
  }

  function home() {
    var r = S.race;
    if (isBlankRace(r)) {
      // The split front page (18 Nov 2026): the truism stage first, then the S0 column, then the About section and the guides
      // under both. The stage is one element for the whole page load (RD.truisms.stage), so a redraw never picks again.
      return h('div', { class: 'split' },
        RD.truisms.stage(),
        h('div', { class: 'app home s0col' },
          h('div', null,
            h('h1', { tabindex: '-1' }, 'Race with a plan.'),
            h('p', { class: 'lead' }, 'Pace targets and a timed nutrition plan for your triathlon, on one race card for your bike.'),
            h('a', { class: 'more', href: '#about', onclick: openAbout }, 'Learn more', h('span', { class: 'sr-only' }, ' about the plan')),
            ' ', h('span', { 'aria-hidden': 'true' }, '·'), ' ',
            // The how-it-works page (RD-032): a plain link to a static page on this host, in this tab. It sends and counts nothing.
            h('a', { class: 'more', href: 'how/' }, 'How it works')),
          h('div', { class: 'stepsblock' }, h('p', { class: 'label', id: 'steps-label' }, 'Four steps'),
          h('ol', { class: 'steps', 'aria-labelledby': 'steps-label' }, STEP_NAMES.map(function (t, i) { return stepItem(i + 1, t, { goal: i === 3 }); }))),
          h('div', { class: 'actions' },
            h('a', { class: 'btn', href: '#/setup/1' }, 'Get started'),
            note('Free. No account needed. Saved on this device only.'))));
    }

    var days = T.daysUntil(r.date);
    var done = stepState(r);
    var count = [done.race, done.pacing, done.nutrition, done.card].filter(Boolean).length;
    var tp = taperInfo(r);
    // The first step not done among 1 to 3 is the next one. When 1 to 3 are all done the action opens the card.
    var nextStep = !done.race ? 1 : !done.pacing ? 2 : !done.nutrition ? 3 : 0;
    var dist = DIST_LABEL[r.distance] || '70.3';
    var p = r.pace;
    var f = r.fuel;
    var bikeText = p ? (p.bike.watts ? range(p.bike.watts[0], p.bike.watts[1]) + ' W' : p.bike.hr ? range(p.bike.hr[0], p.bike.hr[1]) + ' bpm' : p.bike.effort.split(':')[0]) : '';
    var items = [
      stepItem(1, STEP_NAMES[0], {
        state: done.race ? 'done' : nextStep === 1 ? 'now' : 'todo',
        desc: dist + ' · ' + (hasRealDate(r) ? longDate(r.date) : 'No date yet'),
        link: done.race ? ['#/setup/1', 'Edit'] : null
      }),
      stepItem(2, STEP_NAMES[1], {
        state: done.pacing ? 'done' : nextStep === 2 ? 'now' : 'todo',
        desc: done.pacing ? (paceStale(r) ? OUT_OF_DATE : 'Bike ' + bikeText + ' · finish ' + hm(p.finish)) : 'Targets for each leg and a finish range',
        link: done.pacing ? [pacingHref(r), 'Edit'] : null
      }),
      stepItem(3, STEP_NAMES[2], {
        state: done.nutrition ? 'done' : nextStep === 3 ? 'now' : 'todo',
        desc: done.nutrition ? (ownSweatBad() || fuelStale(r) ? [fuelStale(r) ? OUT_OF_DATE : '', ownSweatBad() ? SWEAT_NEEDED : ''].filter(Boolean).join('. ') : 'Bike ' + f.bike.carbsPerHour + ' g/hr · run ' + f.run.carbsPerHour + ' g/hr')
          : nextStep === 3 ? 'Next: check your gut figure and pick your carbs' : 'Carbs and gel times per leg',
        link: done.nutrition ? ['#/fuel', 'Edit'] : null
      }),
      stepItem(4, STEP_NAMES[3], {
        state: done.card ? 'done' : 'todo',
        goal: !done.card,
        desc: done.card ? 'Ready to email' : 'Ready once nutrition is done',
        link: done.card ? ['#/card', 'Open'] : null
      })
    ];
    var action = nextStep === 1 ? ['#/setup/1', 'Continue: choose a race']
      : nextStep === 2 ? [pacingHref(r), 'Continue: choose pacing']
        : nextStep === 3 ? ['#/fuel', 'Continue: review nutrition'] : ['#/card', 'Open my race card'];

    return h('div', { class: 'app home' },
      topBar(wordmark(), null),
      h('div', null,
        days != null ? h('p', { class: 'label' }, daysText(days)) : null,
        h('h1', { tabindex: '-1' }, raceTitle(r)),
        h('p', { class: 'sub' }, (hasRealDate(r) ? longDate(r.date) : 'No date yet') + '. ' + COUNT_SENTENCE[count]),
        tp && tp.short ? h('p', { class: 'small' }, tp.short) : null),
      h('ol', { class: 'steps' }, items),
      h('div', { class: 'actions' },
        h('a', { class: 'btn', href: action[0] }, action[1]),
        h('button', {
          type: 'button', class: 'back', onclick: function () {
            if (root.confirm('Start a new race? This clears the current race plan. Your details stay.')) {
              S.race = null; commit(); go('setup/1');
            }
          }
        }, 'Start a new race'),
        note('Saved on this device only.')));
  }

  // ---------- step 1: choose a race ----------

  function ensureRace() {
    if (!S.race) {
      S.race = { name: '', distance: '70.3', date: '', course: 'rolling', heat: 'warm', pace: null, fuel: null, splits: null };
      commit();
    }
    return S.race;
  }

  // The old addresses #/setup/2 to #/setup/5 land on the parts of step 2.
  var LEGACY_PART = { 2: 1, 3: 1, 4: 2, 5: 3 };
  function setup(args) {
    var n = Number(args[0]) || 1;
    if (LEGACY_PART[n]) return pacing([String(LEGACY_PART[n])]);
    return setupRace(ensureRace());
  }
  function pacing(args) {
    var n = Number(args[0]) || 1;
    if (n < 1 || n > 3) n = 1;
    var r = ensureRace();
    var parts = { 1: pacingFitness, 2: pacingCourse, 3: pacingTargets };
    return h('div', { class: 'app' },
      topBar(wordmark(), planButton('pacing')),
      planPanel('pacing'),
      statusRow('pacing'),
      raceStrip(),
      partBar(n),
      parts[n](r));
  }

  // Runs a step's check. Returns true when it passes; otherwise shows the errors and puts focus on the first one.
  // A refused taper day is not part of the step's own check, so it keeps its message (the race strip can show it above
  // the step), and focus goes to the first invalid field of the step, never to a field in the race strip.
  function passes(check) {
    var found = check ? check() : {};
    var taperErr = errors['race.taperDate'];
    errors = found;
    if (Object.keys(found).length) {
      if (taperErr) errors['race.taperDate'] = taperErr;
      refresh();
      var bad = view.querySelectorAll('[aria-invalid="true"]');
      for (var i = 0; i < bad.length; i++) { if (!bad[i].closest('.strip')) { bad[i].focus(); break; } }
      return false;
    }
    return true;
  }
  function next(path, check) {
    return function () { if (passes(check)) go(path); };
  }

  // "Save and back to race card" (RD-031). Details save as they are typed, but the pace targets are worked out from
  // them, so a race that already has targets gets them worked out again here. If the numbers can't make a plan yet,
  // the old targets stay and the card says they are out of date (paceStale).
  function backToCard(check) {
    return h('button', {
      type: 'button', class: 'btn second', onclick: function () {
        if (!passes(check)) return;
        var r = S.race;
        if (r && r.pace) { var p = RD.pace.planPace(paceInput()); if (p.ok) savePace(r, p); }
        go('card');
      }
    }, 'Save and back to race card');
  }
  // Only once the card has something on it. On a first pass through the steps, Next is the way on.
  function hasPlan(r) { return !!(r && (r.pace || r.fuel)); }

  function setupRace(r) {
    function checkRace() {
      if (!r.name) set('race.name', 'My race');
      return {};
    }
    return h('div', { class: 'app' },
      topBar(wordmark(), planButton('race')),
      planPanel('race'),
      statusRow('race'),
      h('div', { class: 'stack' },
        title('Choose a race', 'Every step works back from race day.'),
        bound('race.name', 'text', { label: 'Race name', placeholder: 'For example, Spring 70.3' }),
        h('section', { class: 'card' },
          h('p', { class: 'label' }, 'Distance'),
          RD.ui.choice(DISTANCE_CHOICES, r.distance,
            function (v) { set('race.distance', v); refresh(); }, 'pill', 'Distance'),
          h('p', { class: 'help' }, legsText(r.distance))),
        bound('race.date', 'text', { label: 'Race date', type: 'date', live: refresh }),
        // A date field shows nothing at all on some phones while it is empty, so say what to do.
        hasRealDate(r) ? null : h('p', { class: 'help' }, 'Tap the date to choose it.'),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn', onclick: next('pacing/1', checkRace) }, 'Next: choose pacing'),
          hasPlan(r) ? backToCard(checkRace) : null,
          h('p', { class: 'small center' }, 'Saved on this device as you go.'))));
  }

  // Taper length (RD-011, RD-031): one tap for 10, 14 or 21 days, or pick the day it starts. Our guide is marked
  // "suggested", and the help line calls it a starting point, not a rule for the distance (criterion 39(f), RD-005).
  // A picked day must fall 1 to 42 days before race day (pace.js, TAPER.limits); anything else is refused, not saved.
  // The controls alone, so the race strip and the race card header share one set of rules. The countdown and the
  // taper choices left step 1 on 16 Nov 2026: they start at step 2, in the strip.
  function taperControls(r, tp) {
    var T_ = RD.pace.TAPER;
    var guide = RD.pace.taperDays(r.distance, null);
    var opts = T_.options.slice();
    if (opts.indexOf(guide) < 0) { opts.push(guide); opts.sort(function (a, b) { return a - b; }); }
    var picked = opts.indexOf(tp.len) >= 0 ? tp.len : null;
    var dateErr = errors['race.taperDate'];
    return [
      h('p', { class: 'label' }, 'Taper length'),
      RD.ui.choice(opts.map(function (n) { return { value: n, label: n + ' days' + (n === guide ? ' (suggested)' : '') }; }), picked,
        function (v) { delete errors['race.taperDate']; delete raw['race.taperDate']; set('race.taperDays', v === guide ? null : v); refresh(); }, 'pill', 'Taper length'),
      h('div', { class: 'row-wrap' },
        h('label', { class: 'field', for: 'f-race-taperDate' }, 'Or pick the day your taper starts',
          h('input', {
            // A refused day stays on screen beside its message, so the person can see what was refused.
            id: 'f-race-taperDate', type: 'date', value: dateErr && raw['race.taperDate'] ? raw['race.taperDate'] : tp.iso, max: r.date,
            'aria-invalid': dateErr ? 'true' : null, 'aria-describedby': dateErr ? 'f-race-taperDate-err' : null,
            onchange: function (e) {
              var day = T.addDays(e.target.value, 0);
              var len = day ? T.daysUntil(r.date, day) : null;
              var lim = T_.limits;
              if (len == null || len < lim[0] || len > lim[1]) {
                raw['race.taperDate'] = e.target.value;
                errors['race.taperDate'] = 'Pick a day ' + lim[0] + ' to ' + lim[1] + ' days before race day.';
                refresh(); return;
              }
              delete errors['race.taperDate'];
              delete raw['race.taperDate'];
              set('race.taperDays', len === guide ? null : len);
              refresh();
            }
          })),
        dateErr ? h('p', { class: 'error', id: 'f-race-taperDate-err', role: 'alert' }, dateErr) : null),
      h('p', { class: 'help' }, 'We count back from race day. ' + guide + ' days is a starting point for ' + (DIST_ARTICLE[r.distance] || DIST_ARTICLE['70.3']) +
        ' race, not a rule. Change it to suit your training.' + (tp.own ? ' You chose ' + tp.len + '.' : '') + ' If your coach says otherwise, go with your coach.')];
  }

  function paceInput() {
    var f = S.fitness;
    var r = S.race || {};
    return {
      distance: r.distance, mode: f.mode || 'power', css: f.css, ftp: f.ftp, ftpRecent: f.ftpRecent !== false,
      runThreshold: f.runThreshold, weight: S.details.weight, bikeLthr: f.bikeLthr, runLthr: f.runLthr,
      steadySpeed: f.steadySpeed, course: r.course, heat: r.heat,
      // The athlete's own changeovers, only when they can be used. A blank or bad entry is our guide, and the
      // targets screen shows the message by the field (RD-031).
      t1: RD.pace.goodChangeover(r.t1) ? r.t1 : null,
      t2: RD.pace.goodChangeover(r.t2) ? r.t2 : null
    };
  }

  // Saves pace targets to the race card, with what they were worked out from, so the card can say when they are out
  // of date (paceStale). The pace plan now sets the splits; a saved fuel plan shows as out of date if they changed.
  function savePace(r, p) {
    r.pace = p;
    r.pace.inputKey = JSON.stringify(paceInput());
    r.splits = RD.pace.midSplits(p);
    r.splitsByHand = null;
    commit();
  }
  // True when the details, fitness, course, heat or changeovers changed since the targets were saved. A plan saved
  // before this check existed has no key, and is never called out of date for that alone.
  function paceStale(r) { return !!(r && r.pace && r.pace.inputKey && r.pace.inputKey !== JSON.stringify(paceInput())); }

  // A T1 or T2 the athlete typed that can't be used, as a message for the field, or ''.
  function changeoverError(path) {
    var v = get(path);
    if (unreadable(path) || (v != null && !RD.pace.goodChangeover(v))) return RD.pace.CHANGEOVER_MESSAGE;
    return '';
  }


  // ---------- step 2: choose pacing, part 1 (your fitness) ----------

  var MODE_NEEDS = {
    power: 'Power needs your FTP.',
    hr: 'Heart rate needs your threshold heart rates and the speed of a hard long ride.',
    effort: 'Effort needs only the speed of a hard long ride.'
  };

  function pacingFitness() {
    var f = S.fitness;
    var mode = f.mode || 'power';
    var bike;
    if (mode === 'power') {
      bike = h('section', { class: 'card' },
        h('p', { class: 'legname' }, 'Bike'),
        bound('fitness.ftp', 'num', { label: 'FTP', unit: 'watts' }),
        h('p', { class: 'help', style: 'font-weight:600;color:var(--ink)' }, 'When did you test it?'),
        RD.ui.choice([{ value: true, label: 'In the last 6 weeks' }, { value: false, label: 'Longer ago' }], f.ftpRecent !== false,
          function (v) { set('fitness.ftpRecent', v); refresh(); }, 'pill', 'When you tested FTP'),
        h('details', { class: 'test' }, h('summary', null, 'How to test FTP'),
          h('p', { class: 'help' }, 'After a good warm-up, ride 20 minutes as hard as you can hold evenly. Your FTP is about 95% of the average power.')));
    } else {
      bike = h('section', { class: 'card' },
        h('p', { class: 'legname' }, 'Bike'),
        mode === 'hr' ? bound('fitness.bikeLthr', 'num', { label: 'Bike threshold heart rate', unit: 'bpm' }) : null,
        bound('fitness.steadySpeed', 'num', { label: 'Speed on a hard long ride', unit: 'km/h' }),
        h('p', { class: 'help' }, 'Your average on a two-hour ride at a strong, steady effort. It sets your bike time.'));
    }
    return h('div', { class: 'stack' },
      title('Choose pacing', 'How will you pace the bike and the run?'),
      // The choice comes first (S2). What each mode needs is checked against validate() in pace.js: the run threshold
      // pace is needed in all three, and so are CSS and body weight.
      h('div', { class: 'stack tight' },
        RD.ui.choice([{ value: 'power', label: 'Power' }, { value: 'hr', label: 'Heart rate' }, { value: 'effort', label: 'Effort' }], mode,
          function (v) { set('fitness.mode', v); var te = errors['race.taperDate']; errors = {}; if (te) errors['race.taperDate'] = te; refresh(); }, 'pill', 'How you pace the bike and run'),
        h('p', { class: 'help' }, MODE_NEEDS[mode] + ' The swim always uses your CSS.')),
      h('section', { class: 'card' },
        h('p', { class: 'legname' }, 'Swim'),
        bound('fitness.css', 'clock', { label: 'CSS, your critical swim speed', unit: '/100m', placeholder: '1:45' }),
        h('p', { class: 'help' }, 'Your steady swim pace per 100 m in a pool. It comes from a 200 m and a 400 m test. Your swim target starts from it.'),
        h('details', { class: 'test' }, h('summary', null, 'How to test CSS'),
          h('p', { class: 'help' }, 'Swim a 400 m and a 200 m time trial with a rest between. CSS pace per 100 m is (400 time − 200 time) ÷ 2.'))),
      bike,
      h('section', { class: 'card' },
        h('p', { class: 'legname' }, 'Run'),
        mode === 'hr' ? bound('fitness.runLthr', 'num', { label: 'Run threshold heart rate', unit: 'bpm' }) : null,
        bound('fitness.runThreshold', 'clock', { label: 'Run threshold', unit: '/km', placeholder: '4:50' }),
        h('details', { class: 'test' }, h('summary', null, 'How to test it'),
          h('p', { class: 'help' }, 'Run 30 minutes solo as hard as you can hold evenly. Your average pace for the last 20 minutes is your threshold pace. A recent 10 km race pace is close enough.'))),
      h('section', { class: 'card' },
        bound('details.weight', 'num', { label: 'Body weight', unit: 'kg' }),
        // Weight is used only to turn a power target into a bike time (pace.js, bikeSpeed). The nutrition plan
        // never reads it, so this line must not say it sets fluid or sodium. The owner's wording.
        h('p', { class: 'help' }, 'Turns your power into a bike time. It does not change your nutrition plan.')),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn', onclick: next('pacing/2', checkFitness) }, 'Next: course and heat'),
        hasPlan(S.race) ? backToCard(checkFitness) : null,
        quietLink('#/setup/1', 'Back: choose a race')));
  }

  function checkFitness() {
    var e = {};
    var map = { css: 'fitness.css', ftp: 'fitness.ftp', runThreshold: 'fitness.runThreshold', bikeLthr: 'fitness.bikeLthr', runLthr: 'fitness.runLthr', steadySpeed: 'fitness.steadySpeed', weight: 'details.weight' };
    var msgs = {};
    RD.pace.validate(paceInput()).forEach(function (x) { msgs[x.field] = x.message; if (map[x.field]) e[map[x.field]] = x.message; });
    Object.keys(map).forEach(function (k) {
      if (!unreadable(map[k])) return;
      // The swim and run pace fields are times: say what to type. A weight we can't read gets the weight message,
      // which pace.js owns. The rest are plain numbers.
      e[map[k]] = k === 'css' || k === 'runThreshold' ? T.unreadableTimeMessage(raw[map[k]], 'clock')
        : k === 'weight' && msgs.weight ? msgs.weight : 'That doesn’t look right. Check the format.';
    });
    return e;
  }

  // ---------- step 2, part 2 (course and heat) ----------

  function pacingCourse(r) {
    return h('div', { class: 'stack' },
      title('Course and heat', 'Hills change your bike target. Heat changes your run and your nutrition.'),
      h('section', { class: 'card' },
        h('p', { class: 'legname' }, 'Bike course'),
        RD.ui.choice(COURSE, r.course, function (v) { set('race.course', v); refresh(); }, 'opt', 'Bike course'),
        h('p', { class: 'help' }, 'Not sure? The race manual shows the elevation. Under 500 m of climbing over 90 km is flat; over 1,000 m is hilly.')),
      h('section', { class: 'card' },
        h('p', { class: 'legname' }, 'Forecast heat on race day'),
        RD.ui.choice(HEAT, r.heat, function (v) { set('race.heat', v); refresh(); }, 'opt', 'Forecast heat'),
        h('p', { class: 'help' }, 'Check it again in race week. You can change it any time.')),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn', onclick: next('pacing/3') }, 'Next: your targets'),
        hasPlan(r) ? backToCard() : null,
        quietLink('#/pacing/1', 'Back: your fitness')));
  }

  // ---------- step 2, part 3 (your targets) ----------

  function targetsBlock(p) {
    var bikeT;
    var bikeSub = null;
    if (p.bike.watts) bikeT = range(p.bike.watts[0], p.bike.watts[1]) + ' W';
    else if (p.bike.hr) { bikeT = range(p.bike.hr[0], p.bike.hr[1]) + ' bpm'; bikeSub = p.bike.effort; }
    else bikeT = p.bike.effort;
    var runSub = p.run.hr ? range(p.run.hr[0], p.run.hr[1]) + ' bpm' : p.mode === 'effort' ? p.run.effort : null;
    function leg(name, t, sub, time) {
      return h('div', { class: 'leg' }, h('span', { class: 'n' }, name), h('span', { class: 't' }, t, sub ? h('small', null, sub) : null), h('span', { class: 's' }, time));
    }
    return h('section', { class: 'targets', 'aria-label': 'Pace targets' },
      leg('Swim', pace(p.swim.pace) + ' /100m', null, hm(p.swim.minutes)),
      leg('Bike', bikeT, bikeSub, hm(p.bike.minutes)),
      leg('Run', pace(p.run.pace) + ' /km', runSub, hm(p.run.minutes)),
      // Each changeover on its own row (RD-031). A plan saved before T1 and T2 were split shows them together.
      p.t1 ? leg('T1', 'Swim to bike', p.t1Own ? 'Your time' : 'Our guide', hm(p.t1)) : leg('Changes', 'T1 and T2', null, hm(p.transitions)),
      p.t2 ? leg('T2', 'Bike to run', p.t2Own ? 'Your time' : 'Our guide', hm(p.t2)) : null,
      h('div', { class: 'finish' }, h('span', { class: 'k' }, 'FINISH'), h('span', { class: 'v' }, hm(p.finish))));
  }

  // The line that says targets were saved. It shows on step 3 the first time round (see render).
  var savedNote = false;
  function statusLine(text) {
    return h('div', { class: 'info', role: 'status', style: 'background:var(--go-bg);color:var(--go);font-weight:700' }, text);
  }

  // Says every pacing target is an estimate (RD-048, criterion 39(d)): part 3 and the race card. The PDF reads the same words
  // from card.js. A Sprint or Ironman adds the line about limited estimates.
  function provisionalNote(distance) {
    var more = RD.pace.limitedNote(distance);
    // One inner div, as capNote has: .info lays its children in a row, so two paragraphs would sit side by side.
    return h('div', { class: 'info warn', role: 'note' },
      h('div', null,
        h('p', null, h('b', null, RD.pace.PROVISIONAL_NOTE)),
        more ? h('p', null, more) : null));
  }
  function pacingTargets(r) {
    var p = RD.pace.planPace(paceInput());
    if (!p.ok) {
      return h('div', { class: 'stack' },
        title('A number is missing', 'We need these before we can set your targets.'),
        h('div', { class: 'info warn', role: 'alert' }, h('ul', null, p.errors.map(function (e) { return h('li', null, e.message); }))),
        h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#/pacing/1' }, 'Fix my numbers'), quietLink('#/pacing/2', 'Back: course and heat')));
    }
    // The changeover fields show their message as soon as an entry can't be used. The plan above uses our guide
    // for that changeover until it can, and Save waits for it.
    ['race.t1', 'race.t2'].forEach(function (path) { var m = changeoverError(path); if (m) errors[path] = m; else delete errors[path]; });
    var guide = RD.pace.T1[r.distance] ? r.distance : '70.3';
    return h('div', { class: 'stack' },
      title('Your pace targets', 'Hold these and you finish strong. Each is a range, not one number.'),
      provisionalNote(r.distance),
      targetsBlock(p),
      h('section', { class: 'card' },
        h('p', { class: 'label' }, 'Your changeovers'),
        h('div', { class: 'two' },
          bound('race.t1', 'num', { label: 'T1, swim to bike', unit: 'min', placeholder: range(RD.pace.T1[guide][0], RD.pace.T1[guide][1]), live: refreshLater }),
          bound('race.t2', 'num', { label: 'T2, bike to run', unit: 'min', placeholder: range(RD.pace.T2[guide][0], RD.pace.T2[guide][1]), live: refreshLater })),
        h('p', { class: 'help' }, 'Our guide: T1 ' + range(RD.pace.T1[guide][0], RD.pace.T1[guide][1]) + ' min, T2 ' + range(RD.pace.T2[guide][0], RD.pace.T2[guide][1]) +
          ' min. Type your own in whole minutes, or leave a box blank to use our guide. Your finish updates and the legs still add up to it.')),
      p.warnings.length ? h('div', { class: 'info warn' }, h('ul', null, p.warnings.map(function (w) { return h('li', null, w); }))) : null,
      h('details', { class: 'why', open: true },
        h('summary', null, 'How we got these'),
        h('ul', null, p.why.map(function (w) { return h('li', null, h('b', null, w.leg + ': '), w.text); }))),
      h('p', { class: 'small' }, 'Typical ranges, not yet checked against current sources. Not medical advice.'),
      h('div', { class: 'actions' },
        h('button', {
          type: 'button', class: 'btn', onclick: function () {
            if (!passes(function () {
              var e = {};
              ['race.t1', 'race.t2'].forEach(function (path) { var m = changeoverError(path); if (m) e[path] = m; });
              return e;
            })) return;
            var first = !r.pace && !r.fuel;
            savePace(r, p);
            // The first time through, step 3 follows, and says the targets were saved. After that, back to the card.
            if (first) savedNote = 'pending';
            go(first ? 'fuel' : 'card');
          }
        }, 'Save to my race card'),
        quietLink('#/pacing/2', 'Back: course and heat')));
  }

  // ---------- step 4: the race card ----------

  function raceCard() {
    var r = S.race;
    if (!r) return home();
    if (r.pace && r.fuel && r.fuel.ok !== false) RD.stats.card(r.distance); // a race card with a complete plan (counted once a page load)
    // The yellow action is the next step until pace and nutrition are both saved. Then it is the email button (one yellow a screen).
    var nextAction = !r.pace ? h('a', { class: 'btn', href: '#/pacing/1' }, 'Choose pacing')
      : !r.fuel ? h('a', { class: 'btn', href: '#/fuel' }, 'Review nutrition') : null;
    return h('div', { class: 'app' },
      topBar(wordmark(), planButton('card')),
      planPanel('card'),
      statusRow('card'),
      cardBody(r),
      emailBlock(r),
      packBlock(r),
      nextAction,
      note('Typical ranges, not medical advice.'),
      note(RD.fuel.ADVICE_NOTE));
  }

  // ---------- the Race Weekend Operations Pack (criterion 36) ----------

  // A plain link to the owner's Gumroad page for a paid template. Not a request: the app sends nothing when it is
  // tapped, and the content policy is unchanged. It is the app's one link to another site. Shown on the race card
  // once pace and nutrition are saved, on every host. It is outlined, never yellow: the email button is the one
  // yellow action (criterion 29). No count is kept for it.
  var PACK_URL = 'https://jthoyer.gumroad.com/l/RaceWeekend';
  function packBlock(r) {
    if (!r.pace || !r.fuel || r.fuel.ok === false) return null;
    return h('section', { class: 'card pack', 'aria-labelledby': 'pack-h' },
      h('h2', { class: 'legname', id: 'pack-h' }, 'Racing away from home?'),
      h('p', { class: 'help' }, 'The Race Weekend Operations Pack is a template for your race-week itinerary, check-in and packing. It is a paid download, sold on Gumroad. It is not part of this app.'),
      h('a', { class: 'btn ghost', href: PACK_URL + '?ref=app-card', target: '_blank', rel: 'noopener' },
        'See the pack on Gumroad', h('span', { class: 'sr-only' }, ' (opens in a new tab)')));
  }

  // ---------- email the race card (RD-039) ----------

  // The wording is the spec's (criterion 29). "Delivered" is never claimed: the mail service has taken it, no more.
  var MAIL_TEXT = {
    hint: 'We use this address once, to send this card. We don\'t keep it.',
    bad: 'Type one email address, such as sam@example.test.',
    stale: 'Your nutrition plan is out of date. The emailed card will say so. Update it on step 3 first.',
    sent: 'Sent. It should arrive in a few minutes. Check your junk folder if not.',
    refused: 'That address didn\'t work. Check it and try again.',
    later: 'Email isn\'t working right now. Your plan is saved on this device.'
  };
  var MAIL_TIMEOUT_MS = 15000;
  function blankMail() { return { value: '', busy: false, error: '', result: '', kind: '', refocus: false }; }

  // Only when pace and nutrition are both saved and the nutrition plan worked. Its button is the one yellow action.
  function emailBlock(r) {
    if (!RD.card.canEmailHere(root.location && root.location.hostname)) return null; // no function here, and the address would go to GitHub
    if (!r.pace || !r.fuel || r.fuel.ok === false) return null;
    var input = h('input', {
      id: 'f-mail', name: 'email', type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false',
      value: mail.value, 'aria-describedby': 'mail-hint',
      oninput: function (e) {
        mail.value = e.target.value;
        if (mail.error) { mail.error = ''; paintMail(); }
      }
    });
    var err = h('p', { class: 'error', id: 'mail-err', role: 'alert' });
    var btn = h('button', { type: 'button', class: 'btn', onclick: sendCard }, 'Email my race card');
    var status = h('p', { class: 'mailnote', role: 'status' });
    mailEls = { input: input, err: err, btn: btn, status: status };
    paintMailInto(mailEls);
    return h('section', { class: 'card mail' },
      h('div', { class: 'row-wrap' }, h('label', { class: 'field', for: 'f-mail' }, 'Email me this race card', input), err),
      h('p', { class: 'help', id: 'mail-hint' }, MAIL_TEXT.hint),
      fuelStale(r) ? h('p', { class: 'notice warn', role: 'status' }, MAIL_TEXT.stale) : null,
      btn,
      status);
  }

  // Shows the state in `mail` on the live elements, if the card is still on screen. Text goes in as text.
  function paintMail() {
    if (mailEls && mailEls.input.isConnected) paintMailInto(mailEls);
  }
  function paintMailInto(m) {
    // Each is set only when it changed: a live region announces every write, even one that says the same thing.
    m.err.hidden = !mail.error;
    if (m.err.textContent !== mail.error) m.err.textContent = mail.error;
    if (mail.error) { m.input.setAttribute('aria-invalid', 'true'); m.input.setAttribute('aria-describedby', 'mail-err mail-hint'); }
    else { m.input.removeAttribute('aria-invalid'); m.input.setAttribute('aria-describedby', 'mail-hint'); }
    m.btn.disabled = mail.busy;
    var label = mail.busy ? 'Sending...' : 'Email my race card';
    if (m.btn.textContent !== label) m.btn.textContent = label;
    if (m.status.textContent !== mail.result) m.status.textContent = mail.result;
    m.status.className = 'mailnote' + (mail.kind ? ' ' + mail.kind : '');
  }

  // kind: 'sent', 'refused' or 'later'. Every way out of a send comes here, so every one leaves a message.
  function mailDone(kind) {
    mail.busy = false;
    if (kind === 'sent' && S.race) RD.stats.emailed(S.race.distance);
    mail.kind = kind === 'sent' ? 'ok' : 'bad';
    mail.result = MAIL_TEXT[kind];
    paintMail();
    if (mail.refocus && mailEls && mailEls.btn.isConnected) mailEls.btn.focus(); // a disabled button drops focus
    mail.refocus = false;
  }

  function sendCard() {
    if (mail.busy) return; // a double tap sends once
    var to = RD.card.normaliseEmail(mail.value);
    if (!to) {
      mail.error = MAIL_TEXT.bad;
      mail.result = '';
      mail.kind = '';
      paintMail();
      if (mailEls) mailEls.input.focus();
      return;
    }
    mail.busy = true; // before anything else, so a second tap in the same moment is ignored
    mail.error = '';
    mail.result = '';
    mail.kind = '';
    mail.refocus = !!mailEls && document.activeElement === mailEls.btn;
    paintMail();
    // The PDF is made now, from the plan as saved now, never from what was on screen when the card opened.
    var r = S.race;
    var pdf;
    try {
      if (!r || !r.pace || !r.fuel || r.fuel.ok === false) throw new Error('no finished plan');
      var sheet = RD.card.sheet({ race: r, pace: r.pace, fuel: r.fuel, fuelStale: fuelStale(r) });
      pdf = RD.card.toBase64(RD.card.drawPdf(root.jspdf.jsPDF, sheet));
    } catch (err) {
      console.warn('TRI Momentum: could not make the PDF.', err && err.message);
      return mailDone('later');
    }
    if (root.navigator && root.navigator.onLine === false) return mailDone('later');
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, MAIL_TIMEOUT_MS);
    fetch('/api/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: to, pdf: pdf }),
      signal: ctl.signal, cache: 'no-store', credentials: 'omit'
    }).then(function (res) {
      // Only a JSON reply with the function's own words counts. A static host's 404 page, or any other reply, is "later".
      return res.json().then(function (j) { return { status: res.status, result: j && j.result }; }, function () { return { status: res.status, result: null }; });
    }).then(function (o) {
      clearTimeout(timer);
      mailDone(o.status === 200 && o.result === 'sent' ? 'sent' : o.status === 400 && o.result === 'refused' ? 'refused' : 'later');
    }, function (err) {
      clearTimeout(timer);
      console.warn('TRI Momentum: the email request failed.', err && err.name);
      mailDone('later');
    });
  }

  function cardBody(r) {
    var p = r.pace;
    var f = r.fuel;
    var paceSec;
    if (p) {
      var bikeStat = p.bike.watts ? [range(p.bike.watts[0], p.bike.watts[1]), 'watts'] : p.bike.hr ? [range(p.bike.hr[0], p.bike.hr[1]), 'bpm'] : ['Effort', p.bike.effort.split(':')[0]];
      paceSec = h('section', { class: 'sec' },
        h('div', { class: 'sechead' }, h('p', { class: 'label' }, 'Pacing'), h('a', { href: pacingHref(r) }, 'Step 2')),
        paceStale(r) ? h('p', { class: 'notice warn', role: 'status' }, 'Your numbers changed since these targets. Open Pacing to update them.') : null,
        h('div', { class: 'stats' },
          stat('Swim', pace(p.swim.pace), '/100m'),
          stat('Bike', bikeStat[0], bikeStat[1]),
          stat('Run', pace(p.run.pace), '/km')),
        h('p', null, 'Finish ', h('b', null, hm(p.finish))),
        provisionalNote(r.distance),
        // The changeovers the finish includes: the athlete's own, or our guide (RD-031).
        p.t1 && p.t2 ? h('p', { class: 'small' }, 'Changeovers: T1 ' + hm(p.t1) + ' · T2 ' + hm(p.t2)) : null);
    } else {
      paceSec = h('section', { class: 'sec' },
        h('div', { class: 'sechead' }, h('p', { class: 'label' }, 'Pacing'), h('a', { href: '#/pacing/1' }, 'Step 2')),
        h('p', { class: 'small' }, 'Targets for each leg and a finish range.'));
    }
    var nutSec;
    if (f) {
      nutSec = h('section', { class: 'sec' },
        h('div', { class: 'sechead' }, h('p', { class: 'label' }, 'Nutrition'), h('a', { href: '#/fuel' }, 'Step 3')),
        // Both can show at once: the sweat line never hides the out-of-date notice.
        fuelStale(r) ? h('p', { class: 'notice warn', role: 'status' }, fuelBeforeServings(r) ? 'This plan was made before you could pick drink servings. Open Nutrition to update it.' : 'Your splits, details or products changed since this plan. Open Nutrition to update it.') : null,
        ownSweatBad() ? h('p', { class: 'notice warn', role: 'status' }, 'Add your sweat rate on ', h('a', { href: '#/fuel' }, 'step 3'), ', or use a typical value.') : null,
        legCard('Bike', f, 'bike'),
        legCard('Run', f, 'run'),
        clockNote(f),
        h('p', { class: 'small' }, h('a', { href: '#/fuel' }, 'Change gel times')));
    } else {
      nutSec = h('section', { class: 'sec' },
        h('div', { class: 'sechead' }, h('p', { class: 'label' }, 'Nutrition'), h('a', { href: '#/fuel' }, 'Step 3')),
        p && r.splits ? h('p', null, 'Uses your splits: bike about ' + T.fmtHM(r.splits.bike) + ', run about ' + T.fmtHM(r.splits.run) + '.') : h('p', { class: 'small' }, 'Carbs and gel times per leg.'));
    }
    return h('article', { class: 'racecard' }, heroBand(r), paceSec, nutSec);
  }

  // The edit state of the race header, shared by the race card band and the race strip (RD-041): which panel is open,
  // the Edit race and Edit taper buttons, the panel, and Done. One implementation, so the two cannot drift apart.
  // prefix ('card' or 'strip') keeps their ids apart; chevrons adds the strip's arrow to each button.
  function raceEditor(r, prefix, chevrons) {
    var days = T.daysUntil(r.date);
    var tp = taperInfo(r);
    var canTaper = !!tp && isNum(days) && days >= 0; // no taper to edit without a date, or after race day
    var open = cardEdit === 'taper' && !canTaper ? null : cardEdit;
    function toggle(which) {
      return function () {
        cardEdit = open === which ? null : which;
        delete errors['race.taperDate'];
        delete raw['race.taperDate'];
        refresh();
        var target = cardEdit === 'race' ? document.getElementById('f-race-name') : cardEdit === 'taper' ? document.getElementById(prefix + '-panel') : null;
        if (target) target.focus();
      };
    }
    function done() {
      // Step 1 does the same: a race left without a name is called "My race".
      if (!r.name) set('race.name', 'My race');
      cardEdit = null;
      delete errors['race.taperDate'];
      delete raw['race.taperDate'];
      refresh();
      var back = document.getElementById(prefix + '-edit-' + open);
      if (back) back.focus();
    }
    function panel(label, kids) {
      return h('div', { class: 'panel', id: prefix + '-panel', role: 'group', 'aria-label': label, tabindex: '-1' },
        kids, h('button', { type: 'button', class: 'btn second', onclick: done }, 'Done'));
    }
    return {
      days: days, tp: tp, canTaper: canTaper, open: open, panel: panel,
      button: function (which, label) {
        var on = open === which;
        return h('button', { type: 'button', class: 'editbtn', id: prefix + '-edit-' + which, 'aria-expanded': String(on), onclick: toggle(which) },
          label, chevrons ? svg(on ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6', 14) : null);
      },
      // The Edit race panel: the same two fields as step 1.
      racePanel: function () {
        return panel('Edit race', [
          bound('race.name', 'text', { label: 'Race name', placeholder: 'For example, Spring 70.3', live: refresh }),
          bound('race.date', 'text', { label: 'Race date', type: 'date', live: refresh }),
          hasRealDate(r) ? null : h('p', { class: 'help' }, 'Tap the date to choose it.')]);
      }
    };
  }

  // The race card header: race name and date, the countdown and the taper in one band. "Edit race" and "Edit taper"
  // open a panel in the band, so nobody leaves the card. Details save as they are typed, so the panel has Done, not Save.
  // The countdown stays in view and moves as the date or the taper changes.
  function heroBand(r) {
    var d = T.addDays(r.date, 0);
    var ed = raceEditor(r, 'card', false);
    var days = ed.days;
    var tp = ed.tp;
    var canTaper = ed.canTaper;
    var open = ed.open;
    var summary = h('div', { class: 'who' },
      h('div', { class: 'date' },
        h('strong', null, d ? String(d.getDate()) : '–'),
        h('span', null, d ? d.toLocaleDateString('en-AU', { month: 'short' }).toUpperCase() : '')),
      h('div', { style: 'flex:1;min-width:0' },
        h('h1', { tabindex: '-1' }, raceTitle(r)),
        d ? h('p', { class: 'bt' }, longDate(r.date)) : null));
    var count = daysText(days);
    return h('div', { class: 'band' },
      h('div', { class: 'toprow' },
        h('p', { class: 'k' }, 'YOUR RACE'),
        ed.button('race', 'Edit race')),
      open === 'race' ? null : summary,
      open === 'race' ? ed.racePanel() : null,
      count || (tp && tp.short) ? h('div', { class: 'rule' }) : null,
      h('div', { class: 'count' },
        count ? h('p', { class: 'v' }, count) : null,
        tp && tp.short || canTaper ? h('div', { class: 'taper' },
          tp && tp.short ? h('p', { class: 'bt' }, tp.short) : null,
          canTaper ? ed.button('taper', 'Edit taper') : null) : null),
      open === 'taper' ? ed.panel('Edit taper', taperControls(r, tp)) : null);
  }

  // The race strip (RD-041): the same ink band, closed, under the status row on pacing parts 1 to 3 and on step 3. It shows
  // wherever the status row does (a race exists). Line 1 is the race and its date, line 2 the countdown and the taper. The
  // panels are the race card header's own, from raceEditor. It scrolls with the page, like the status row.
  // There is no heading in it: the page's own h1 keeps the focus on arrival.
  function raceStrip() {
    var r = S.race;
    if (!r) return null;
    var ed = raceEditor(r, 'strip', true);
    var d = T.addDays(r.date, 0);
    var hasDate = isNum(ed.days) && !!d; // a blank or unreadable date has no countdown, and is never read as 0
    var tp = ed.tp;
    return h('div', { class: 'band strip', role: 'group', 'aria-label': 'Your race' },
      h('div', { class: 'toprow' },
        h('p', { class: 'rn' }, h('span', { class: 'rname' }, raceTitle(r)), ' ', h('span', { class: 'bt' }, hasDate ? shortDate(d) : 'No date yet')),
        ed.button('race', 'Edit race')),
      hasDate ? h('div', { class: 'rule' }) : null,
      hasDate ? h('div', { class: 'count' },
        h('p', { class: 'v' }, daysText(ed.days)),
        tp && tp.short || ed.canTaper ? h('div', { class: 'taper' },
          tp && tp.short ? h('p', { class: 'bt' }, tp.short) : null,
          ed.canTaper ? ed.button('taper', 'Edit taper') : null) : null) : null,
      ed.open === 'race' ? ed.racePanel() : null,
      ed.open === 'taper' ? ed.panel('Edit taper', taperControls(r, tp)) : null);
  }

  // The pace behind one leg of the pace plan, in the middle of its range: "~1:45 /100m", "~34 km/h", "~4:50 /km" (RD-030).
  // Falls back to 'h:mm' when the plan holds no readable pace, so a blank is never shown as zero.
  function legPace(r, leg) {
    function isPos(v) { return typeof v === 'number' && isFinite(v) && v > 0; }
    var p = r && r.pace && r.pace[leg];
    if (leg === 'bike') {
      var km = RD.pace.LEGS[r && r.distance] && RD.pace.LEGS[r.distance].bike;
      var min = r && r.splits && r.splits.bike;
      return isPos(km) && isPos(min) ? '~' + Math.round(km / (min / 60)) + ' km/h' : 'h:mm';
    }
    var pace = p && p.pace;
    if (!pace || !isPos(pace[0]) || !isPos(pace[1])) return 'h:mm';
    return '~' + T.fmtPace((pace[0] + pace[1]) / 2) + (leg === 'swim' ? ' /100m' : ' /km');
  }
  function stat(name, value, unit) {
    return h('div', { class: 'stat' }, h('span', null, name), h('b', null, value), h('span', null, unit));
  }
  // The gel or chew and the drink a plan was made with, by the names the person chose or typed.
  // The plan holds them (carry.gelName, carry.drink). A null drink means water only.
  // Both read through plainName, so a plan saved before the " (typical)" tag was dropped shows the plain name.
  function gelName(f) { return RD.fuel.plainName(f.carry && f.carry.gelName) || 'gel or chews'; }
  function drinkName(f) { return f.carry && f.carry.drink ? RD.fuel.plainName(f.carry.drink) : null; }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  // The drink servings an hour on the bike, as words. A plan saved before the servings existed holds no figure, so it
  // shows the drink's name alone and never a made-up count (RD-005).
  function servingsText(n) { return n + (n === 1 ? ' serving' : ' servings'); }
  function drinkLine(f) {
    var dn = drinkName(f);
    if (!dn) return '';
    var n = f.bike.drinkServings;
    if (!isNum(n)) return 'Drink: ' + dn;
    return n > 0 ? 'Drink: ' + servingsText(n) + ' of ' + dn + ' an hour' : 'Drink: none planned';
  }
  var THIRST_LINE = 'Drink to thirst. Do not drink more than thirst asks for.';
  // One leg of the nutrition plan as a card (step 3 and the race card): the leg and its carbs an hour, the drink line on
  // the bike, then each gel as a row with its time first and large and its km on the right (RD-025), then the thirst line
  // and the sodium on the product labels. The words match the old plan rows.
  function legCard(name, f, leg) {
    var L = f[leg];
    var gel = cap(gelName(f));
    var kids = [h('header', null, h('h3', null, name), h('span', { class: 'badge' }, L.carbsPerHour + ' g/hr'))];
    function line(text) { kids.push(h('p', { class: 'tlline' }, text)); }
    if (leg === 'bike' && drinkLine(f)) line(drinkLine(f));
    if (L.gels) {
      L.gelTimes.forEach(function (t) {
        var k = kmOf(f, leg, t);
        kids.push(h('div', { class: 'tlrow' }, h('b', null, T.fmtHM(t)), h('span', null, gel), k ? h('span', { class: 'km' }, k) : null));
      });
    } else {
      line(leg === 'bike' ? (f.bike.drinkServings > 0 ? 'No gels needed: the drink covers it' : 'No gels planned at your carb limit.') : 'No gels needed; sports drink at aid stations if you want it.');
    }
    if (leg === 'run') line('Water at each aid station');
    line(THIRST_LINE);
    // Sodium on the labels of the products in the plan: product information, not a target (RD-005).
    if (isNum(L.sodiumFromProducts) && L.sodiumFromProducts > 0) line('Sodium on your product labels: about ' + L.sodiumFromProducts + ' mg an hour. This is product information, not a target.');
    return h('div', { class: 'tl' }, kids);
  }
  // One go-by-the-clock note for the whole plan, whenever any km shows. The text is KM_NOTE in pace.js. Its first
  // sentence is set in bold, taken from that text and never retyped here.
  function clockNote(f) {
    if (!showsKm(f, 'bike') && !showsKm(f, 'run')) return null;
    var n = RD.pace.KM_NOTE;
    var cut = n.indexOf('. ') + 1;
    return h('p', { class: 'notice go' }, cut > 0 ? [h('b', null, n.slice(0, cut)), n.slice(cut)] : n);
  }

  // ---------- nutrition data ----------

  // null means "never edited": use the generic starter products. An empty list means the athlete removed them all.
  function productList() {
    if (!Array.isArray(S.products)) return RD.fuel.DEFAULT_PRODUCTS.map(function (p) { return Object.assign({}, p); });
    return S.products;
  }
  // Look a product up in the right list only: a product whose type changed to Drink is no longer a gel.
  function findIn(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // Everything the fuel plan depends on, read from the store. The fuel step plans from it, and the
  // card compares it with what a saved plan was made from, to say when the plan is out of date.
  function pickedCarbs(v) { return typeof v === 'number' && isFinite(v) && v > 0; }
  function fuelInput() {
    var r = S.race;
    var solo = !r;
    var ctx = solo ? S.solo || {} : r;
    var fromPlan = !solo && !!r.splits && !r.splitsByHand;
    var hand = solo ? S.solo || {} : r.splitsByHand ? { bikeMin: r.splitsByHand.bike, runMin: r.splitsByHand.run } : {};
    var list = productList();
    var gels = list.filter(function (p) { return p.kind !== 'drink'; });
    var drinks = list.filter(function (p) { return p.kind === 'drink'; });
    var gel = findIn(gels, S.choice.gel) || gels[0] || null;
    var drink = S.choice.drink === 'none' ? null : findIn(drinks, S.choice.drink) || drinks[0] || null;
    // The carbs picked on the fuel step replace the product's own figure. The name and sodium stay the product's (RD-009).
    // A blank or unreadable pick is ignored, never read as 0.
    if (gel && pickedCarbs(S.choice.gelCarbs)) gel = Object.assign({}, gel, { carbs: S.choice.gelCarbs });
    if (drink && pickedCarbs(S.choice.drinkCarbs)) drink = Object.assign({}, drink, { carbs: S.choice.drinkCarbs });
    // The carb type (RD-005) joins the input only when it is 'multi' or 'single'. 'Unknown' is left out, the same as a product
    // saved before the field existed, so a plan saved earlier is not called out of date for the new field alone. A plan the
    // mix gate would now change is caught by fuelStale() instead, which compares the saved bike target with a fresh one.
    function typed(p) {
      if (!p) return p;
      var q = Object.assign({}, p);
      delete q.carbType;
      var t = RD.fuel.carbTypeOf(p);
      if (t !== 'unknown') q.carbType = t;
      return q;
    }
    gel = typed(gel);
    drink = typed(drink);
    var d = S.details;
    var input = {
      distance: ctx.distance,
      bikeMin: fromPlan ? r.splits.bike : hand.bikeMin != null ? hand.bikeMin : null,
      runMin: fromPlan ? r.splits.run : hand.runMin != null ? hand.runMin : null,
      heat: ctx.heat, gut: d.gut, sweat: d.sweatTypical || d.sweat == null ? null : d.sweat, gel: gel, drink: drink
    };
    // The athlete's own gel times (RD-031). Added only when some are set, so a plan saved before this existed
    // is not called out of date for that alone. A time typed but unreadable goes in as blank, never as zero.
    var tm = S.choice.timing || {};
    function own(leg) {
      var t = tm[leg] || {};
      var first = unreadable('choice.timing.' + leg + '.first') ? null : t.first;
      var every = unreadable('choice.timing.' + leg + '.every') ? null : t.every;
      return { first: first == null ? null : first, every: every == null ? null : every };
    }
    // The drink servings an hour (RD-005) join the input only when picked, so the key alone never calls an older plan out
    // of date. An older plan with a drink is caught by fuelBeforeServings() instead. A blank pick is "not picked", never zero.
    if (drink && isNum(S.choice.drinkServings)) input.drinkServings = S.choice.drinkServings;
    var ownBike = own('bike');
    var ownRun = own('run');
    if (RD.fuel.hasTiming(ownBike) || RD.fuel.hasTiming(ownRun)) input.timing = { bike: ownBike, run: ownRun };
    return { fromPlan: fromPlan, gels: gels, drinks: drinks, input: input };
  }
  function inputKey(input) { return JSON.stringify(input); }
  // An own sweat rate (typical not chosen) that is blank, unreadable or out of range. fuelInput() reads a blank own rate
  // as "typical", so on its own it would swap the typical rate in without a word. The plan refuses it instead (fuelStep).
  function ownSweatBad() {
    var d = S.details;
    if (d.sweatTypical) return false;
    // An unreadable entry is stored as null, so !isNum covers it too.
    return !isNum(d.sweat) || fuelFieldBad('sweat');
  }
  // The input is checked by fuel.js, so the limits stay there. fuelMessage() is fuel.js's own message for a field.
  function fuelFieldBad(field) { return RD.fuel.validate(fuelInput().input).some(function (e) { return e.field === field; }); }
  function fuelMessage(field) {
    var bad = Object.assign({}, fuelInput().input);
    bad[field] = NaN;
    var e = RD.fuel.validate(bad).filter(function (x) { return x.field === field; })[0];
    return e ? e.message : '';
  }
  // Only the input key says a plan is out of date, so a save from before this change is never called out of date by it.
  // A bad own sweat rate is said beside it, never instead of it (SWEAT_NEEDED), and step 3 refuses to re-plan until it is fixed.
  // A saved plan is out of date when what it was made from changed, or when the carb mix gate (RD-005) would now give a
  // different bike target: a plan saved at 90 g/h before the gate, with no confirmed mix, is not safe to carry off the phone.
  // A plan with a drink saved before the athlete could pick drink servings (RD-005, owner decision 4 Dec 2026) is out of
  // date: its gel times were worked out from the old fluid share, so they no longer match what step 3 plans. A plan with
  // no drink, or one saved with servings (a number, 0 included), is not called out of date by this.
  function fuelBeforeServings(r) {
    var b = r && r.fuel && r.fuel.bike;
    if (!b) return false;
    // carry.drink, not bike.drink: a plan saved before RD-005 holds bike.drink 'water' when it had no drink.
    var hadDrink = !!(r.fuel.carry && r.fuel.carry.drink);
    return hadDrink && !isNum(b.drinkServings);
  }
  function fuelStale(r) {
    if (!r || !r.fuel) return false;
    if (fuelBeforeServings(r)) return true;
    var input = fuelInput().input;
    if (r.fuel.inputKey !== inputKey(input)) return true;
    var fresh = RD.fuel.planFuel(input);
    var saved = r.fuel.bike && r.fuel.bike.target;
    return !!(fresh.ok && typeof saved === 'number' && isFinite(saved) && fresh.bike.target !== saved);
  }

  // ---------- step 3: review nutrition ----------

  function fuelStep() {
    var r = S.race;
    var solo = !r;
    if (solo && !S.solo) { S.solo = { distance: '70.3', bikeMin: null, runMin: null, heat: 'warm' }; commit(); }
    var ctx = solo ? S.solo : r;
    var base = solo ? 'solo' : 'race';
    var fi = fuelInput();
    var fromPlan = fi.fromPlan;
    var gels = fi.gels;
    var drinks = fi.drinks;
    var input = fi.input;
    var gel = input.gel;
    var drink = input.drink;
    var d = S.details;
    var plan = RD.fuel.planFuel(input);
    // An own sweat rate that is blank or unreadable is read by fuelInput() as "typical". Here it is refused instead,
    // so it is never quietly swapped for the typical rate. No plan is made, and none can be saved, until it is fixed.
    if (ownSweatBad() && (plan.ok || !plan.errors.some(function (e) { return e.field === 'sweat'; }))) {
      plan = { ok: false, errors: (plan.ok ? [] : plan.errors).concat([{ field: 'sweat', message: fuelMessage('sweat') }]) };
    }
    if (plan.ok) plan.inputKey = inputKey(input);

    // Splits: from the pacing, or typed in.
    var splitsBox;
    if (fromPlan) {
      splitsBox = h('section', { class: 'fromplan' },
        h('p', { class: 'label' }, 'From your pacing'),
        // The same tiles as the race card. The big time is the middle of each pace range, which is what the plan uses.
        // The small line is the pace it came from (RD-030).
        h('div', { class: 'stats' }, stat('Swim', T.fmtHM(r.splits.swim), legPace(r, 'swim')), stat('Bike', T.fmtHM(r.splits.bike), legPace(r, 'bike')), stat('Run', T.fmtHM(r.splits.run), legPace(r, 'run'))),
        h('p', { class: 'help' }, 'Times are h:mm. The big time is the middle of each range in your pacing, and the small line is its pace.'),
        h('button', {
          type: 'button', class: 'back', style: 'color:var(--link)', onclick: function () {
            r.splitsByHand = { bike: r.splits.bike, run: r.splits.run }; commit(); refresh();
          }
        }, 'Use different times'));
    } else {
      var timesPath = solo ? 'solo' : 'race.splitsByHand';
      if (!solo && !r.splitsByHand) { r.splitsByHand = { bike: null, run: null }; commit(); }
      splitsBox = h('section', { class: 'card' },
        solo ? h('div', null, h('p', { class: 'label' }, 'Distance'),
          RD.ui.choice(DISTANCE_CHOICES, S.solo.distance,
            function (v) { set('solo.distance', v); refresh(); }, 'pill', 'Distance')) : null,
        h('div', { class: 'two' },
          bound(solo ? 'solo.bikeMin' : timesPath + '.bike', 'hm', { label: 'Bike time', placeholder: '2:45', live: refreshLater }),
          bound(solo ? 'solo.runMin' : timesPath + '.run', 'hm', { label: 'Run time', placeholder: '1:55', live: refreshLater })),
        h('p', { class: 'help' }, 'Type h:mm.' + (!solo && r.splits ? '' : ' Your pacing fills these in for you.')),
        !solo && r.splits ? h('button', { type: 'button', class: 'back', style: 'color:var(--link)', onclick: function () { r.splitsByHand = null; commit(); refresh(); } }, 'Use my pacing times') : null);
    }

    // Your gut and sweat. First time, or after Change, two questions. Later, a summary with a Change link.
    // The gut figure has no default: its field starts empty, and the plan waits until it reads. A blank is never zero
    // (isNum, not a truthiness test: 0 g/hr is a real figure).
    var gutBad = fuelFieldBad('gut');
    var sweatBad = ownSweatBad();
    if (gutBad || sweatBad) aboutShown = true;
    var heatKey = RD.fuel.TYPICAL_SWEAT[ctx.heat] ? ctx.heat : 'warm';
    var typicalText = 'Typical for ' + heatKey + ': ' + RD.fuel.TYPICAL_SWEAT[heatKey] + ' L/hr';
    var heatChoice = RD.ui.choice(HEAT.map(function (x) { return { value: x.value, label: x.label + ', ' + x.hint }; }), ctx.heat,
      function (v) { set(base + '.heat', v); refresh(); }, 'pill', 'Forecast heat');
    var gutSweat;
    if (aboutShown) {
      gutSweat = h('section', { class: 'card' },
        h('p', { class: 'label' }, 'Your gut and sweat'),
        h('p', { class: 'legname' }, 'Forecast heat'),
        heatChoice,
        bound('details.gut', 'num', {
          label: 'Carbs your gut handles', unit: 'g an hour', live: refreshLater,
          invalid: function () { return fuelFieldBad('gut') ? fuelMessage('gut') : ''; }
        }),
        h('div', { class: 'help' }, RD.fuel.GUT_EXPLAIN.map(function (t) { return h('p', null, t); })),
        h('p', { class: 'small' }, h('a', { href: 'guides/gut-carbs.html' }, 'How to find your number')),
        h('p', { class: 'legname' }, 'Sweat rate'),
        RD.ui.choice([{ value: true, label: typicalText }, { value: false, label: 'I know mine' }], !!d.sweatTypical,
          function (v) { set('details.sweatTypical', v); refresh(); }, 'pill', 'Sweat rate'),
        !d.sweatTypical ? bound('details.sweat', 'num', {
          label: 'Sweat rate', unit: 'L an hour', live: refreshLater,
          invalid: function () { return ownSweatBad() ? fuelMessage('sweat') : ''; }
        }) : null);
    } else {
      gutSweat = h('section', { class: 'card' },
        h('div', { class: 'sechead' },
          h('p', { class: 'label' }, 'Your gut and sweat'),
          h('a', {
            href: '#/fuel', onclick: function (e) {
              e.preventDefault(); aboutShown = true; refresh();
              var gut = document.getElementById('f-details-gut');
              if (gut) gut.focus();
            }
          }, 'Change')),
        h('div', { class: 'kv' }, h('span', null, 'Your gut handles'), h('span', null, h('b', null, d.gut + ' g/hr'))),
        h('div', { class: 'kv' }, h('span', null, 'Sweat rate'), h('span', null, d.sweatTypical ? typicalText : d.sweat + ' L/hr')),
        h('p', { class: 'legname' }, 'Forecast heat'),
        heatChoice);
    }

    // One card for the choice and what to pack. The carry list sits right under the choice that changes it.
    var starter = !Array.isArray(S.products);
    // One selector per product: the carbs in a gel, and the carbs in a serve of drink. The unit is in the label (RD-009).
    function carbPick(kind, label, product, key) {
      return h('label', { class: 'field' }, label,
        h('select', { onchange: function (e) { set('choice.' + key, e.target.value === '' ? null : Number(e.target.value)); refresh(); } },
          RD.fuel.pickOptions(kind, product.carbs).map(function (g) {
            return h('option', { value: String(g), selected: g === product.carbs ? 'selected' : null }, g + 'g');
          })));
    }
    var drinkSelect = null;
    if (drinks.length) {
      drinkSelect = h('label', { class: 'field' }, 'Bike drink, carbs per ' + (drink ? drink.serveMl : drinks[0].serveMl) + ' ml',
        h('select', { onchange: function (e) {
          if (e.target.value === 'none') set('choice.drink', 'none');
          else { set('choice.drink', drinks[0].id); set('choice.drinkCarbs', Number(e.target.value)); }
          refresh();
        } },
          RD.fuel.pickOptions('drink', drink ? drink.carbs : drinks[0].carbs).map(function (g) {
            return h('option', { value: String(g), selected: drink && g === drink.carbs ? 'selected' : null }, g + 'g');
          }),
          h('option', { value: 'none', selected: !drink ? 'selected' : null }, 'Water only')));
    }
    // How many servings of the drink an hour on the bike. The athlete picks it; the app works out no fluid amount (RD-005).
    // A strong drink is held to the carb limit by planning fewer servings, never by adding water.
    var servingsSelect = null;
    if (drink) {
      var chosenServ = isNum(S.choice.drinkServings) ? S.choice.drinkServings : RD.fuel.DRINK_SERVINGS.start;
      var servOpts = [];
      for (var sv = RD.fuel.DRINK_SERVINGS.min; sv <= RD.fuel.DRINK_SERVINGS.max + 1e-9; sv += RD.fuel.DRINK_SERVINGS.step) servOpts.push(sv);
      servingsSelect = h('label', { class: 'field' }, 'Bike drink servings an hour',
        h('select', { onchange: function (e) { set('choice.drinkServings', Number(e.target.value)); refresh(); } },
          servOpts.map(function (n) { return h('option', { value: String(n), selected: n === chosenServ ? 'selected' : null }, String(n)); })));
    }
    var productsBox = h('section', { class: 'card' },
      h('div', { class: 'sechead' }, h('p', { class: 'label' }, 'Your nutrition'), h('a', { href: '#/products' }, 'Edit my products')),
      h('div', { class: 'two' },
        gel ? carbPick('gel', 'Gel or chew, carbs per serve', gel, 'gelCarbs') : null,
        drinkSelect),
      servingsSelect,
      // Says what the choice does, right under the choice, with the carbs per serve the plan will use.
      h('p', { class: 'help' }, RD.fuel.describeProducts(gel, drink)),
      starter ? h('p', { class: 'help' }, 'These are generic starter products, not a brand. Add the ones you race with under Edit my products.') : null,
      plan.ok ? h('hr', { class: 'divider' }) : null,
      plan.ok ? carryList(plan) : null);

    var out;
    if (!plan.ok) {
      out = h('div', { class: 'info warn', role: 'status' },
        h('p', null, 'To see your plan:'),
        h('ul', null, plan.errors.map(function (e) { return h('li', null, e.message); })));
    } else {
      out = nutritionPlan(plan, gel);
    }

    var saveBtn = null;
    if (plan.ok && !solo) {
      saveBtn = h('button', {
        type: 'button', class: 'btn', onclick: function () {
          r.fuel = plan; commit(); go('card');
        }
      }, r.fuel ? 'Update my race card' : 'Next: get your race card');
    } else if (plan.ok && solo) {
      saveBtn = h('button', {
        type: 'button', class: 'btn', onclick: function () {
          S.race = {
            name: '', distance: S.solo.distance, date: '', course: 'rolling', heat: S.solo.heat,
            pace: null, fuel: plan, splits: null, splitsByHand: { bike: S.solo.bikeMin, run: S.solo.runMin }
          };
          commit(); go('setup/1');
        }
      }, 'Save to a race plan');
    }

    return h('div', { class: 'app' },
      topBar(wordmark(), planButton('nutrition')),
      planPanel('nutrition'),
      statusRow('nutrition'),
      raceStrip(),
      title('Review nutrition', fromPlan ? 'Built from your pacing. Change anything that looks wrong.' : 'Add your bike and run times. Change anything that looks wrong.'),
      savedNote ? statusLine('Pace targets saved to your race card') : null,
      splitsBox,
      gutSweat,
      productsBox,
      out,
      plan.ok ? timingBox(plan) : null,
      plan.ok ? capNote(plan) : null,
      h('div', { class: 'actions' },
        saveBtn,
        solo ? h('p', { class: 'small center' }, 'No account. Saved on this device.') : null));
  }

  // Gel timing (RD-031): for each leg, the first gel and then one every so many minutes. Blank uses our suggested
  // times, which show as the placeholders. Times that would pass the gut figure are refused by fuel.js, and the
  // message shows here, by the fields, while the plan keeps the suggested times.
  function timingBox(plan) {
    function gap(times) { return times.length >= 2 ? String(times[1] - times[0]) : ''; }
    function legBox(leg, name) {
      var firstPath = 'choice.timing.' + leg + '.first';
      var everyPath = 'choice.timing.' + leg + '.every';
      var sug = plan.suggested[leg];
      var msg = unreadable(firstPath) ? T.unreadableTimeMessage(raw[firstPath], 'hm')
        : unreadable(everyPath) ? 'Enter how often in whole minutes, such as 30.'
          : plan.timingNote[leg];
      var times = plan[leg].gelTimes;
      return h('div', { class: 'stack timing' },
        h('p', { class: 'legname' }, name),
        h('div', { class: 'two' },
          bound(firstPath, 'hm', { label: name + ': first gel at', placeholder: sug.length ? T.fmtHM(sug[0]) : '0:30', live: refreshLater }),
          bound(everyPath, 'num', { label: name + ': then every', unit: 'min', placeholder: gap(sug) || '30', live: refreshLater })),
        h('p', { class: 'help' }, (plan.timingUsed[leg] ? 'Your times: ' : 'Suggested: ') + (times.length ? minutesList(times) : 'no gels on this leg')),
        msg ? h('p', { class: 'error', role: 'alert' }, msg) : null);
    }
    var tm = S.choice.timing || {};
    var anyOwn = ['bike', 'run'].some(function (leg) { return RD.fuel.hasTiming(tm[leg]) || unreadable('choice.timing.' + leg + '.first') || unreadable('choice.timing.' + leg + '.every'); });
    return h('section', { class: 'card', id: 'gel-timing' },
      h('p', { class: 'label' }, 'Gel timing'),
      h('p', { class: 'help' }, 'We suggest these times. Set your own to match how you train. Your times never take carbs past your gut figure.'),
      legBox('bike', 'Bike'),
      legBox('run', 'Run'),
      anyOwn ? h('button', {
        type: 'button', class: 'back', style: 'color:var(--link)', onclick: function () {
          ['bike', 'run'].forEach(function (leg) { ['first', 'every'].forEach(function (k) { delete raw['choice.timing.' + leg + '.' + k]; }); });
          S.choice.timing = { bike: { first: null, every: null }, run: { first: null, every: null } };
          commit(); refresh();
        }
      }, 'Use the suggested times') : null);
  }

  var aboutShown = false; // once the fuel step asks for gut and sweat, it keeps asking until you leave
  var refreshTimer = null;
  function refreshLater() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 400);
  }

  // The plan as the owner writes it (S3): a heading, one summary line, a card per leg, one go-by-the-clock note.
  // The count in the summary is the number of gel rows shown. Chews are never called gels.
  function summaryLine(p, gel) {
    var n = p.bike.gels + p.run.gels;
    var chew = gel && gel.kind === 'chew';
    var what = chew ? (n === 1 ? 'serving of chews' : 'servings of chews') : n === 1 ? 'gel' : 'gels';
    var bike = drinkName(p) && !(p.bike.drinkServings === 0) ? 'a drink' : 'water';
    return (n > 0 ? n : 'No') + ' ' + what + ', ' + bike + ' on the bike, water on the run.';
  }
  function nutritionPlan(p, gel) {
    return h('section', { class: 'stack' },
      h('div', null,
        h('h2', { class: 'planhead' }, 'Nutrition plan'),
        h('p', { class: 'sub' }, summaryLine(p, gel))),
      h('section', { class: 'legplan' },
        h('header', null, h('h2', null, 'Before the swim'), null),
        h('p', { class: 'help', style: 'padding-bottom:8px' }, p.preRace)),
      legCard('Bike', p, 'bike'),
      legCard('Run', p, 'run'),
      clockNote(p));
  }
  // The cap and safety note, the last block before the actions.
  function capNote(p) {
    return h('div', { class: 'info warn' },
      h('div', null,
        h('p', null, 'Capped at what your gut has trained: ' + p.gut + ' g an hour. Your ' + (p.sweatTypical ? 'typical ' : '') + 'sweat rate is ' + p.sweat + ' L an hour. It is context, not an intake target.'),
        p.warnings.length ? h('ul', null, p.warnings.map(function (w) { return h('li', null, w); })) : null,
        h('p', null, h('b', null, 'Typical ranges, not medical advice.'), ' Practise this plan in training first. Drink to thirst, and no more than thirst asks for.'),
        h('p', { class: 'advice' }, RD.fuel.ADVICE_NOTE)));
  }
  // The packing list. It lives in the "Your fuel" card, under the choice that changes it.
  function carryList(p) {
    return h('div', { class: 'stack' },
      h('p', { class: 'label' }, 'Carry list'),
      h('ul', { class: 'carry' },
        h('li', null, p.carry.bikeGels + ' × ' + gelName(p) + ' on the bike'),
        h('li', null, p.carry.runGels + ' × ' + gelName(p) + ' for the run (T2 bag or race belt)'),
        drinkName(p) && p.bike.drinkServings !== 0 ? h('li', null, (isNum(p.bike.drinkServings) ? servingsText(p.bike.drinkServings) + ' an hour of ' : '') + drinkName(p) + ' for the bike') : null));
  }

  // ---------- products ----------

  // Which products are showing the typed "Other" box for carbs. A figure that is not on the list always shows it.
  var carbOther = {};

  // Carbs per serve: pick from the list (20 to 50 g in 5 g steps, from fuel.js), or choose Other and type the exact
  // figure from the label. A saved figure that is not on the list is shown as it is under Other, never rounded to a step.
  function carbPick(id, p, save) {
    var key = p.id || id;
    var steps = RD.fuel.carbSteps();
    var onList = typeof p.carbs === 'number' && steps.indexOf(p.carbs) !== -1;
    var other = !!carbOther[key] || !onList;
    var select = h('select', {
      id: id,
      onchange: function (e) {
        if (e.target.value === 'other') { carbOther[key] = true; }
        else { delete carbOther[key]; save(Number(e.target.value)); }
        refresh();
      }
    },
      steps.map(function (g) { return h('option', { value: String(g), selected: !other && g === p.carbs ? 'selected' : null }, g + ' g'); }),
      h('option', { value: 'other', selected: other ? 'selected' : null }, 'Other'));
    return h('div', { class: 'row-wrap' },
      h('label', { class: 'field', for: id }, 'Carbs per serve (g)', select),
      other ? numIn(id + 'x', 'Exact figure (g)', p.carbs, save) : null);
  }

  function products() {
    if (!Array.isArray(S.products)) { S.products = productList(); commit(); }
    var list = S.products;
    function upd(i, k, v) { list[i][k] = v; commit(); }
    return h('div', { class: 'app' },
      topBar(wordmark(), backLink('#/fuel', 'Nutrition')),
      title('My products', 'Enter what you race with. Check the label: brands change their recipes.'),
      list.map(function (p, i) {
        var id = 'p' + i;
        return h('section', { class: 'card product' },
          h('div', { class: 'head' }, h('p', { class: 'legname' }, p.name || 'Product'),
            h('button', { type: 'button', class: 'back', onclick: function () { list.splice(i, 1); commit(); refresh(); } }, 'Remove')),
          h('label', { class: 'field', for: id + 'n' }, 'Name', h('input', { id: id + 'n', value: p.name, oninput: function (e) { upd(i, 'name', e.target.value); } })),
          RD.ui.choice([{ value: 'gel', label: 'Gel' }, { value: 'chew', label: 'Chews' }, { value: 'drink', label: 'Drink' }], p.kind,
            function (v) { upd(i, 'kind', v); if (v === 'drink' && !p.serveMl) upd(i, 'serveMl', 500); refresh(); }, 'pill', 'Kind'),
          h('div', { class: 'two' },
            carbPick(id + 'c', p, function (v) { upd(i, 'carbs', v); }),
            numIn(id + 's', 'Sodium per serve (mg)', p.sodium, function (v) { upd(i, 'sodium', v); })),
          p.kind === 'drink' ? numIn(id + 'm', 'Serve size (ml)', p.serveMl, function (v) { upd(i, 'serveMl', v); }) : null,
          RD.ui.choice([{ value: 'unknown', label: 'Not sure' }, { value: 'multi', label: 'Glucose and fructose' }, { value: 'single', label: 'One sugar' }],
            RD.fuel.carbTypeOf(p), function (v) { upd(i, 'carbType', v); refresh(); }, 'pill', 'Carb type'),
          h('p', { class: 'help' }, 'Above ' + RD.fuel.MIX_FREE_CARBS + ' g an hour on the bike, the plan needs a glucose and fructose mix in every product you use. If your label does not say, leave it as Not sure.'),
          p.kind === 'chew' ? h('p', { class: 'help' }, 'A serve is what you eat at once, for example 3 chews.') : null);
      }),
      h('div', { class: 'actions' },
        h('button', {
          type: 'button', class: 'btn second', onclick: function () {
            list.push({ id: 'p' + Date.now(), name: 'My product', kind: 'gel', carbs: 25, sodium: 0, serveMl: 0 }); commit(); refresh();
          }
        }, 'Add a product'),
        h('button', { type: 'button', class: 'btn ghost', onclick: function () { S.products = null; commit(); refresh(); } }, 'Back to the starter products'),
        h('a', { class: 'btn', href: '#/fuel' }, 'Done')));
  }
  // A blank or unreadable number is stored as null, never as 0, and the fuel plan refuses it.
  // The error updates in place, so typing and tapping Done are never interrupted by a redraw.
  function numIn(id, label, v, on) {
    var err = h('p', { class: 'error', id: id + '-err', role: 'alert' }, 'Enter a number, such as 25.');
    var input = h('input', {
      id: id, inputmode: 'decimal', value: v == null ? '' : v,
      oninput: function (e) { var n = RD.ui.num(e.target.value); on(n); show(n == null); }
    });
    function show(bad) {
      err.hidden = !bad;
      if (bad) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', err.id); }
      else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
    }
    show(v == null);
    return h('div', { class: 'row-wrap' }, h('label', { class: 'field', for: id }, label, input), err);
  }

  root.addEventListener('hashchange', function () { errors = {}; render(); });
  // Escape closes the Race plan panel and puts focus on its button, but only when focus is on the button or in the panel.
  // Added once here, not in a screen, so redraws never pile listeners up; it reads the live elements by id.
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !planOpen) return;
    var btn = document.getElementById(PLAN_BTN_ID);
    var panel = document.getElementById(PLAN_PANEL_ID);
    var at = document.activeElement;
    if (at && (at === btn || (panel && panel.contains(at)))) { setPlan(false); focusPlanButton(); }
  });
  // Mount the footer once: the About accordion and the menu straight after the screen, then the feedback row (when there is one: it
  // is hidden on github.io), then the legal row. Option E, 4 Dec 2026.
  var foot = siteFooter();
  view.parentNode.insertBefore(foot.top, view.nextSibling);
  var fbRow = document.getElementById('feedback');
  view.parentNode.insertBefore(foot.end, fbRow ? fbRow.nextSibling : foot.top.nextSibling);
  RD.stats.visit();
  render();
})(this);
