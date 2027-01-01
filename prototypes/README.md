# Prototypes

Nothing here ships. Only `public/` and `functions/` are published.

## route.js: does a course profile change the plan? (RD-059)

It reads route points (latitude, longitude, elevation), splits the bike into 500 m segments, works out a time range from power and gradient, and holds a gel back until a steep climb is over. `tests/route.test.js` checks it, on the invented routes in `tests/fixtures/routes/`.

Every number in `ROUTE` is UNCHECKED.

### What terrain changed, against an even-road time

Invented rider: 72 kg, 175 to 185 W. Gut figure 60 g/h, 25 g gels. Times in minutes. "Even road" is the same power with no hills, before the app widens the range.

| Route (invented) | Length, gain | Even road | With terrain | Gel times |
| --- | --- | --- | --- | --- |
| Flat | 20 km, 0 m | 36 | 36 to 37 | no change |
| Two climbs | 20 km, 198 m | 36 | 40 to 41 | no change |
| Two climbs, noisy elevation | 20 km, 197 m | 36 | 40 to 41 | no change |
| Four 3 km climbs | 90 km, 840 m | 161 to 164 | 197 to 203 | five gels 1 to 6 minutes later, none lost |

In short: terrain moves the **time** a lot and the **gels** very little.

The 90 km result is a large jump. The app's `COURSE_TIME` adds 10% for "hilly"; this model adds about 23% on that course. That gap is the thing to test against real rides before anyone trusts either figure. The model has no braking, no corners, no wind and no draft, holds one power up and down, and caps descents at 60 km/h.

### Where it differs from the ticket

- The constants sit in `route.js`, not in `pace.js` and `fuel.js`, so nothing ships before the go or no-go (RD-062). `pace.js` only gains an export of `BIKE_MODEL`.
- Power mode only. Bike only: no run route.
- The ticket says fluid never passes the sweat rate. The app works out no fluid amount since 4 December 2026, so there is nothing to check.
- A route with no elevation gives no route plan. The ordinary plan applies. It is never read as flat.
