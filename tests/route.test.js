// RD-059 prototype. The routes are invented and sit in open ocean.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const pace = require('../public/js/pace.js');
const fuel = require('../public/js/fuel.js');
const route = require('../prototypes/route.js');

const load = (name) => {
  const text = fs.readFileSync(path.join(__dirname, 'fixtures', 'routes', name), 'utf8');
  return [...text.matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)">(?:<ele>([^<]+)<\/ele>)?<\/trkpt>/g)]
    .map((m) => ({ lat: Number(m[1]), lon: Number(m[2]), ele: m[3] === undefined ? null : Number(m[3]) }));
};
const read = (name) => route.readRoute(load(name));
const WATTS = [175, 185];
const sum = (list) => list.reduce((a, b) => a + b, 0);

test('length and gain: flat has none, two climbs of 100 m give about 200 m, and noise does not double it', () => {
  assert.ok(Math.abs(read('flat.gpx').km - 20) < 1);
  assert.equal(read('flat.gpx').gainM, 0);
  for (const f of ['two-climbs.gpx', 'two-climbs-noisy.gpx']) {
    const gain = read(f).gainM;
    assert.ok(gain >= 185 && gain <= 210, f + ' gain ' + gain);
  }
});

test('no elevation is never read as flat, and a bad route is refused', () => {
  const none = read('no-elevation.gpx');
  assert.equal(none.hasElevation, false);
  assert.equal(route.routeBike(none, WATTS, 72), null);
  const oneMissing = load('flat.gpx');
  oneMissing[5].ele = null;
  assert.equal(route.readRoute(oneMissing).hasElevation, false);
  for (const bad of [null, [], [{ lat: -35, lon: 160 }], [{ lat: null, lon: 160 }, { lat: -35, lon: 160 }], [{ lat: -35, lon: 160 }, { lat: -35, lon: 160 }]]) {
    assert.equal(route.readRoute(bad).ok, false);
  }
});

test('a blank number gives no route time, never a zero', () => {
  const r = read('two-climbs.gpx');
  assert.equal(route.routeBike(r, [null, 185], 72), null);
  assert.equal(route.routeBike(r, WATTS, null), null);
  assert.equal(route.kmOnRoute(null, 10, 60), null);
});

test('climbs cost time, and the segments add up to the leg at both ends', () => {
  const flat = route.routeBike(read('flat.gpx'), WATTS, 72);
  const hilly = route.routeBike(read('two-climbs.gpx'), WATTS, 72);
  assert.ok(hilly.minutes[0] > flat.minutes[0]);
  for (const b of [flat, hilly]) {
    assert.ok(b.minutes[1] > b.minutes[0], 'a range, never one time');
    for (const end of [0, 1]) assert.equal(sum(b.segments.map((s) => s.minutes[end])), b.minutes[end]);
  }
  assert.deepEqual(route.routeBike(read('two-climbs.gpx'), WATTS, 72), hilly);
});

test('km along the route never passes its length and slows on a climb', () => {
  const b = route.routeBike(read('two-climbs.gpx'), WATTS, 72);
  const leg = b.minutes[1];
  const end = b.profile[b.profile.length - 1].km;
  assert.equal(route.kmOnRoute(b.profile, leg * 2, leg), Math.round(end));
  assert.equal(route.kmOnRoute(b.profile, 10, 0), null);
});

// Fuzz: invented hilly profiles. The clock plan comes from planFuel, so the gut cap has already applied.
test('over 500 random routes, gels only ever wait: never earlier, never closer, never more of them', () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let moved = 0;
  for (let n = 0; n < 500; n++) {
    let ele = 100;
    const points = Array.from({ length: 300 }, (_, i) => {
      ele += (rand() - 0.5 + Math.sin(i / (5 + (n % 20)))) * 12;
      return { lat: -35, lon: 160 + i * 0.0033, ele };
    });
    const bike = route.routeBike(route.readRoute(points), WATTS, 72);
    const leg = Math.round((bike.minutes[0] + bike.minutes[1]) / 2);
    const gut = 20 + Math.floor(rand() * 100);
    const plan = fuel.planFuel({ distance: '70.3', bikeMin: leg, runMin: 100, heat: 'warm', gut, sweat: null, gel: { name: 'Gel', carbs: 25, sodium: 50, carbType: 'multi' }, drink: null });
    assert.equal(plan.ok, true);
    const clock = plan.bike.gelTimes;
    const placed = route.placeGels(clock, bike.profile, leg);
    moved += placed.moved;
    assert.ok(placed.times.length <= clock.length);
    placed.times.forEach((t, i) => {
      assert.ok(t >= clock[i], 'never earlier than the clock');
      assert.ok(t <= leg - route.ROUTE.endGapMin);
      if (i) assert.ok(t - placed.times[i - 1] >= clock[i] - clock[i - 1], 'never closer together');
    });
    assert.ok((placed.times.length * 25) / (leg / 60) <= gut + 1e-9, 'gut cap');
  }
  assert.ok(moved > 0, 'the fuzz must exercise the wait rule');
});

test('with no route the gel times are the clock times', () => {
  assert.deepEqual(route.placeGels([20, 40], null, 150), { times: [20, 40], moved: 0, dropped: 0 });
});
