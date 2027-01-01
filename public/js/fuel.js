/*
 * Race Fuel Planner: the maths. No DOM. Runs on the device; nothing is sent anywhere.
 *
 * Safety rules this file enforces (blueprint cards RD-02-A1, RP-02-A2):
 *  - Planned carbs never go above the gut tolerance the athlete entered.
 *  - The bike leg stays at or below MIX_FREE_CARBS unless the product mix is confirmed (RD-005).
 *  - The plan works out no fluid amount, sip, bottle count or sodium target (RD-005, decided 4 Dec 2026).
 *    The athlete picks how many drink servings an hour; those servings count towards carbs and nothing else does.
 *
 * Every range below is TYPICAL and UNCHECKED unless its comment says CHECKED. Verify the rest before launch.
 * Change a number here, never in the UI.
 */
(function (root) {
  'use strict';

  // UNCHECKED, except where this says CHECKED. Upper carb targets (g an hour) before the gut cap. Common guidance: 30-60 g/h for
  // events of 1-2.5 hours, up to 90 g/h beyond 2.5 hours with mixed sugars.
  // The Ironman row copies the 70.3 ceilings (18 Nov 2026). The gut figure still caps every leg.
  // CHECKED by the owner, 1 Jan 2027 (RD-005), the bike figures against cycling sources:
  //   70.3 and Ironman bike 90: UCI position statement on nutrition for cycling (2026); Burke et al. (2011).
  //   Olympic (standard) bike 60: UCI (2026), 30-60 g/h for 1-2.5 h.
  // CHECKED by the owner, 1 Jan 2027 (RD-005):
  //   70.3 and Ironman run 60: Jeukendrup et al. (2005), triathlon, 60-70 g/h; Burke et al. (2019), distance running.
  // Still UNCHECKED: both Sprint figures and the Olympic run. The Sprint bike was lowered from 60 to 30 (owner, 1 Jan 2027),
  // because about an hour of racing needs only small amounts (Burke et al., 2011). No source gives 30 itself.
  var CARB_CEILING = {
    sprint: { bike: 30, run: 30 },
    standard: { bike: 60, run: 30 },
    '70.3': { bike: 90, run: 60 },
    ironman: { bike: 90, run: 60 }
  };
  var DISTANCE_MESSAGE = 'Pick Sprint, Olympic, 70.3 or Ironman.';
  // CHECKED by the owner, 1 Jan 2027, against UCI (2026) and Jeukendrup (2014). The carbohydrate mix gate (RD-005, decided 4 Dec 2026). From the 2026 UCI cycling position statement (Burke et al.,
  // read 4 Dec 2026): 30-60 g/h for 1-2.5 h, 90 g/h beyond 2.5 h, and above 60 g/h only with products that mix glucose and
  // fructose. A bike leg may plan above MIX_FREE_CARBS only when it is longer than MIX_LONG_BIKE_MIN minutes AND every
  // carbohydrate product in the plan is confirmed as a mix. Anything else, including a product with no type, stays at or below it.
  // It is a bike rule only: that statement is about cycling and gives no run figure. The gut cap still applies on top.
  var MIX_FREE_CARBS = 60; // g an hour
  var MIX_LONG_BIKE_MIN = 150; // minutes (2.5 h)
  // What a product's carbs are made of, from its label: 'multi' (a glucose and fructose mix), 'single' (one sugar) or
  // 'unknown'. A product with no type, a starter product and one saved before this field existed are all 'unknown'.
  // Only an exact 'multi' counts as confirmed: a blank or odd value is never read as a mix.
  function carbTypeOf(p) {
    return p && p.carbType === 'multi' ? 'multi' : p && p.carbType === 'single' ? 'single' : 'unknown';
  }
  // UNCHECKED. The bike and run times we accept, in minutes (18 Nov 2026). Wide enough for a fast Sprint and for every time
  // pace.js can produce from the inputs it accepts, so a valid pacing plan is never refused here. The slowest Ironman it can
  // produce is about 14 h on the bike and 8 h 15 on the run (a test sweeps the extremes and fails if these limits fall short).
  var BIKE_MIN = [20, 900];
  var RUN_MIN = [15, 540];
  var LOW_GUT = 30; // Below this we suggest gut training before race day.
  // UNCHECKED. Above this we ask whether the figure has been practised (RD-034, owner decision, 1 Jan 2027). It only warns:
  // the plan, its caps and the gut figure itself do not change.
  var HIGH_GUT = 60;
  // What the gut figure is, in the words shown beside its field on step 3 and in the guide tool (RD-012). One source, so the two
  // never differ. No figure in it: the figure is entered by the athlete, and the plan never goes above it.
  var GUT_EXPLAIN = [
    'This figure is yours. The app does not work it out for you.',
    'Use the most carbs an hour you have taken in long, race-effort sessions without stomach trouble.',
    'The plan never goes above it, on any leg. If you are not sure, talk to your coach or a dietitian.'
  ];

  // The forecast heat choices. There is no typical sweat rate: no source gives one by heat, so the figures were removed
  // (RD-005, owner decision, 1 Jan 2027). A sweat rate shows only when the athlete types their own.
  var HEATS = ['mild', 'warm', 'hot'];

  // UNCHECKED, an input limit and not advice. The drink servings an hour the athlete picks for the bike: from none to
  // DRINK_SERVINGS.max in half servings, with DRINK_SERVINGS.start used when none is picked or an older plan has none.
  // The plan never adds water to hold the gut cap. It plans fewer servings, and fewer servings only ever means fewer carbs.
  var DRINK_SERVINGS = { min: 0, max: 4, step: 0.5, start: 1 };

  // UNCHECKED. The optional gel before the swim start, in minutes. Shown beside the swim on the race card and in the
  // emailed PDF, so the number lives here and nowhere else.
  var PRE_SWIM_GEL_MIN = 15;
  // The fuelling stance (RD-087, the owner's approved wording, 5 Dec 2026): one line, the same in the app and in the
  // 70.3 Fuel Rehearsal Workbook. Words, not a figure. Step 3 and the race card read it from here.
  var ADVICE_NOTE = 'A planning guide built from your own numbers. Not medical advice or a nutrition prescription. ' +
    'Take questions about your plan to a coach or sports dietitian. Stop and get medical help for serious, unusual or worsening symptoms.';

  // Generic starting products, not any brand. They show as starters until the person edits their products (RD-02-A3, RD-02-W2).
  var DEFAULT_PRODUCTS = [
    { id: 'gel', name: 'Gel', kind: 'gel', carbs: 25, sodium: 50, serveMl: 0 },
    { id: 'drink', name: 'Sports drink', kind: 'drink', carbs: 30, sodium: 250, serveMl: 500 },
    { id: 'chews', name: 'Chews, 3 pieces', kind: 'chew', carbs: 24, sodium: 60, serveMl: 0 }
  ];

  // UNCHECKED. The carbs-per-serve choices offered on the My products screen, in grams: a floor, a ceiling and a
  // step (RD-018). A figure off the list, such as a label that says 22 g, is still allowed through "Other".
  var CARB_PICK = { min: 20, max: 50, step: 5 };
  function carbSteps() {
    var out = [];
    for (var g = CARB_PICK.min; g <= CARB_PICK.max; g += CARB_PICK.step) out.push(g);
    return out;
  }

  // UNCHECKED. The carbs-per-serve loads offered on the fuel step, in grams: gels, and drinks per serve (RD-009).
  // The athlete's own figure from My products is always offered too, so a label that says 22g stays selectable.
  var FUEL_PICK = { gel: [20, 25, 30, 40], drink: [20, 30, 40, 60] };
  function pickOptions(kind, current) {
    var list = (FUEL_PICK[kind] || []).slice();
    if (typeof current === 'number' && isFinite(current) && current > 0 && list.indexOf(current) < 0) {
      list.push(current);
      list.sort(function (a, b) { return a - b; });
    }
    return list;
  }

  // One plain line on what the plan is built from, for the fuel step: the gel or chew and the drink the person picked,
  // with their carbs. A blank or unreadable figure is left out, never shown as 0 or "null" (RD-026).
  function describeProducts(gel, drink) {
    function isNum(v) { return typeof v === 'number' && isFinite(v); }
    var g = gel ? (gel.name || 'your gel or chew') + (isNum(gel.carbs) && gel.carbs > 0 ? ' at ' + gel.carbs + 'g a serve' : '') : 'no gel or chew';
    var d = drink ? (drink.name || 'your drink') + (isNum(drink.carbs) && drink.carbs >= 0 && isNum(drink.serveMl) && drink.serveMl > 0 ? ' at ' + drink.carbs + 'g per ' + drink.serveMl + ' ml' : '') : '';
    return 'The plan uses ' + g + (drink ? ' and ' + d : ', with water only') + '.';
  }

  function roundTo(v, step) { return Math.round(v / step) * step; }
  function floorTo(v, step) { return Math.floor(v / step + 1e-9) * step; }

  // Spread up to n doses evenly through a leg of `minutes`, on 5-minute marks from 0:05, never in
  // the last 10 minutes. If n doses don't fit, it returns fewer: fewer doses only ever means fewer
  // carbs, so the gut cap still holds.
  function spread(n, minutes) {
    var times = [];
    if (n <= 0) return times;
    var slots = Math.max(1, Math.floor((minutes - 10) / 5));
    var k = Math.min(n, slots);
    for (var i = 0; i < k; i++) {
      var idx = Math.floor((i * slots) / k + slots / (2 * k));
      times.push((idx + 1) * 5);
    }
    return times;
  }

  // A real, finite number. Note null >= 0 is true in JavaScript, so a plain comparison is not enough.
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function between(v, lo, hi) { return isNum(v) && v >= lo && v <= hi; }

  // Gel timing the athlete sets (RD-031): the first gel, then one every so many minutes, on one leg.
  // No gel in the last END_GAP minutes of a leg, the same rule as spread(). UNCHECKED: the shortest and longest gap.
  var END_GAP = 10;
  var TIMING_EVERY = [5, 120]; // minutes between gels
  // One leg's own timing: { first, every } in whole minutes. Both blank means "use the suggested times".
  function hasTiming(t) { return !!t && (t.first != null || t.every != null); }
  // Checks one leg's own timing before it is used. Returns a message, or '' when it can be used.
  // A blank is never read as zero: a leg with one of the two set and the other blank asks for both.
  function timingError(t, minutes) {
    if (!hasTiming(t)) return '';
    if (t.first == null || t.every == null) return 'Enter both the first gel time and how often, or leave both blank for our suggested times.';
    var last = minutes - END_GAP;
    if (!(isNum(t.first) && Math.round(t.first) === t.first && t.first >= 1)) return 'Type the first gel time as h:mm, such as 0:30.';
    if (!(isNum(t.every) && Math.round(t.every) === t.every && between(t.every, TIMING_EVERY[0], TIMING_EVERY[1]))) return 'Enter how often in whole minutes, ' + TIMING_EVERY[0] + ' to ' + TIMING_EVERY[1] + '.';
    if (isNum(minutes) && t.first > last) return 'The first gel must be at least ' + END_GAP + ' minutes before the end of the leg.';
    return '';
  }
  // The gel times from one leg's own timing: first, first + every, and so on, never in the last END_GAP minutes.
  function timesFrom(t, minutes) {
    var out = [];
    for (var m = t.first; m <= minutes - END_GAP; m += t.every) out.push(m);
    return out;
  }

  function validate(input) {
    var errs = [];
    if (!CARB_CEILING[input.distance]) errs.push({ field: 'distance', message: DISTANCE_MESSAGE });
    if (!between(input.bikeMin, BIKE_MIN[0], BIKE_MIN[1])) errs.push({ field: 'bikeMin', message: 'Enter a bike time between 0:20 and 15:00.' });
    if (!between(input.runMin, RUN_MIN[0], RUN_MIN[1])) errs.push({ field: 'runMin', message: 'Enter a run time between 0:15 and 9:00.' });
    if (!between(input.gut, 0, 120)) errs.push({ field: 'gut', message: 'Enter the carbs your gut handles, 0 to 120 g an hour.' });
    if (input.sweat != null && !between(input.sweat, 0.2, 3)) errs.push({ field: 'sweat', message: 'Enter a sweat rate between 0.2 and 3 L an hour, or leave it blank.' });
    if (!input.gel || !(isNum(input.gel.carbs) && input.gel.carbs > 0) || !between(input.gel.sodium, 0, 5000)) errs.push({ field: 'gel', message: 'Pick a gel or chew with its carbs per serve.' });
    // A blank is "not picked", never zero servings. A figure that is not a whole or half serving is refused, not rounded.
    if (input.drinkServings != null && !(between(input.drinkServings, DRINK_SERVINGS.min, DRINK_SERVINGS.max) && Math.round(input.drinkServings * 2) === input.drinkServings * 2)) errs.push({ field: 'drinkServings', message: 'Pick drink servings an hour from ' + DRINK_SERVINGS.min + ' to ' + DRINK_SERVINGS.max + ', in halves.' });
    if (input.drink && !(between(input.drink.carbs, 0, 1000) && between(input.drink.sodium, 0, 5000) && isNum(input.drink.serveMl) && input.drink.serveMl > 0)) errs.push({ field: 'drink', message: 'A drink needs its carbs and serve size in ml.' });
    return errs;
  }

  /*
   * input: { distance, bikeMin, runMin, heat, gut (g/h), sweat (their own L/h, or null),
   *          gel: product (gel or chew), drink: product or null, drinkServings (an hour on the bike, optional) }
   */
  function planFuel(input) {
    var errors = validate(input);
    if (errors.length) return { ok: false, errors: errors };

    var d = input.distance;
    var heat = HEATS.indexOf(input.heat) >= 0 ? input.heat : 'warm';
    var sweat = input.sweat == null ? null : input.sweat;
    var gut = input.gut;
    var gel = input.gel;
    var drink = input.drink || null;
    var warnings = [];

    if (gut < LOW_GUT) {
      warnings.push('Your gut figure is under ' + LOW_GUT + ' g an hour. The plan stays at or below it. Training your gut on long rides can raise it safely over a few weeks.');
    }
    if (gut > HIGH_GUT) {
      warnings.push('Your gut figure is over ' + HIGH_GUT + ' g an hour. Use a figure this high only if you have taken it in long training without stomach trouble.');
    }

    // ---- Bike ----
    var bikeH = input.bikeMin / 60;
    // The mix gate: above MIX_FREE_CARBS only on a long bike leg with every carbohydrate product confirmed as a mix.
    var mixConfirmed = carbTypeOf(gel) === 'multi' && (!drink || !(drink.carbs > 0) || carbTypeOf(drink) === 'multi');
    var mixCap = input.bikeMin > MIX_LONG_BIKE_MIN && mixConfirmed ? Infinity : MIX_FREE_CARBS;
    var bikeTarget = Math.min(CARB_CEILING[d].bike, gut, mixCap);
    // Say so only when the gate is what holds the target down, not the gut figure or the distance's own ceiling.
    var mixLimited = Math.min(CARB_CEILING[d].bike, gut) > mixCap;
    if (mixLimited) {
      warnings.push(input.bikeMin > MIX_LONG_BIKE_MIN
        ? 'The plan stays at ' + MIX_FREE_CARBS + ' g an hour on the bike. More than that needs a glucose and fructose mix in every product you use, and yours are not confirmed. If your labels show one, set the carb type under Edit my products.'
        : 'On a bike leg of 2 h 30 or less, the plan stays at ' + MIX_FREE_CARBS + ' g an hour or below.');
    }
    // The athlete picks the drink servings an hour. Those servings are the only drink the plan counts, and the app works out no
    // fluid amount. If the picked servings would pass the bike target, the plan takes fewer, never adds water (RD-005).
    var perServe = drink ? drink.carbs : 0;
    var servingsChosen = isNum(input.drinkServings) ? input.drinkServings : DRINK_SERVINGS.start;
    var servingsMax = drink && perServe > 0 ? floorTo(bikeTarget / perServe, DRINK_SERVINGS.step) : servingsChosen;
    var drinkServings = drink ? Math.min(servingsChosen, servingsMax) : 0;
    var drinkCarbsH = drink ? drinkServings * perServe : 0;
    if (drink && drinkServings < servingsChosen) {
      warnings.push('Your drink is strong. ' + servingsChosen + ' serving' + (servingsChosen === 1 ? '' : 's') + ' an hour would pass your carb limit, so the plan takes ' + drinkServings +
        '. It does not add water to make up the difference.');
    }
    var bikeWanted = Math.max(0, Math.floor(((bikeTarget - drinkCarbsH) * bikeH) / gel.carbs + 1e-9));
    var bikeGelTimes = spread(bikeWanted, input.bikeMin);
    // The athlete's own gel times replace the suggested ones only if they keep carbs at or under the gut figure.
    // If they would not, the suggested times stay and the message says why (RD-031). The gut cap never moves.
    var timing = input.timing || {};
    var timingNote = { bike: '', run: '' };
    var timingUsed = { bike: false, run: false };
    if (hasTiming(timing.bike)) {
      var bikeBad = timingError(timing.bike, input.bikeMin);
      if (!bikeBad) {
        var ownBike = timesFrom(timing.bike, input.bikeMin);
        var ownBikeCarbs = drinkCarbsH + (ownBike.length * gel.carbs) / bikeH;
        // The athlete's own times face the mix gate as well as the gut figure (RD-005): they may not take the bike past
        // MIX_FREE_CARBS unless the gate is open. Of the distance ceilings, only the Sprint's applies to own times.
        if (ownBikeCarbs > gut + 1e-9) {
          bikeBad = 'These times give about ' + Math.ceil(ownBikeCarbs) + ' g of carbs an hour on the bike, over your gut figure of ' + gut + ' g. Space the gels further apart.';
        } else if (d === 'sprint' && ownBikeCarbs > CARB_CEILING.sprint.bike + 1e-9) {
          // A Sprint holds own times to its ceiling too (owner, 1 Jan 2027): about an hour of racing needs only small amounts.
          bikeBad = 'These times give about ' + Math.ceil(ownBikeCarbs) + ' g of carbs an hour on the bike. A Sprint plan holds the bike to ' + CARB_CEILING.sprint.bike + ' g. Space the gels further apart, or leave your times blank.';
        } else if (ownBikeCarbs > mixCap + 1e-9) {
          bikeBad = 'These times give about ' + Math.ceil(ownBikeCarbs) + ' g of carbs an hour on the bike. Over ' + MIX_FREE_CARBS + ' g needs a glucose and fructose mix in every product you use, on a bike leg over 2 h 30. Space the gels further apart.';
        } else { bikeGelTimes = ownBike; timingUsed.bike = true; }
      }
      timingNote.bike = bikeBad;
    }
    var bikeGelCount = bikeGelTimes.length;
    var bikeCarbsH = drinkCarbsH + (bikeGelCount * gel.carbs) / bikeH;
    // The sodium on the product labels, as product information. It is not a target and nothing is worked out from it.
    var bikeSodiumFrom = (drink ? drinkServings * drink.sodium : 0) + (bikeGelCount * gel.sodium) / bikeH;

    // ---- Run ----
    var runH = input.runMin / 60;
    var runTarget = Math.min(CARB_CEILING[d].run, gut);
    var runWanted = Math.max(0, Math.floor((runTarget * runH) / gel.carbs + 1e-9));
    var runGelTimes = spread(runWanted, input.runMin);
    if (hasTiming(timing.run)) {
      var runBad = timingError(timing.run, input.runMin);
      if (!runBad) {
        var ownRun = timesFrom(timing.run, input.runMin);
        var ownRunCarbs = (ownRun.length * gel.carbs) / runH;
        if (ownRunCarbs > gut + 1e-9) {
          runBad = 'These times give about ' + Math.ceil(ownRunCarbs) + ' g of carbs an hour on the run, over your gut figure of ' + gut + ' g. Space the gels further apart.';
        } else { runGelTimes = ownRun; timingUsed.run = true; }
      }
      timingNote.run = runBad;
    }
    var runGelCount = runGelTimes.length;
    if ((!timingUsed.bike && bikeGelCount < bikeWanted) || (!timingUsed.run && runGelCount < runWanted)) {
      warnings.push('Your gel or chew serve is small, so it can’t be taken often enough to reach the target. The plan takes one every 5 minutes at most. A bigger serve would help.');
    }
    var runCarbsH = (runGelCount * gel.carbs) / runH;
    var runSodiumFrom = (runGelCount * gel.sodium) / runH;

    return {
      ok: true,
      distance: d,
      heat: heat,
      sweat: sweat,
      gut: gut,
      preRace: 'Optional: a gel about ' + PRE_SWIM_GEL_MIN + ' minutes before the swim start, if you have practised it.',
      preRaceMin: PRE_SWIM_GEL_MIN,
      bike: {
        minutes: input.bikeMin,
        target: bikeTarget,
        mixLimited: mixLimited,
        carbsPerHour: Math.round(bikeCarbsH),
        drinkCarbsPerHour: Math.round(drinkCarbsH),
        drink: drink ? drink.name : null,
        drinkServings: drinkServings,
        drinkServingsChosen: drink ? servingsChosen : 0,
        gelTimes: bikeGelTimes,
        gels: bikeGelCount,
        sodiumFromProducts: roundTo(bikeSodiumFrom, 10)
      },
      run: {
        minutes: input.runMin,
        target: runTarget,
        carbsPerHour: Math.round(runCarbsH),
        gelTimes: runGelTimes,
        gels: runGelCount,
        sodiumFromProducts: roundTo(runSodiumFrom, 10)
      },
      carry: {
        bikeGels: bikeGelCount,
        runGels: runGelCount,
        drink: drink ? drink.name : null,
        gelName: gel.name
      },
      // Which legs use the athlete's own gel times, and why a leg's own times were not used ('' when fine).
      timingUsed: timingUsed,
      timingNote: timingNote,
      // The suggested times, so the fuel step can show them beside the athlete's own.
      suggested: { bike: spread(bikeWanted, input.bikeMin), run: spread(runWanted, input.runMin) },
      warnings: warnings
    };
  }

  // The sweat rate to show for a plan: the athlete's own, or null. A plan saved before 1 January 2027 can hold a typical
  // figure (sweatTypical) and a warning about it. Neither is shown now.
  function ownSweat(plan) {
    return plan && !plan.sweatTypical && isNum(plan.sweat) ? plan.sweat : null;
  }
  function planWarnings(plan) {
    return ((plan && plan.warnings) || []).filter(function (w) { return !/^Sweat rate is a typical value/.test(w); });
  }
  // A product name without the old " (typical)" tag. A plan saved before the tag was dropped still holds the tagged
  // name, so every screen that prints a plan's product names reads them through this. Anything else is left alone.
  function plainName(name) {
    return typeof name === 'string' ? name.replace(/\s*\(typical\)\s*$/i, '') : name;
  }

  var api = {
    GUT_EXPLAIN: GUT_EXPLAIN,
    plainName: plainName,
    CARB_CEILING: CARB_CEILING,
    ownSweat: ownSweat,
    planWarnings: planWarnings,
    MIX_FREE_CARBS: MIX_FREE_CARBS,
    MIX_LONG_BIKE_MIN: MIX_LONG_BIKE_MIN,
    carbTypeOf: carbTypeOf,
    DISTANCE_MESSAGE: DISTANCE_MESSAGE,
    DRINK_SERVINGS: DRINK_SERVINGS,
    DEFAULT_PRODUCTS: DEFAULT_PRODUCTS,
    CARB_PICK: CARB_PICK,
    FUEL_PICK: FUEL_PICK,
    pickOptions: pickOptions,
    carbSteps: carbSteps,
    describeProducts: describeProducts,
    spread: spread,
    END_GAP: END_GAP,
    PRE_SWIM_GEL_MIN: PRE_SWIM_GEL_MIN,
    ADVICE_NOTE: ADVICE_NOTE,
    TIMING_EVERY: TIMING_EVERY,
    hasTiming: hasTiming,
    timingError: timingError,
    timesFrom: timesFrom,
    validate: validate,
    planFuel: planFuel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.RD = root.RD || {}; root.RD.fuel = api; }
})(this);
