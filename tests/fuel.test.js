const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../public/js/fuel.js');

const [GEL, DRINK, CHEWS] = F.DEFAULT_PRODUCTS;
const base = { distance: '70.3', bikeMin: 165, runMin: 113, heat: 'warm', gut: 70, sweat: null, gel: GEL, drink: DRINK };

function carbsTaken(leg, p, gel) {
  // Everything the plan asks for on this leg, per hour.
  const drink = leg === 'bike' ? p.bike.drinkCarbsPerHour : 0;
  return drink + (p[leg].gels * gel.carbs) / (p[leg].minutes / 60);
}

test('carbs never go above the gut figure, on any leg (RD-02-A1, RP-02-A2)', () => {
  for (const distance of ['sprint', 'standard', '70.3', 'ironman']) {
    for (const gut of [0, 20, 30, 45, 60, 70, 90, 120]) {
      for (const gel of [GEL, CHEWS, { id: 'big', name: 'Big gel', kind: 'gel', carbs: 40, sodium: 100 }]) {
        for (const drink of [DRINK, null, { id: 's', name: 'Strong', kind: 'drink', carbs: 90, sodium: 500, serveMl: 500 }]) {
          for (const bikeMin of [60, 150, 200]) {
            const p = F.planFuel({ ...base, distance, gut, gel, drink, bikeMin });
            assert.ok(p.ok, JSON.stringify(p.errors));
            assert.ok(carbsTaken('bike', p, gel) <= gut + 1e-9, `bike ${carbsTaken('bike', p, gel)} > gut ${gut}`);
            assert.ok(carbsTaken('run', p, gel) <= gut + 1e-9, `run > gut ${gut}`);
            assert.ok(p.bike.carbsPerHour <= gut && p.run.carbsPerHour <= gut);
          }
        }
      }
    }
  }
});

// RD-005 (decided 4 Dec 2026, criterion 39(b) and (c)): the plan works out no fluid amount, sip, bottle count or sodium
// target. These replace the tests of the fluid cap, the sips and the sodium top-up, which tested rules that are retired.
test('the plan works out no fluid amount, sip, bottle count or sodium target', () => {
  for (const heat of ['mild', 'warm', 'hot']) {
    for (const sweat of [0.2, 1.2, 3.0, null]) {
      const p = F.planFuel({ ...base, heat, sweat });
      for (const leg of [p.bike, p.run]) {
        for (const key of ['fluidPerHour', 'sipMl', 'drinkShare', 'bottlesAtStart', 'refills', 'sodiumTarget', 'sodiumShort']) {
          assert.equal(key in leg, false, `${key} is gone`);
        }
      }
      assert.equal('bottles' in p.carry, false);
      assert.equal(p.sweat, sweat, 'only the athlete\'s own sweat rate, never a typical one');
    }
  }
  for (const gone of ['REPLACE', 'FLUID_FLOOR', 'FLUID_CEILING', 'BOTTLE_L', 'BOTTLES_ON_BIKE', 'SODIUM_PER_L', 'SODIUM_RANGE']) {
    assert.equal(gone in F, false, `${gone} is not exported`);
  }
});

test('a strong drink is held to the carb limit by fewer servings, never by adding water', () => {
  const strong = { id: 's', name: 'Strong', kind: 'drink', carbs: 90, sodium: 500, serveMl: 500 };
  const p = F.planFuel({ ...base, drink: strong });
  assert.equal(p.bike.drinkServings, 0.5, '90 g a serve under a 60 g target: half a serving');
  assert.equal(p.bike.drinkServingsChosen, 1);
  assert.equal(p.bike.drinkCarbsPerHour, 45);
  assert.ok(p.bike.drinkCarbsPerHour <= p.bike.target);
  assert.ok(p.warnings.some((w) => /strong/.test(w) && /does not add water/.test(w)));
  assert.ok(!p.warnings.some((w) => /plain water/.test(w)), 'no dilution line any more');
  // A drink that is too strong for even half a serving plans none, and says so.
  const huge = F.planFuel({ ...base, drink: { ...strong, carbs: 200 } });
  assert.equal(huge.bike.drinkServings, 0);
  assert.ok(huge.bike.carbsPerHour <= huge.bike.target);
});

test('the drink servings the athlete picks count towards carbs, and a blank is never read as zero', () => {
  const none = F.planFuel({ ...base, drinkServings: 0 });
  assert.equal(none.bike.drinkServings, 0);
  assert.equal(none.bike.drinkCarbsPerHour, 0);
  const two = F.planFuel({ ...base, drinkServings: 2 });
  assert.equal(two.bike.drinkServings, 2);
  assert.equal(two.bike.drinkCarbsPerHour, 2 * DRINK.carbs);
  for (const blank of [undefined, null]) {
    assert.equal(F.planFuel({ ...base, drinkServings: blank }).bike.drinkServings, F.DRINK_SERVINGS.start, 'not picked uses the starting figure');
  }
  for (const bad of [-1, 4.5, 0.25, NaN, Infinity, '1', '']) {
    const r = F.planFuel({ ...base, drinkServings: bad });
    assert.equal(r.ok, false, `servings ${JSON.stringify(bad)}`);
    assert.ok(r.errors.some((e) => e.field === 'drinkServings'));
  }
  assert.equal(F.planFuel({ ...base, drink: null, drinkServings: 3 }).bike.drinkServings, 0, 'no drink, no servings');
});

