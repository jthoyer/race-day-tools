// Makes the invented test routes for the route-input work (RD-058).
// Every route sits in open ocean, so no file can point at anyone's home.
// Run from the repository root: node tests/fixtures/routes/make-routes.js
const fs = require('fs');
const path = require('path');

const POINTS = 200;
const gpx = (name, pts) => `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="invented test data" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><name>${name}</name><trkseg>
${pts.map((p) => `    <trkpt lat="${p.lat}" lon="${p.lon}">${p.ele === null ? '' : `<ele>${p.ele}</ele>`}</trkpt>`).join('\n')}
  </trkseg></trk>
</gpx>
`;

// About 100 m between points, heading east: a route of about 20 km.
const line = (eleAt) => Array.from({ length: POINTS }, (_, i) => ({
  lat: '-35.00000',
  lon: (160 + i * 0.0011).toFixed(5),
  ele: eleAt(i),
}));

// Two climbs of 100 m each, so the true gain is 200 m.
const hill = (i) => 10 + 100 * (1 - Math.cos((4 * Math.PI * i) / (POINTS - 1))) / 2;
// A fixed wobble of 2 m either way, so the noisy file is the same on every run.
const wobble = (i) => (i % 2 ? 2 : -2);

const routes = {
  'flat.gpx': gpx('Invented flat', line(() => '10.0')),
  'two-climbs.gpx': gpx('Invented two climbs', line((i) => hill(i).toFixed(1))),
  'two-climbs-noisy.gpx': gpx('Invented two climbs, noisy', line((i) => (hill(i) + wobble(i)).toFixed(1))),
  'no-elevation.gpx': gpx('Invented, no elevation', line(() => null)),
};
routes['broken.gpx'] = routes['flat.gpx'].slice(0, 400);

for (const [file, body] of Object.entries(routes)) fs.writeFileSync(path.join(__dirname, file), body);
