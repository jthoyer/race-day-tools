/*
 * RD-059 prototype: route maths for a cycling version. Node only. No DOM, no network.
 *
 * Nothing under public/ loads this file, so it changes nothing an athlete sees. It waits on the go or no-go (RD-062).
 * Every figure in ROUTE is UNCHECKED. If the go is yes, move them to the top of pace.js and fuel.js.
 *
 * Terrain evidence (RD-056) is thin: climbing makes it harder to eat, mostly hands and breathing, not the gut. So the
 * only rule here is to wait out a steep climb. A gel is never moved earlier than its clock time.
 */
'use strict';

const pace = require('../public/js/pace.js');

const ROUTE = {
  segmentKm: 0.5, // length of one segment
  smoothKm: 0.1, // elevation is averaged this far either side of a point
  gainStepM: 5, // a rise counts only after this many metres (RD-058)
  maxGrade: 0.2, // steeper readings are held to this
  maxKmh: 60, // nobody plans to go faster downhill
  steepGrade: 0.05, // a gel waits while the road is at least this steep
  maxWaitMin: 10, // a longer climb than this: eat at the clock time anyway
  endGapMin: 10, // no gel in the last minutes, the same rule as fuel.js
  maxPoints: 50000
};

const isNum = (v) => typeof v === 'number' && isFinite(v);

// Great-circle distance in km.
function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// The value at km x along the route, by straight-line interpolation.
function at(kms, values, x) {
  let lo = 0;
  let hi = kms.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (kms[mid] <= x) lo = mid; else hi = mid;
  }
  const span = kms[hi] - kms[lo];
  return span > 0 ? values[lo] + ((values[hi] - values[lo]) * (x - kms[lo])) / span : values[lo];
}

// points: [{ lat, lon, ele }]. A missing or unreadable ele on any point means "no elevation", never flat.
function readRoute(points) {
  if (!Array.isArray(points) || points.length < 2 || points.length > ROUTE.maxPoints) {
    return { ok: false, message: 'A route needs 2 to ' + ROUTE.maxPoints + ' points.' };
  }
  if (!points.every((p) => p && isNum(p.lat) && isNum(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180)) {
    return { ok: false, message: 'A point in this route has no readable position.' };
  }
  const kms = [0];
  for (let i = 1; i < points.length; i++) kms.push(kms[i - 1] + distanceKm(points[i - 1], points[i]));
  const km = kms[kms.length - 1];
  if (!(km > 0)) return { ok: false, message: 'This route has no length.' };
  if (!points.every((p) => isNum(p.ele))) return { ok: true, hasElevation: false, km };

  // Average each point with its neighbours within smoothKm.
  const ele = [];
  let from = 0;
  let to = 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    while (to < points.length && kms[to] <= kms[i] + ROUTE.smoothKm + 1e-9) sum += points[to++].ele;
    while (kms[from] < kms[i] - ROUTE.smoothKm - 1e-9) sum -= points[from++].ele;
    ele.push(sum / (to - from));
  }

  let held = ele[0];
  let gainM = 0;
  for (const e of ele) {
    if (e - held >= ROUTE.gainStepM) { gainM += e - held; held = e; } else if (held - e >= ROUTE.gainStepM) held = e;
  }

  const count = Math.max(1, Math.round(km / ROUTE.segmentKm));
  const length = km / count;
  const segments = [];
  for (let i = 0; i < count; i++) {
    const rise = at(kms, ele, (i + 1) * length) - at(kms, ele, i * length);
    const grade = Math.max(-ROUTE.maxGrade, Math.min(ROUTE.maxGrade, rise / (length * 1000)));
    segments.push({ km: length, grade });
  }
  return { ok: true, hasElevation: true, km, gainM: Math.round(gainM), segments };
}

// Speed in m/s for a power on a gradient. The same physics as pace.bikeSpeed, with the slope added.
function speed(watts, riderKg, grade) {
  const m = pace.BIKE_MODEL;
  const weight = (riderKg + m.bikeKitKg) * m.g;
  const angle = Math.atan(grade);
  const power = watts * m.drivetrain;
  let lo = 0;
  let hi = ROUTE.maxKmh / 3.6;
  for (let i = 0; i < 60; i++) {
    const v = (lo + hi) / 2;
    const need = 0.5 * m.rho * m.cda * v * v * v + weight * (m.crr * Math.cos(angle) + Math.sin(angle)) * v;
    if (need > power) hi = v; else lo = v;
  }
  return (lo + hi) / 2;
}