test('whatever servings are picked, bike carbs never pass the gut figure, the target or the mix gate', () => {
  for (const gut of [20, 45, 60, 90]) {
    for (const carbs of [0, 20, 30, 60, 90, 200]) {
      for (let servings = 0; servings <= 4; servings += 0.5) {
        for (const o of [{}, MIX]) {
          const p = F.planFuel({ ...base, ...o, bikeMin: 200, gut, drink: { ...DRINK, carbs, carbType: o.drink ? 'multi' : undefined }, drinkServings: servings });
          assert.ok(p.ok, JSON.stringify(p.errors));
          if (carbs > 0) assert.ok(p.bike.drinkCarbsPerHour <= p.bike.target + 1e-9, `drink ${carbs} x ${servings} over target ${p.bike.target}`);
          assert.ok(p.bike.carbsPerHour <= gut, `gut ${gut}: ${p.bike.carbsPerHour}`);
        }
      }
    }
  }
});

// The worked example uses a glucose and fructose mix in both products and a bike leg over 2.5 h, so the carb mix gate
// (RD-005) lets the plan reach the athlete's gut figure of 70. The starter products are not confirmed, and the next tests cover them.
const MIX = { gel: { ...GEL, carbType: 'multi' }, drink: { ...DRINK, carbType: 'multi' } };

test('the worked example gives a sensible 70.3 plan', () => {
  const p = F.planFuel({ ...base, ...MIX });
  assert.equal(p.bike.target, 70);
  assert.equal(p.bike.mixLimited, false);
  assert.equal(p.run.target, 60);
  assert.ok(p.bike.carbsPerHour >= 55 && p.bike.carbsPerHour <= 70);
  assert.ok(p.bike.gels >= 2 && p.bike.gels <= 5);
  assert.ok(p.run.gels >= 3);
  assert.equal(p.sweat, null);
});

test('gel times are in order, on 5-minute marks and clear of the last 10 minutes', () => {
  for (const n of [1, 2, 3, 5, 8, 30, 60]) {
    for (const minutes of [15, 45, 90, 165, 240]) {
      const t = F.spread(n, minutes);
      assert.ok(t.length >= 1 && t.length <= n);
      for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1]);
      assert.ok(t.every((x) => x % 5 === 0 && x >= 5));
      assert.ok(t[t.length - 1] <= Math.max(5, minutes - 10), `n=${n} minutes=${minutes} last=${t[t.length - 1]}`);
    }
  }
  assert.deepEqual(F.spread(0, 100), []);
});

test('a tiny serve that cannot reach the target gives fewer doses and a warning, never more carbs', () => {
  const chew = { id: 'c', name: 'Tiny chew', kind: 'chew', carbs: 4, sodium: 10 };
  const p = F.planFuel({ ...base, gut: 90, gel: chew, drink: null });
  assert.ok(p.bike.gels <= Math.floor((165 - 10) / 5));
  assert.ok(p.bike.carbsPerHour <= 90);
  assert.ok(p.warnings.some((w) => /serve is small/.test(w)));
});

test('a product with a blank number is refused, not read as zero', () => {
  assert.equal(F.planFuel({ ...base, drink: { ...DRINK, carbs: null } }).ok, false);
  assert.equal(F.planFuel({ ...base, drink: { ...DRINK, sodium: null } }).ok, false);
  assert.equal(F.planFuel({ ...base, gel: { ...GEL, sodium: null } }).ok, false);
});

test('a low gut figure gets a training warning and stays capped', () => {
  const p = F.planFuel({ ...base, gut: 20 });
  assert.ok(p.warnings.some((w) => /Training your gut/.test(w)));
  assert.ok(p.bike.carbsPerHour <= 20);
});

test('sodium on the labels shows as product information, and no target or top-up is worked out', () => {
  const p = F.planFuel({ ...base, heat: 'hot', drink: null });
  assert.ok(p.bike.sodiumFromProducts >= 0);
  assert.equal('sodiumTarget' in p.bike, false);
  assert.equal('sodiumShort' in p.bike, false);
  const d = F.planFuel({ ...base, drinkServings: 2 });
  assert.equal(d.bike.sodiumFromProducts, Math.round((2 * DRINK.sodium + (d.bike.gels * GEL.sodium) / (base.bikeMin / 60)) / 10) * 10, 'it sums the label figures for the servings planned');
});

test('bad inputs are refused, not planned', () => {
  const p = F.planFuel({ ...base, bikeMin: null, runMin: 5, gut: 300, sweat: 9, gel: null });
  assert.equal(p.ok, false);
  assert.deepEqual(p.errors.map((e) => e.field).sort(), ['bikeMin', 'gel', 'gut', 'runMin', 'sweat']);
});

test('a blank gut figure is refused, never read as zero', () => {
  const p = F.planFuel({ ...base, gut: null });
  assert.equal(p.ok, false);
  assert.deepEqual(p.errors.map((e) => e.field), ['gut']);
  assert.equal(F.planFuel({ ...base, gut: NaN }).ok, false);
  assert.equal(F.planFuel({ ...base, bikeMin: '' }).ok, false);
});

