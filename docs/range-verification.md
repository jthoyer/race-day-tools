# Pacing and fuelling range verification

**Audit date:** 29 November 2026  
**Repository ref inspected:** `main`  
**Status:** Evidence review in progress; no numerical range has been owner-verified.

## Decision

Keep every pacing and fuelling constant marked `UNCHECKED`. The sources below support broad principles, but do not validate most exact values in `public/js/pace.js` and `public/js/fuel.js`. This document records evidence and gaps; it is not owner sign-off, medical advice or permission to publish.

The README and RD-048 say race-card email must not go live while any emailed range remains unchecked. Recommendation: keep email disabled until the owner has completed sign-off. No code, hosting or email setting was changed as part of this audit.

## Sources reviewed

| Source | Date | Evidence that can be used | Limit |
|---|---:|---|---|
| [ACSM, Nutrition and Athletic Performance](https://doi.org/10.1249/MSS.0000000000000852) | 2016 | 30–60 g/h for endurance exercise of 1–2.5 h; up to 90 g/h for ultra-endurance over about 2.5–3 h; higher rates require multiple-transportable carbohydrate sources and individual practice. | Does not validate this app's per-distance or per-leg carb ceilings, or universal tolerance. |
| [Australian Institute of Sport, Sports drinks](https://www.ausport.gov.au/ais/nutrition/supplements/group_a/sports-foods2/sports-drink) | Live page accessed 29 Nov 2026 | Reiterates duration-based carb guidance; >60 g/h requires attention to multiple transportable carbohydrates; gut training and tolerance matter. Gives typical drink composition ranges. | Does not validate the app's Sprint/Olympic/70.3/Ironman split or product picker. |
| [ACSM, Exercise and Fluid Replacement](https://doi.org/10.1249/mss.0b013e31802ca597) | 2007 | Sweat rate and sweat sodium vary considerably; individualised fluid replacement is recommended; sweat rate can be estimated from body-mass change. | Does not validate heat-band defaults, fixed replacement percentages, floors, ceilings or hourly sodium targets. |
| [Third International Exercise-Associated Hyponatremia Consensus](https://doi.org/10.1136/bjsports-2015-095004) | 2015 | Overdrinking relative to losses is a central EAH risk. | Does not establish that sodium prevents EAH or validate a universal fluid schedule. |
| [NATA, Fluid Replacement for the Physically Active](https://pmc.ncbi.nlm.nih.gov/articles/PMC5634236/) | 2017 | Reports wide individual ranges (sweat rate around 0.5–4.0 L/h; sodium losses 0.2–7.3 g/h) and calls for individualised recommendations. | Does not support the app's fixed defaults. |
| [Baker et al., sweat-rate and sweat-sodium variability review](https://doi.org/10.1007/s40279-017-0691-5) | 2017 | Broad sweat-rate and sweat-sodium variability (about 0.5–2.0 L/h in cited datasets). | Does not support 0.6/0.8/1.1 L/h mapped to mild/warm/hot. |
| [Abbiss et al., Factors influencing pacing in triathlon](https://pubmed.ncbi.nlm.nih.gov/25258562/) | 2014 | Pacing varies by distance, discipline, athlete and environment; research is concentrated on Olympic distance, with less evidence for other distances. | Does not validate exact power, HR, effort, speed or run multipliers. |
| [Pacing strategies during Sprint, Olympic and half-Ironman triathlons](https://pubmed.ncbi.nlm.nih.gov/25557388/) | 2015 | Small study of eight trained male triathletes; pacing patterns varied by distance and discipline. | Not a representative four-distance lookup table. |
| [Wang et al., Effects of tapering on performance in endurance athletes](https://doi.org/10.1371/journal.pone.0282838) | 2023 | Meta-analysis supports effective tapers up to 21 days; 8–14 days had the largest subgroup effect in included endurance studies. | Does not prove the app's distance-specific taper guides for triathlon. |

## Pacing constants — all remain UNCHECKED

| Code group | Current range or value | Evidence disposition / reason |
|---|---|---|
| `SWIM_FACTOR` | Distance-specific 1.02–1.14 × CSS | No opened source validates these exact conversion factors. Needs triathlon-specific CSS-to-open-water race data, accounting for course, wetsuit, sighting and conditions. |
| `BIKE_IF` | Sprint 0.87–0.95; Olympic 0.81–0.89; 70.3 0.71–0.78; Ironman 0.65–0.72, by course | Distance-dependent pacing is supported in principle; exact bands are not. Sprint and Ironman rows are first guesses. Needs representative power data by distance and athlete level. |
| `HOT_IF_CUT`, `OLD_TEST_IF_CUT` | 0.02 each | No source validates a universal two-percentage-point adjustment for heat or an FTP test older than six weeks. Both are heuristics until operationalised and sourced. |
| `BIKE_HR`, `RUN_HR` | Distance-specific % of threshold HR | No source validates the exact percentages. HR is affected by heat, fatigue, hydration, terrain and cardiac drift. |
| `EFFORT`, `SPEED_FACTOR` | Distance-specific RPE/talk-test and speed multipliers | No source validates the exact bands or multipliers. Treat as provisional coaching heuristics, not researched targets. |
| `RUN_FACTOR`, `RUN_HEAT` | 0.98–1.30 × threshold; heat +1%/+4% | Triathlon research supports fatigue and distance effects on the run, not these exact multipliers. |
| `T1`, `T2` | Sprint 1–2/1–2; Olympic 2–3/1–2; 70.3 4–5/2–4; Ironman 5–8/3–6 min | No source validates these guide times. Transition time depends on venue layout, rules, equipment and athlete. |
| `TAPER` | 10 / 10 / 14 / 21 days; options 10/14/21; limits 1–42 | 2023 meta-analysis supports a broad ≤21-day envelope, not the app's four distance-specific guide values. Individual training load and response matter. |
| `BIKE_MODEL`, `COURSE_TIME` | CdA 0.29, Crr 0.005; rolling +4%, hilly +10% | Model assumptions, not coaching ranges. Need engineering/field validation and sensitivity analysis for rider position, tyres, wind, gradient and surface. |
| `LIMITS`, `BIKE_MIN`, `RUN_MIN`, transition/taper input bounds | Input acceptance ranges | Software validation bounds, not recommended athlete targets. Bike/run hand-off bounds are intended to accept generated pace plans; preserve that distinction in UI and docs. |

## Fuelling and hydration constants — all remain UNCHECKED

| Code group | Current range or value | Evidence disposition / reason |
|---|---|---|
| `CARB_CEILING` | Sprint 60/30; Olympic 60/30; 70.3 90/60; Ironman 90/60 g/h (bike/run) | ACSM/AIS support broad duration bands, not these exact per-leg values. Copying Olympic to Sprint and 70.3 to Ironman is not evidence. Above 60 g/h, the app currently does not require multiple-transportable carbohydrate products; this is an unresolved RD-034 safety gap. |
| `TYPICAL_SWEAT` | 0.6 / 0.8 / 1.1 L/h by mild/warm/hot | Research supports broad individual variability, not these heat-only defaults. Prefer measured sweat rate; if retained, label illustrative and explain limitations. |
| `REPLACE` | Bike 75%; run 50% | No source supports fixed leg-specific replacement shares as generally safe targets. |
| `FLUID_FLOOR`, `FLUID_CEILING` | Bike 0.4–1.0; run 0.3–0.6 L/h | No source validates these fixed per-leg bounds. The current cap (never above sweat rate) is necessary but does not prove that a calculated schedule is suitable. Consider presenting fluid as a ceiling/guide, not a forced target. |
| `SODIUM_PER_L`, `SODIUM_RANGE` | 600/700/800 mg/L; 300–1,000 mg/h | AIS drink-composition ranges overlap parts of the concentration values, but do not validate heat mapping or hourly target. Sweat sodium losses vary widely; sodium should not be described as preventing EAH. Consider removing or individualising the generic hourly target. |
| `PRE_SWIM_GEL_MIN` | 15 min | No source found for exactly 15 minutes pre-swim. If retained, describe as optional and only if practised. |
| `TIMING_EVERY`, `END_GAP` | 5–120 min; last 10 min excluded | Software input guardrails, not evidence-based physiological limits. Ensure the UI does not imply these are recommended intake intervals. |
| `LOW_GUT` | 30 g/h | No source found for 30 g/h as the warning threshold. Gut training is supported in principle; this threshold is not. |
| `CARB_PICK`, `FUEL_PICK` | 20–50 g in 5 g steps; gel/drink option arrays | Product/UX selection lists, not physiological recommendations. Label as selectable examples, not validated ranges. |
| `DEFAULT_PRODUCTS` | Gel 25 g/50 mg; drink 30 g/250 mg per 500 ml; chews 24 g/60 mg | Illustrative starter data, not verified product-label data. Keep generic and clearly identify as examples. |
| `BOTTLE_L`, `BOTTLES_ON_BIKE` | 0.75 L; 2 bottles | Carry-capacity assumptions, not nutritional guidance; should be clearly described as defaults. |

## Related content and unresolved owner decisions

- RD-005: fuelling and sodium verification.
- RD-034: >60 g/h carbohydrate mix, fluid as ceiling rather than target, sodium basis and unvalidated gut figure.
- RD-048: full pacing and fuelling review, including the emailed PDF.
- README's front-page truisms remain separate owner content. Six existing inconsistencies/ambiguities are already listed there; this audit does not sign them off.

Owner decisions still required:

1. Whether email remains disabled while any range is unchecked. The README/RD-048 rule says it must not go live; this audit recommends disabling it. No setting was changed.
2. Whether fluid is presented as a ceiling/guide rather than a calculated target.
3. Whether the generic hourly sodium target is removed or replaced with an individualised estimate.
4. How the UI enforces or explains multiple-transportable carbohydrates above 60 g/h.
5. Whether Sprint/Ironman estimates remain provisional or are hidden until distance-specific evidence exists.
6. Owner sign-off of the six truism discrepancies/ambiguities already listed in README.

## Audit method and limits

This is an evidence review, not a clinical validation. Sources were opened where available and graded only for the claims they directly support. Broad guidance is not treated as proof of a particular app constant. Where an exact source was not found, the value remains `UNCHECKED` with the reason above.

No values were changed in `pace.js` or `fuel.js`. No test was run because this documentation-only audit was performed through the GitHub connector, not a local checkout. No merge or deployment was performed.