// watts: [easy, hard] from pace.bikeTarget. Returns null when the route or a number can't be used.
function routeBike(route, watts, riderKg) {
  if (!route || !route.ok || !route.hasElevation) return null;
  if (!Array.isArray(watts) || watts.length !== 2 || !watts.every((w) => isNum(w) && w > 0)) return null;
  if (!isNum(riderKg) || riderKg < pace.LIMITS.weight[0] || riderKg > pace.LIMITS.weight[1]) return null;

  // Cumulative minutes at the hard end (fast) and the easy end (slow).
  const run = (w) => {
    const out = [0];
    for (const s of route.segments) out.push(out[out.length - 1] + (s.km * 1000) / speed(w, riderKg, s.grade) / 60);
    return out;
  };
  const fast = run(watts[1]);
  const slow = run(watts[0]);
  const n = route.segments.length;
  // Whole minutes by rounding the running total, so the segments always add up to the leg.
  const whole = (cum, i) => Math.round(cum[i + 1]) - Math.round(cum[i]);
  const segments = route.segments.map((s, i) => ({ km: s.km, grade: s.grade, minutes: [whole(fast, i), whole(slow, i)] }));
  const minutes = [Math.round(fast[n]), Math.round(slow[n])];
  if (minutes[1] <= minutes[0]) { minutes[1] = minutes[0] + 1; segments[n - 1].minutes[1] += 1; }

  // Where the middle of the range puts you: the share of leg time used at the end of each segment.
  const total = (fast[n] + slow[n]) / 2;
  const profile = [{ share: 0, km: 0, grade: route.segments[0].grade }];
  let km = 0;
  route.segments.forEach((s, i) => {
    km += s.km;
    profile.push({ share: (fast[i + 1] + slow[i + 1]) / 2 / total, km, grade: s.grade });
  });
  return { minutes, segments, profile };
}

// About how far along the route a time is. Same refusals as pace.kmAt: a blank or zero leg time gives null.
function kmOnRoute(profile, minutesIn, legMinutes) {
  if (!profile || !isNum(minutesIn) || !isNum(legMinutes) || minutesIn < 0 || legMinutes <= 0) return null;
  const share = Math.min(minutesIn / legMinutes, 1);
  const i = profile.findIndex((p, n) => n > 0 && p.share >= share);
  const b = i > 0 ? profile[i] : profile[profile.length - 1];
  const a = i > 0 ? profile[i - 1] : b;
  return Math.round(b.share > a.share ? a.km + ((b.km - a.km) * (share - a.share)) / (b.share - a.share) : b.km);
}

// The minute a gel due at `minute` can be eaten: the same minute, or the first one after the steep stretch.
function afterClimb(profile, minute, legMinutes) {
  const share = minute / legMinutes;
  let i = profile.findIndex((p, n) => n > 0 && p.share > share);
  if (i < 0 || profile[i].grade < ROUTE.steepGrade) return minute;
  while (i + 1 < profile.length && profile[i + 1].grade >= ROUTE.steepGrade) i++;
  const top = Math.ceil(profile[i].share * legMinutes);
  return top - minute <= ROUTE.maxWaitMin ? top : minute;
}

// Moves clock gel times off steep climbs. When one gel waits, every later gel waits as long, so no two gels ever get
// closer than the clock plan had them and carbs per hour can't rise. A gel pushed into the last minutes is dropped.
function placeGels(times, profile, legMinutes) {
  if (!profile || !isNum(legMinutes) || legMinutes <= 0) return { times: times.slice(), moved: 0, dropped: 0 };
  const out = [];
  let wait = 0;
  let moved = 0;
  for (const t of times) {
    const due = t + wait;
    const eat = afterClimb(profile, due, legMinutes);
    wait += eat - due;
    if (eat > legMinutes - ROUTE.endGapMin) break;
    if (eat !== t) moved++;
    out.push(eat);
  }
  return { times: out, moved, dropped: times.length - out.length };
}

module.exports = { ROUTE, readRoute, routeBike, kmOnRoute, placeGels, speed };