test('the carb list is 20 to 50 g in 5 g steps (RD-018)', () => {
  assert.deepEqual(F.carbSteps(), [20, 25, 30, 35, 40, 45, 50]);
  assert.deepEqual(F.CARB_PICK, { min: 20, max: 50, step: 5 });
});

test('every carb step is a plannable gel and drink, and the gut cap still holds (RD-018)', () => {
  for (const g of F.carbSteps()) {
    for (const gut of [30, 50, 70]) {
      // As a gel or chew serve.
      const gel = { ...GEL, carbs: g };
      const pg = F.planFuel({ ...base, gut, gel });
      assert.ok(pg.ok, 'gel ' + g + ': ' + JSON.stringify(pg.errors));
      assert.ok(carbsTaken('bike', pg, gel) <= gut + 1e-9, `gel ${g} g: bike over gut ${gut}`);
      assert.ok(carbsTaken('run', pg, gel) <= gut + 1e-9, `gel ${g} g: run over gut ${gut}`);
      // As a drink serve (per 500 ml).
      const drink = { ...DRINK, carbs: g };
      const pd = F.planFuel({ ...base, gut, drink });
      assert.ok(pd.ok, 'drink ' + g + ': ' + JSON.stringify(pd.errors));
      assert.ok(carbsTaken('bike', pd, GEL) <= gut + 1e-9, `drink ${g} g: bike over gut ${gut}`);
      assert.ok(pd.bike.carbsPerHour <= gut && pd.run.carbsPerHour <= gut);
    }
  }
});

test('describeProducts says what the plan uses, with carbs, and leaves out what it cannot read (RD-026)', () => {
  assert.equal(F.describeProducts(GEL, DRINK), 'The plan uses Gel at 25g a serve and Sports drink at 30g per 500 ml.');
  assert.equal(F.describeProducts(GEL, null), 'The plan uses Gel at 25g a serve, with water only.');
  assert.equal(F.describeProducts(CHEWS, DRINK), 'The plan uses Chews, 3 pieces at 24g a serve and Sports drink at 30g per 500 ml.');
});

test('describeProducts never shows a blank as 0 or null (RD-026)', () => {
  const blankGel = { ...GEL, carbs: null };
  const t = F.describeProducts(blankGel, DRINK);
  assert.ok(!/null|NaN|undefined| 0 g /.test(t), t);
  assert.match(t, /^The plan uses Gel and Sports drink/);
  const blankDrink = { ...DRINK, carbs: null, serveMl: null };
  const t2 = F.describeProducts(GEL, blankDrink);
  assert.ok(!/null|NaN|undefined/.test(t2), t2);
  assert.equal(t2, 'The plan uses Gel at 25g a serve and Sports drink.');
  // A drink with no carbs (an electrolyte drink) is a real 0, so it is shown.
  assert.equal(F.describeProducts(GEL, { ...DRINK, carbs: 0 }), 'The plan uses Gel at 25g a serve and Sports drink at 0g per 500 ml.');
  // A gel with 0 carbs is not a plannable gel, so its figure is left out.
  assert.ok(!/ 0g a serve/.test(F.describeProducts({ ...GEL, carbs: 0 }, DRINK)));
  assert.equal(F.describeProducts(null, null), 'The plan uses no gel or chew, with water only.');
});

test('the starter products are generic and carry no "typical" tag in their names', () => {
  F.DEFAULT_PRODUCTS.forEach((p) => assert.ok(!/typical/i.test(p.name), p.name));
  assert.deepEqual(F.DEFAULT_PRODUCTS.map((p) => p.name), ['Gel', 'Sports drink', 'Chews, 3 pieces']);
});

test('every carb pick on the fuel step stays under the gut figure (RD-009)', () => {
  const base = { distance: '70.3', bikeMin: 160, runMin: 100, heat: 'warm', sweat: null };
  const gelBase = F.DEFAULT_PRODUCTS[0];
  const drinkBase = F.DEFAULT_PRODUCTS[1];
  for (const gut of [30, 45, 60, 90]) {
    for (const g of F.pickOptions('gel', 22)) {
      for (const d of F.pickOptions('drink', 33)) {
        const p = F.planFuel({ ...base, gut, gel: { ...gelBase, carbs: g }, drink: { ...drinkBase, carbs: d } });
        assert.ok(p.ok, 'plan ok for gut ' + gut);
        assert.ok(p.bike.carbsPerHour <= gut, 'bike ' + p.bike.carbsPerHour + ' over gut ' + gut + ' with gel ' + g + ' drink ' + d);
        assert.ok(p.run.carbsPerHour <= gut, 'run ' + p.run.carbsPerHour + ' over gut ' + gut + ' with gel ' + g + ' drink ' + d);
      }
    }
  }
});

test('pickOptions offers the loads and keeps an off-list figure, and ignores a blank (RD-009)', () => {
  assert.deepEqual(F.pickOptions('gel', 25), [20, 25, 30, 40]);
  assert.deepEqual(F.pickOptions('gel', 22), [20, 22, 25, 30, 40]);
  for (const bad of [null, undefined, NaN, 0, -5, '25']) assert.deepEqual(F.pickOptions('drink', bad), [20, 30, 40, 60]);
});

test('the gel times and their count are what they were before km was shown beside them (RD-025)', () => {
  const base = { heat: 'warm', gut: 60, sweat: null, gel: GEL, drink: DRINK };
  const a = F.planFuel({ ...base, distance: '70.3', bikeMin: 161, runMin: 114 });
  // Re-pinned 4 Dec 2026 (RD-005): the drink now counts as the servings picked (one serving, 30 g an hour, by default), not a share of
  // a worked-out fluid amount, so the gel count on the bike changes. The run times and the Olympic times did not.
  assert.deepEqual(a.bike.gelTimes, [30, 80, 130]);
  assert.deepEqual(a.run.gelTimes, [15, 40, 65, 90]);
  assert.equal(a.distance, '70.3');
  const b = F.planFuel({ ...base, distance: 'standard', bikeMin: 70, runMin: 45 });
  assert.deepEqual(b.bike.gelTimes, [35]);
  assert.deepEqual(b.run.gelTimes, []);
});

test('plainName drops a trailing "(typical)" tag from a name saved by an older version', () => {
  assert.equal(F.plainName('Gel (typical)'), 'Gel');
  assert.equal(F.plainName('Sports drink (typical)'), 'Sports drink');
  assert.equal(F.plainName('Gel'), 'Gel');
  assert.equal(F.plainName('Typical gel brand'), 'Typical gel brand');
  assert.equal(F.plainName(null), null);
  assert.equal(F.plainName(undefined), undefined);
});

test('your own gel times are used on each leg: first, then every so many minutes, clear of the last 10 minutes (RD-031)', () => {
  // A gut figure of 80: four gels plus the drink come to about 72 g an hour, which 70 would refuse.
  // A glucose and fructose mix, so the carb mix gate (RD-005) lets the athlete's own times pass 60 g an hour.
  const p = F.planFuel({ ...base, ...MIX, gut: 80, timing: { bike: { first: 30, every: 40 }, run: { first: 20, every: 30 } } });
  assert.ok(p.ok);
  assert.deepEqual(p.bike.gelTimes, [30, 70, 110, 150]); // 165 min bike: 150 is the last before 155
  assert.deepEqual(p.run.gelTimes, [20, 50, 80]); // 113 min run: 110 would be in the last 10 minutes
  assert.equal(p.bike.gels, 4);
  assert.equal(p.carry.bikeGels, 4);
  assert.deepEqual(p.timingUsed, { bike: true, run: true });
  assert.deepEqual(p.timingNote, { bike: '', run: '' });
  // Every time is inside the leg and clear of its last 10 minutes.
  for (const t of p.bike.gelTimes) assert.ok(t >= 1 && t <= 165 - 10);
  for (const t of p.run.gelTimes) assert.ok(t >= 1 && t <= 113 - 10);
});

test('your own gel times never take carbs past the gut figure: they are refused and the suggested times stay (RD-031, RD-02-A1)', () => {
  const plain = F.planFuel(base);
  // A gel every 10 minutes on the bike is far past a 70 g gut figure.
  const p = F.planFuel({ ...base, timing: { bike: { first: 10, every: 10 }, run: { first: 5, every: 5 } } });
  assert.ok(p.ok);
  assert.deepEqual(p.bike.gelTimes, plain.bike.gelTimes);
  assert.deepEqual(p.run.gelTimes, plain.run.gelTimes);
  assert.equal(p.timingUsed.bike, false);
  assert.match(p.timingNote.bike, /over your gut figure of 70 g/);
  assert.match(p.timingNote.run, /over your gut figure of 70 g/);
  // Across many timings, gut figures and gels, the cap always holds.
  for (const gut of [0, 30, 60, 90, 120]) {
    for (const every of [5, 10, 15, 20, 30, 45, 60, 120]) {
      for (const gel of [GEL, CHEWS, { id: 'big', name: 'Big gel', kind: 'gel', carbs: 40, sodium: 100 }]) {
        const q = F.planFuel({ ...base, gut, gel, timing: { bike: { first: 15, every }, run: { first: 15, every } } });
        assert.ok(q.ok);
        assert.ok(carbsTaken('bike', q, gel) <= gut + 1e-9, `bike gut ${gut} every ${every}`);
        assert.ok(carbsTaken('run', q, gel) <= gut + 1e-9, `run gut ${gut} every ${every}`);
      }
    }
  }
});

test('unreadable or half-filled gel timing is refused with a message, and a blank is never zero (RD-031)', () => {
  const plain = F.planFuel(base);
  const cases = [
    [{ first: 30, every: null }, /Enter both/],
    [{ first: null, every: 30 }, /Enter both/],
    [{ first: 0, every: 30 }, /first gel time as h:mm/],
    [{ first: 30.5, every: 30 }, /first gel time as h:mm/],
    [{ first: 30, every: 2 }, /whole minutes, 5 to 120/],
    [{ first: 30, every: 121 }, /whole minutes, 5 to 120/],
    [{ first: 30, every: NaN }, /whole minutes, 5 to 120/],
    [{ first: 160, every: 30 }, /at least 10 minutes before the end/]
  ];
  for (const [bike, msg] of cases) {
    const p = F.planFuel({ ...base, timing: { bike } });
    assert.ok(p.ok);
    assert.match(p.timingNote.bike, msg, JSON.stringify(bike));
    assert.deepEqual(p.bike.gelTimes, plain.bike.gelTimes, JSON.stringify(bike));
  }
  // Both blank means the suggested times, with no message.
  const none = F.planFuel({ ...base, timing: { bike: { first: null, every: null }, run: null } });
  assert.deepEqual(none.bike.gelTimes, plain.bike.gelTimes);
  assert.deepEqual(none.timingNote, { bike: '', run: '' });
  assert.deepEqual(none.suggested.bike, plain.bike.gelTimes);
});

test('an unknown distance is refused with "Pick Sprint, Olympic, 70.3 or Ironman." (the stored value stays "standard")', () => {
  const base = { distance: 'triple', bikeMin: 165, runMin: 115, heat: 'warm', gut: 60, sweat: null, gel: F.DEFAULT_PRODUCTS[0], drink: F.DEFAULT_PRODUCTS[1] };
  const bad = F.planFuel(base);
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.find((e) => e.field === 'distance').message, 'Pick Sprint, Olympic, 70.3 or Ironman.');
  assert.equal(F.planFuel({ ...base, distance: 'standard' }).ok, true);
});

test('the optional gel before the swim comes from one named number, and the sentence still reads the same', () => {
  const plan = F.planFuel({ distance: '70.3', bikeMin: 110, runMin: 45, heat: 'warm', gut: 70, sweat: null, gel: F.DEFAULT_PRODUCTS[0], drink: F.DEFAULT_PRODUCTS[1] });
  assert.equal(plan.preRaceMin, 15);
  assert.equal(plan.preRace, 'Optional: a gel about 15 minutes before the swim start, if you have practised it.');
  assert.equal(plan.bike.carbsPerHour <= 70 && plan.run.carbsPerHour <= 70, true, 'it adds nothing to a leg, so the gut cap is untouched');
});

// Sprint and Ironman (18 Nov 2026). The ceilings for them are placeholders marked UNCHECKED in fuel.js; these tests pin
// the safety rules, which must hold whatever the ceilings turn out to be.
test('every distance has a carb ceiling, and sprint and Ironman plans keep the gut cap', () => {
  assert.deepEqual(Object.keys(F.CARB_CEILING).sort(), ['70.3', 'ironman', 'sprint', 'standard']);
  for (const distance of ['sprint', 'ironman']) {
    const [bikeMin, runMin] = distance === 'sprint' ? [35, 22] : [380, 270];
    for (const gut of [0, 30, 60, 90, 120]) {
      for (const heat of ['mild', 'warm', 'hot']) {
        for (const sweat of [null, 0.5, 1.4]) {
          const p = F.planFuel({ ...base, distance, bikeMin, runMin, gut, heat, sweat });
          assert.ok(p.ok, JSON.stringify(p.errors));
          assert.ok(p.bike.carbsPerHour <= gut && p.run.carbsPerHour <= gut, `${distance} gut ${gut}`);
          assert.ok(p.bike.carbsPerHour <= F.CARB_CEILING[distance].bike && p.run.carbsPerHour <= F.CARB_CEILING[distance].run);
        }
      }
    }
  }
});

test('an Ironman and a sprint time are accepted, and a blank or absurd one is still refused, never read as zero', () => {
  assert.equal(F.planFuel({ ...base, distance: 'ironman', bikeMin: 900, runMin: 540 }).ok, true, '15:00 bike and 9:00 run, the top of both limits');
  assert.equal(F.planFuel({ ...base, distance: 'sprint', bikeMin: 25, runMin: 16 }).ok, true, 'a fast sprint');
  for (const [field, bad] of [['bikeMin', 901], ['bikeMin', 19], ['bikeMin', null], ['bikeMin', 0], ['runMin', 541], ['runMin', 14], ['runMin', null], ['runMin', '']]) {
    const r = F.planFuel({ ...base, [field]: bad });
    assert.equal(r.ok, false, `${field} ${bad}`);
    assert.ok(r.errors.some((e) => e.field === field));
  }
  assert.match(F.planFuel({ ...base, bikeMin: 1000 }).errors[0].message, /0:20 and 15:00/);
  assert.match(F.planFuel({ ...base, runMin: 600 }).errors[0].message, /0:15 and 9:00/);
});

test('a long Ironman bike gives many gels, none in the last 10 minutes of a leg, and gel times never pass the gut figure', () => {
  const p = F.planFuel({ ...base, ...MIX, distance: 'ironman', bikeMin: 380, runMin: 270, gut: 80 });
  assert.ok(p.bike.gels > 8);
  for (const t of p.bike.gelTimes) assert.ok(t <= 380 - F.END_GAP);
  for (const t of p.run.gelTimes) assert.ok(t <= 270 - F.END_GAP);
});

// Pace feeds nutrition (RD-05-A1): the times pacing hands over must never be refused by the nutrition limits.
// This sweeps the extremes of every input pacing accepts, for all four distances. A slow Ironman can run to about 14 h
// on the bike and 8 h 15 on the run, so BIKE_MIN and RUN_MIN in fuel.js have to reach that far.
test('every valid pacing plan gives times that nutrition accepts, at the extremes of every pacing input (18 Nov 2026)', () => {
  const P = require('../public/js/pace.js');
  const L = P.LIMITS;
  let checked = 0;
  for (const distance of Object.keys(P.LEGS)) {
    for (const mode of ['power', 'hr', 'effort']) {
      for (const course of ['flat', 'hilly']) {
        for (const heat of ['mild', 'hot']) {
          for (const ftp of [L.ftp[0], L.ftp[1]]) {
            for (const weight of [L.weight[0], L.weight[1]]) {
              for (const runThreshold of [L.runThreshold[0], L.runThreshold[1]]) {
                for (const steadySpeed of [L.steadySpeed[0], L.steadySpeed[1]]) {
                  const pace = P.planPace({ distance, mode, course, heat, css: 100, ftp, ftpRecent: false, runThreshold, weight, bikeLthr: 160, runLthr: 170, steadySpeed });
                  assert.ok(pace.ok, JSON.stringify(pace.errors));
                  const m = P.midSplits(pace);
                  const plan = F.planFuel({ ...base, distance, bikeMin: m.bike, runMin: m.run, heat });
                  assert.ok(plan.ok, `${distance} ${mode} ${course} ${heat} ftp ${ftp} ${weight} kg run ${runThreshold}: bike ${m.bike} run ${m.run} refused: ${JSON.stringify(plan.errors)}`);
                  checked++;
                }
              }
            }
          }
        }
      }
    }
  }
  assert.ok(checked >= 500, 'the sweep really ran: ' + checked);
});

test('the gut explanation says the figure is entered, never worked out, and the plan never passes it, with no figure of its own (RD-012)', () => {
  const text = F.GUT_EXPLAIN.join(' ');
  assert.ok(Array.isArray(F.GUT_EXPLAIN) && F.GUT_EXPLAIN.every((t) => typeof t === 'string' && t.trim()));
  assert.match(text, /does not work it out/);
  assert.match(text, /never goes above it/);
  assert.match(text, /coach or a dietitian/);
  assert.doesNotMatch(text, /\d/, 'no number: every figure in the app lives in pace.js or fuel.js and is UNCHECKED');
  assert.doesNotMatch(text, /calculated for you|we calculate/i);
});

// ---------- the carb mix gate (RD-005, decided 4 Dec 2026) ----------
// Above 60 g/h on the bike only on a leg over 2.5 h with every carbohydrate product confirmed as a glucose and fructose mix.
// The gut cap sits on top of it. It is a bike rule: the source (the 2026 UCI cycling statement) gives no run figure.

const MULTI_GEL = { ...GEL, carbType: 'multi' };
const MULTI_DRINK = { ...DRINK, carbType: 'multi' };
const long = { ...base, gut: 90, bikeMin: 200 };

test('the carb mix gate: starter products, with no carb type, hold a long 70.3 bike leg to 60 g/h and say why', () => {
  const p = F.planFuel(long);
  assert.equal(p.bike.target, 60);
  assert.equal(p.bike.mixLimited, true);
  assert.ok(p.bike.carbsPerHour <= 60);
  assert.ok(p.warnings.some((w) => /glucose and fructose/.test(w) && /Edit my products/.test(w)));
});

test('the carb mix gate: a confirmed mix in the gel and the drink lets a long bike leg reach the ceiling, never past the gut figure', () => {
  const p = F.planFuel({ ...long, gel: MULTI_GEL, drink: MULTI_DRINK });
  assert.equal(p.bike.target, 90);
  assert.equal(p.bike.mixLimited, false);
  assert.ok(carbsTaken('bike', p, MULTI_GEL) <= 90 + 1e-9);
  for (const gut of [61, 70, 75, 90]) {
    const q = F.planFuel({ ...long, gut, gel: MULTI_GEL, drink: MULTI_DRINK });
    assert.equal(q.bike.target, Math.min(90, gut));
    assert.ok(carbsTaken('bike', q, MULTI_GEL) <= gut + 1e-9, 'gut ' + gut);
  }
});

test('the carb mix gate: every product used has to be confirmed, so one unconfirmed product holds the leg at 60', () => {
  assert.equal(F.planFuel({ ...long, gel: MULTI_GEL, drink: DRINK }).bike.target, 60, 'drink not confirmed');
  assert.equal(F.planFuel({ ...long, gel: GEL, drink: MULTI_DRINK }).bike.target, 60, 'gel not confirmed');
  assert.equal(F.planFuel({ ...long, gel: MULTI_GEL, drink: { ...DRINK, carbType: 'single' } }).bike.target, 60, 'one sugar');
  assert.equal(F.planFuel({ ...long, gel: { ...GEL, carbType: 'single' }, drink: MULTI_DRINK }).bike.target, 60, 'one sugar gel');
});

test('the carb mix gate: no drink, or a drink with no carbs, needs no mix from the drink', () => {
  assert.equal(F.planFuel({ ...long, gel: MULTI_GEL, drink: null }).bike.target, 90);
  assert.equal(F.planFuel({ ...long, gel: MULTI_GEL, drink: { ...DRINK, carbs: 0 } }).bike.target, 90);
});

test('the carb mix gate: a bike leg of 2 h 30 or less never goes above 60, even with a confirmed mix', () => {
  for (const bikeMin of [60, 100, 149, 150]) {
    const p = F.planFuel({ ...long, bikeMin, gel: MULTI_GEL, drink: MULTI_DRINK });
    assert.equal(p.bike.target, 60, 'bikeMin ' + bikeMin);
    assert.equal(p.bike.mixLimited, true);
    assert.ok(p.warnings.some((w) => /2 h 30 or less/.test(w)));
  }
  assert.equal(F.planFuel({ ...long, bikeMin: 151, gel: MULTI_GEL, drink: MULTI_DRINK }).bike.target, 90, 'over 2 h 30');
});

test('the carb mix gate: a blank, odd or mixed-case carb type is never read as a mix', () => {
  for (const carbType of [undefined, null, '', 'MULTI', 'Multi', 'multi ', 1, true, {}, [], 'both']) {
    assert.equal(F.carbTypeOf({ carbType }), 'unknown', String(carbType));
    assert.equal(F.planFuel({ ...long, gel: { ...GEL, carbType }, drink: MULTI_DRINK }).bike.target, 60, String(carbType));
  }
  assert.equal(F.carbTypeOf(null), 'unknown');
  assert.equal(F.carbTypeOf(undefined), 'unknown');
  assert.equal(F.carbTypeOf({ carbType: 'multi' }), 'multi');
  assert.equal(F.carbTypeOf({ carbType: 'single' }), 'single');
});

test('the carb mix gate: it says nothing when the gut figure or the distance already holds the target at or below 60', () => {
  const lowGut = F.planFuel({ ...long, gut: 45 });
  assert.equal(lowGut.bike.target, 45);
  assert.equal(lowGut.bike.mixLimited, false);
  assert.ok(!lowGut.warnings.some((w) => /glucose and fructose/.test(w)));
  const olympic = F.planFuel({ ...long, distance: 'standard', bikeMin: 80 });
  assert.equal(olympic.bike.target, 60);
  assert.equal(olympic.bike.mixLimited, false);
});

test('the carb mix gate: it is a bike rule only, so the run leg is unchanged for starter products', () => {
  const p = F.planFuel({ ...long, distance: 'ironman', bikeMin: 380, runMin: 270 });
  assert.equal(p.bike.target, 60);
  assert.equal(p.run.target, 60);
  const q = F.planFuel({ ...long, distance: 'ironman', bikeMin: 380, runMin: 270, gel: MULTI_GEL, drink: MULTI_DRINK });
  assert.equal(q.run.target, 60);
});

test('the carb mix gate: with every mix, distance, gut figure and bike time, carbs never pass the gut figure or the gate', () => {
  for (const distance of ['sprint', 'standard', '70.3', 'ironman']) {
    for (const gut of [0, 30, 59, 60, 61, 90, 120]) {
      for (const bikeMin of [30, 150, 151, 400]) {
        for (const [gel, drink] of [[GEL, DRINK], [MULTI_GEL, MULTI_DRINK], [MULTI_GEL, DRINK], [MULTI_GEL, null]]) {
          const p = F.planFuel({ ...base, distance, gut, bikeMin, gel, drink });
          assert.ok(p.ok, JSON.stringify(p.errors));
          assert.ok(carbsTaken('bike', p, gel) <= gut + 1e-9, 'gut');
          const confirmed = bikeMin > 150 && gel.carbType === 'multi' && (!drink || drink.carbType === 'multi');
          if (!confirmed) assert.ok(carbsTaken('bike', p, gel) <= 60 + 1e-9, `${distance} gut ${gut} bike ${bikeMin}: gate`);
        }
      }
    }
  }
});

test('the carb mix gate: a blank bike time is still refused, never read as zero or as over 2 h 30', () => {
  for (const bikeMin of [null, undefined, NaN, '']) {
    const p = F.planFuel({ ...long, bikeMin, gel: MULTI_GEL, drink: MULTI_DRINK });
    assert.equal(p.ok, false, String(bikeMin));
    assert.ok(p.errors.some((e) => e.field === 'bikeMin'));
  }
});

// ---------- the carb mix gate and the athlete's own gel times (reviewer finding, 4 Dec 2026) ----------
// The gut check alone let own bike times carry the plan past 60 g/h with no confirmed mix.

const bikeOwn = (first, every) => ({ bike: { first, every }, run: { first: null, every: null } });

test('own gel times: over 60 g/h on the bike with no confirmed mix are refused, and the suggested times stay', () => {
  // 7 gels of 25 g in 200 min plus the starter drink is about 89 g/h: under the gut figure of 90, over the gate.
  const p = F.planFuel({ ...long, timing: bikeOwn(10, 30) });
  assert.equal(p.timingUsed.bike, false);
  assert.match(p.timingNote.bike, /glucose and fructose/);
  assert.ok(p.bike.carbsPerHour <= 60, 'the plan stayed at the gate: ' + p.bike.carbsPerHour);
  assert.deepEqual(p.bike.gelTimes, p.suggested.bike);
});

test('own gel times: at or under 60 g/h with no confirmed mix are accepted', () => {
  const p = F.planFuel({ ...long, timing: bikeOwn(30, 60) });
  assert.equal(p.timingUsed.bike, true);
  assert.equal(p.timingNote.bike, '');
  assert.ok(p.bike.carbsPerHour <= 60);
});

test('own gel times: a confirmed mix on a long bike leg lets own times pass 60, up to the gut figure and no further', () => {
  const ok = F.planFuel({ ...long, gel: MULTI_GEL, drink: MULTI_DRINK, timing: bikeOwn(10, 30) });
  assert.equal(ok.timingUsed.bike, true);
  assert.ok(ok.bike.carbsPerHour > 60 && ok.bike.carbsPerHour <= 90);
  const over = F.planFuel({ ...long, gel: MULTI_GEL, drink: MULTI_DRINK, gut: 70, timing: bikeOwn(10, 30) });
  assert.equal(over.timingUsed.bike, false);
  assert.match(over.timingNote.bike, /gut figure/);
  assert.ok(over.bike.carbsPerHour <= 70);
});

test('own gel times: on a bike leg of 2 h 30 or less they never pass 60, even with a confirmed mix', () => {
  // 150 min, gut 120, a 40 g gel every 20 min is about 120 g/h before the drink.
  const big = { ...MULTI_GEL, carbs: 40 };
  const p = F.planFuel({ ...base, gut: 120, bikeMin: 150, gel: big, drink: null, timing: bikeOwn(10, 20) });
  assert.equal(p.timingUsed.bike, false);
  assert.match(p.timingNote.bike, /glucose and fructose/);
  assert.ok(p.bike.carbsPerHour <= 60);
});

test('own gel times: with every mix, distance, gut figure, bike time and timing, carbs never pass the gut figure or the gate', () => {
  const timings = [undefined, bikeOwn(5, 5), bikeOwn(10, 15), bikeOwn(10, 30), bikeOwn(20, 45), bikeOwn(30, 120)];
  for (const distance of ['sprint', 'standard', '70.3', 'ironman']) {
    for (const gut of [30, 60, 61, 90, 120]) {
      for (const bikeMin of [60, 150, 151, 400]) {
        for (const [gel, drink] of [[GEL, DRINK], [MULTI_GEL, MULTI_DRINK], [MULTI_GEL, null]]) {
          for (const timing of timings) {
            const p = F.planFuel({ ...base, distance, gut, bikeMin, gel, drink, timing });
            assert.ok(p.ok, JSON.stringify(p.errors));
            const carbs = carbsTaken('bike', p, gel);
            assert.ok(carbs <= gut + 1e-9, `gut ${gut} bike ${bikeMin} ${JSON.stringify(timing)}: ${carbs}`);
            const open = bikeMin > 150 && gel.carbType === 'multi' && (!drink || drink.carbType === 'multi');
            if (!open) assert.ok(carbs <= 60 + 1e-9, `gate ${distance} gut ${gut} bike ${bikeMin} ${JSON.stringify(timing)}: ${carbs}`);
          }
        }
      }
    }
  }
});

test('the fuelling stance line is the owner\'s approved wording, and sets no figure (RD-087)', () => {
  assert.equal(F.ADVICE_NOTE, 'A planning guide built from your own numbers. Not medical advice or a nutrition prescription. Take questions about your plan to a coach or sports dietitian. Stop and get medical help for serious, unusual or worsening symptoms.');
  assert.doesNotMatch(F.ADVICE_NOTE, /\d/);
});

// RD-034 (1 Jan 2027): a high gut figure gets a question, never a block or a change to the plan.
test('a gut figure over 60 is warned about, 60 is not, and the plan is still made', () => {
  const at = (gut) => F.planFuel({ distance: '70.3', bikeMin: 160, runMin: 110, heat: 'warm', gut, sweat: 0.8, gel: { name: 'Gel', carbs: 25, sodium: 50 }, drink: null });
  const warned = (p) => p.warnings.some((w) => /over 60 g an hour/.test(w));
  assert.equal(warned(at(61)), true);
  assert.equal(warned(at(60)), false);
  assert.equal(at(90).ok, true);
  assert.equal(at(90).bike.carbsPerHour, at(61).bike.carbsPerHour, 'the warning moves nothing');
});

// RD-005, owner decisions of 1 January 2027.
test('a sprint bike leg is held at 30 g an hour, whatever the gut figure', () => {
  const gel = { name: 'Gel', carbs: 25, sodium: 50, carbType: 'multi' };
  const p = F.planFuel({ distance: 'sprint', bikeMin: 40, runMin: 25, heat: 'warm', gut: 90, sweat: null, gel, drink: null });
  assert.equal(p.bike.target, 30);
  assert.ok(p.bike.carbsPerHour <= 30);
});

test('there is no typical sweat rate, and an older typical figure is never shown', () => {
  assert.equal('TYPICAL_SWEAT' in F, false);
  const old = { sweat: 0.8, sweatTypical: true, warnings: ['Sweat rate is a typical value for warm weather. It is shown for context only.', 'Another'] };
  assert.equal(F.ownSweat(old), null);
  assert.deepEqual(F.planWarnings(old), ['Another']);
  assert.equal(F.ownSweat({ sweat: 0.9, sweatTypical: false }), 0.9);
  assert.equal(F.ownSweat({ sweat: null }), null);
});

// Owner, 1 Jan 2027: own gel times may not take a Sprint bike past its ceiling.
test('own gel times are held to the Sprint bike ceiling, and other distances are as before', () => {
  const at = (distance, every) => F.planFuel({ distance, bikeMin: 45, runMin: 28, heat: 'warm', gut: 75, sweat: null, gel: F.DEFAULT_PRODUCTS[0], drink: null, timing: { bike: { first: 10, every }, run: { first: null, every: null } } });
  const over = at('sprint', 30); // one 25 g gel in 45 minutes is 33 g an hour
  assert.match(over.timingNote.bike, /A Sprint plan holds the bike to 30 g/);
  assert.equal(over.bike.gels, 0, 'the suggested times stay');
  assert.equal(at('standard', 30).timingNote.bike, '');
  assert.equal(at('standard', 30).bike.gels, 1);
});
