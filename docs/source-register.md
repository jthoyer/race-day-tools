# Source register: every UNCHECKED range (RD-005, RD-048)

Written 4 December 2026. This page says, for each range marked `UNCHECKED` at the top of `public/js/pace.js` and `public/js/fuel.js`, which named source was read, what it says, what it does not say, and the status.

Only the owner marks a range checked, against a named source (AGENTS.md). A source that "supports the idea" does not support an exact number.

**Checked by the owner on 1 January 2027 (RD-005):** the 70.3 and Ironman bike ceiling of 90 g/h, the Olympic bike ceiling of 60 g/h, and the mix gate (60 g/h and 150 minutes). The sources are about cycling, not a triathlon bike leg. Later the same day: the 70.3 and Ironman run ceiling of 60 g/h, against Jeukendrup et al. (2005) and Burke et al. (2019), both read as abstracts. Everything else stays UNCHECKED.

**Also decided that day:** lower the Sprint bike ceiling to 30 g/h; remove the typical sweat rates; keep the Sprint and Olympic run 30, the low gut warning and the pre-swim gel, unticked; menus and input limits are not advice, so they are outside "every range".

## Sources read in this pass

| Short name | Source | Read how |
| --- | --- | --- |
| UCI 2026 | Burke et al. (2026), *UCI Sports Nutrition Project: Position Statement on Nutrition for Cycling*, `doi.org/10.1123/ijsnem.2026-0135`. Read the University of Bath peer-reviewed PDF (10 pages). | Whole text searched for the carbohydrate, fluid and sodium passages; the passages below were read in place. |
| Wang 2023 | Wang et al. (2023), *Effects of tapering on performance in endurance athletes: a systematic review and meta-analysis*, PLOS ONE 18(5): e0282838. | Read from the journal page at `doi.org/10.1371/journal.pone.0282838`: the abstract and conclusion only. The full tables were not. The figures quoted below ("14 studies", "41 to 60%") are the abstract's. |

What these two say, in their own terms:

- **UCI 2026, carbohydrate for cycling:** 1 to 2.5 h, 30 to 60 g/h. Over 2.5 h, 90 g/h. Above 60 g/h the rider should use specialised products with multiple transportable carbohydrates (glucose and fructose). It is a cycling statement. It says nothing about running.
- **UCI 2026, fluid:** "According to sweat rates and event characteristics, strategies may range from ad libitum intake to a fluid plan." It does not say a plan is wrong, and it does not give a replacement share.
- **UCI 2026, sodium:** it discusses sodium for recovery fluids, and for sodium loading and buffering. It gives no hourly sodium target for racing that I found.
- **Wang 2023:** 14 studies in endurance athletes. Tapers helped time-trial performance. A taper that cut training volume by 41 to 60%, kept intensity and frequency, and lasted 7 days or less, 8 to 14 days, or 15 to 21 days improved time-trial performance. The conclusion is that a taper of up to 21 days, with volume cut progressively by 41 to 60%, is effective. The abstract does **not** name 8 to 14 days as the largest effect. The 29 Nov brief says it does, so that line needs a check against the paper's tables. The studies are not triathlon-distance studies.

## Named in the 29 November brief, not opened in this pass

These are listed so the next pass knows where to look. None was read, so none is cited as support below.

- Wilderness Medical Society EAH guideline, 2019 update (Bennett et al., 2020), `doi.org/10.1016/j.wem.2019.11.003`.
- Third International EAH Consensus (2015), `doi.org/10.1097/jsm.0000000000000221`.
- Burke et al. (2026), *From Metabolism to Medals*, `doi.org/10.1016/j.tjnut.2026.101442`.
- The ACSM position stands on nutrition and on fluid replacement, named in `fuel.js` and RD-048.

The publisher pages for the first two answered 403 from this environment, and PubMed answered with a blocked page. A copy on PubMed Central, or one you supply, would unblock them.

## Sources read 1 January 2027 (RD-048)

According to PubMed. No number changed.

| Source | Read how | What it says that touches a range | Rows it touches |
| --- | --- | --- | --- |
| Jeukendrup (2014), *A step towards personalized sports nutrition*, [10.1007/s40279-014-0148-z](https://doi.org/10.1007/s40279-014-0148-z) | Full text, PubMed Central PMC4008807. The author's affiliation is the Gatorade Sports Science Institute. | One carbohydrate source is used up to about 60 g/h, recommended for 2 to 3 h. About 90 g/h is for ultra-endurance and needs multiple transportable carbohydrates; their benefit shows mainly from 2.5 h. The advice is not different for cyclists and runners. Adjust down at low intensity; train the gut. The figures come from trained athletes. | `CARB_CEILING` (bike 90, run 60: partial support), `MIX_FREE_CARBS` 60 and `MIX_LONG_BIKE_MIN` 150 (partial). It gives no support for the 30 g/h run ceiling at Sprint and Olympic. |
| Wu et al. (2014), review of triathlon pacing, [10.2147/OAJSM.S44392](https://doi.org/10.2147/OAJSM.S44392) | Full text, PMC4172046. | The best pacing strategy across distances is "currently unclear". It gives no intensity-factor figures. | `BIKE_IF`: not supported. |
| Wu et al. (2015), pacing in sprint, Olympic and half-Ironman races, [10.1007/s00421-014-3096-2](https://doi.org/10.1007/s00421-014-3096-2) | Abstract only. Eight trained men. | No intensity-factor figures in the abstract. | `BIKE_IF`: nothing either way. |
| ACSM, AND and DC joint position (2016), [10.1249/MSS.0000000000000852](https://doi.org/10.1249/MSS.0000000000000852) | Abstract only. | No figures in the abstract. | None. |
| Wilderness Medical Society EAH guideline (2019), [10.1016/j.wem.2019.11.003](https://doi.org/10.1016/j.wem.2019.11.003) | Abstract only. | About recognising and treating hyponatraemia. No drinking volumes in the abstract. | None. |

Read later the same day, for the range sheet on RD-005 (abstracts only, according to PubMed):

| Source | What the abstract says | Rows it touches |
| --- | --- | --- |
| Burke et al. (2011), *Carbohydrates for training and competition*, [10.1080/02640414.2011.585473](https://doi.org/10.1080/02640414.2011.585473) | About 1 h of hard work needs small amounts or a mouth rinse. Longer: 30 to 60 g/h. Over 2.5 h: up to 90 g/h. Not specific to cycling. | `CARB_CEILING` (partial), `MIX_LONG_BIKE_MIN` |
| Pfeiffer et al. (2012), intake in endurance races, [10.1249/MSS.0b013e31822dc809](https://doi.org/10.1249/MSS.0b013e31822dc809) | What athletes took, not a target. Marathon 35 g/h on average; 70.3 65 g/h over the race. | Run `CARB_CEILING`: context only |
| Bosquet et al. (2007), taper meta-analysis, [10.1249/mss.0b013e31806010e0](https://doi.org/10.1249/mss.0b013e31806010e0) | A 2-week taper with volume down 41 to 60% worked best. Competitive athletes, not triathlon distances. | `TAPER` (partial support for 14 days) |

The two triathlon pacing papers in the list below were both read on 1 January 2027: 25258562 is Wu et al. (2014) and 25557388 is Wu et al. (2015). Jeukendrup (2014) was read too.

The Third EAH Consensus (2015), [10.1097/JSM.0000000000000221](https://doi.org/10.1097/JSM.0000000000000221), has no abstract on PubMed and was not read.

Still open at that point: the run rows had no run-specific source (see "Running and triathlon sources" below), and every pacing factor in `pace.js` has no source.

## Running and triathlon sources, 1 January 2027 (RD-005)

According to PubMed and PubMed Central. No number changed and no row was marked.

| Source | Read how | What it says | Rows it touches |
| --- | --- | --- | --- |
| Jeukendrup, Jentjens and Moseley (2005), *Nutritional considerations in triathlon*, [10.2165/00007256-200535020-00005](https://doi.org/10.2165/00007256-200535020-00005) | Abstract only. | Triathletes should aim for 60 to 70 g/h. It covers Olympic to Ironman and does not split bike from run. | Run `CARB_CEILING` 60 (partial) |
| Burke, Jeukendrup, Jones and Mooses (2019), distance runners and race walkers, [10.1123/ijsnem.2019-0004](https://doi.org/10.1123/ijsnem.2019-0004) | Abstract only. Elite athletes. | From small amounts or a mouth rinse in shorter events to 75 to 90 g/h in the longest races. | Run `CARB_CEILING` (partial); Sprint (small amounts) |
| Cao et al. (2025), narrative review of long-distance endurance events, Nutrients 17(5):918, [PMC11901785](https://pmc.ncbi.nlm.nih.gov/articles/PMC11901785/) | Part of the full text. A review, not a position statement, and not about running alone. | 60 to 150 min: mouth rinse or 30 to 60 g/h. Over 150 min: 60 to 90 g/h. | Run `CARB_CEILING` (partial) |
| Tiller et al. (2019), ISSN ultra-marathon position stand, [10.1186/s12970-019-0312-9](https://doi.org/10.1186/s12970-019-0312-9) | Abstract only. | Ultra-marathon runners: 30 to 50 g/h. Longer than any run in the app. | Run `CARB_CEILING`: a lower figure than 60, for context |
| Barnes et al. (2019), sweat norms, [10.1080/02640414.2019.1633159](https://doi.org/10.1080/02640414.2019.1633159) | Abstract only. | Endurance athletes: 1.28 L/h on average (SD 0.57). Not split by heat. | `TYPICAL_SWEAT`: does not support it; the app's 0.6 and 0.8 sit well below this average |
| Baker et al. (2016), sweat norms, [10.1080/02640414.2015.1055291](https://doi.org/10.1080/02640414.2015.1055291) | Abstract only. | All athletes, 15 to 50 C: 1.21 L/h on average (SD 0.68). | `TYPICAL_SWEAT`: the same |

No peer-reviewed source was found for the 15-minute pre-swim gel. A web search found only sports-nutrition brands, which give 5 to 15 minutes.

## The register

Status is one of: **UNCHECKED, source read, partial** (a source covers part of the number), **UNCHECKED, no source read**, **UNCHECKED, being retired** (a decision of 4 Dec 2026 removes it; see criterion 39 of `docs/spec.md`), or **UNCHECKED, input limit** (a limit on what can be typed or accepted, not advice). Every row is UNCHECKED unless it says CHECKED.

### fuel.js

| Range | Where | Value | Source read | What it covers | Status |
| --- | --- | --- | --- | --- | --- |
| Bike carb ceiling, 70.3 and Ironman | `CARB_CEILING` | 90 g/h | UCI 2026 | 90 g/h over 2.5 h, for cycling, with multiple transportable carbohydrates. It does not cover a bike leg of 2.5 h or less, and a fast 70.3 bike can be under 2.5 h. Without a product-mix check the code allows 90 g/h as a ceiling for any product mix (the gut cap still applies). | CHECKED by the owner, 1 Jan 2027, against UCI 2026 and Burke 2011. The mix gate (criterion 39(a)) holds the bike leg to 60 g/h unless the mix is confirmed. |
| Bike carb ceiling, Olympic | `CARB_CEILING` | 60 g/h | UCI 2026 | 60 g/h is the top of the 1 to 2.5 h band, for cycling. | CHECKED by the owner, 1 Jan 2027, against UCI 2026 |
| Bike carb ceiling, Sprint | `CARB_CEILING` | 30 g/h | Burke 2011 | About 1 h needs only small amounts. No source gives 30 itself. Lowered from 60 by the owner, 1 Jan 2027. | UNCHECKED, source read, partial |
| Mix gate: carbs without a confirmed mix | `MIX_FREE_CARBS` | 60 g/h | UCI 2026 | The top of the 30 to 60 g/h band, and the point above which UCI 2026 says to use glucose and fructose products. | CHECKED by the owner, 1 Jan 2027, against UCI 2026 and Jeukendrup 2014 |
| Mix gate: long bike leg | `MIX_LONG_BIKE_MIN` | 150 min (2.5 h) | UCI 2026 | The band edge between 1 to 2.5 h and over 2.5 h. UCI 2026 sets it for cycling events, not for a leg of a triathlon, which the statement does not discuss in the passages I read. | CHECKED by the owner, 1 Jan 2027, against UCI 2026 and Jeukendrup 2014 |
| Run carb ceiling, 70.3 and Ironman | `CARB_CEILING` | 60 g/h | Jeukendrup 2005, Burke 2019 | Triathlon 60 to 70 g/h, not split by leg; distance running up to 75 to 90 g/h, elite athletes. Abstracts only. | CHECKED by the owner, 1 Jan 2027 |
| Run carb ceiling, Sprint and Olympic | `CARB_CEILING` | 30 g/h | none sets it | A cautious limit. Kept by the owner, unticked. | UNCHECKED, no source read |
| Gut figure, low warning | `LOW_GUT` | 30 g/h | none | The athlete's own figure, never worked out by the app. 30 is a warning level with no source. Not marked UNCHECKED in the file. | UNCHECKED, no source read (mark in the file) |
| Gut figure, high warning | `HIGH_GUT` | 60 g/h | none | The owner's choice of where to ask the athlete if the figure is practised. It changes no plan. | UNCHECKED, no source read |
| Typical sweat rate | `TYPICAL_SWEAT` | 0.6 / 0.8 / 1.1 L/h by heat | Barnes 2019, Baker 2016 | Neither gives figures by heat, and their averages are higher. | UNCHECKED, retired (removed from the code 1 Jan 2027, kept here as a record) |
| Fluid share and limits | `REPLACE`, `FLUID_FLOOR`, `FLUID_CEILING` | bike 75% of sweat, 0.4 to 1.0 L/h; run 50%, 0.3 to 0.6 | UCI 2026 (silent on a share) | UCI 2026 allows ad libitum drinking or a plan and gives no replacement share. No source read supports 75% or 50%. | UNCHECKED, retired (removed from the code 4 Dec 2026, kept here as a record) |
| Sodium | `SODIUM_PER_L`, `SODIUM_RANGE` | 600 to 800 mg/L, 300 to 1,000 mg/h | UCI 2026 (no target found) | No hourly racing target found in UCI 2026. The EAH sources are not opened. | UNCHECKED, retired (removed from the code 4 Dec 2026, kept here as a record) |
| Bottles | `BOTTLE_L`, `BOTTLES_ON_BIKE` | 0.75 L, 2 | none | Not marked UNCHECKED in the file. Used for the bottle count. | UNCHECKED, retired (removed from the code 4 Dec 2026, kept here as a record) |
| Bike drink servings an hour | `DRINK_SERVINGS` | 0 to 4 in halves, starting at 1 | not a training claim | An input limit on what the athlete may pick. The plan takes fewer servings, never adds water, to hold the gut cap. | UNCHECKED, input limit: not advice |
| Pre-swim gel | `PRE_SWIM_GEL_MIN` | 15 minutes, optional | none | Printed on the PDF. | UNCHECKED, no source read |
| Bike and run times we accept | `BIKE_MIN`, `RUN_MIN` | bike 0:20 to 15:00, run 0:15 to 9:00 | not a training claim | Input limits chosen so every pacing result is accepted (a test sweeps them). | UNCHECKED, input limit: not advice, so no training source is needed. Stays marked until the owner decides |
| Carb list on My products | `CARB_PICK` | 20 to 50 g, 5 g steps | none | A menu of label sizes, not advice. A figure off the list still goes under Other. | UNCHECKED, no source read |
| Carb loads on the nutrition step | `FUEL_PICK` | gel 20, 25, 30, 40 g; drink 20, 30, 40, 60 g | none | A menu, not advice. | UNCHECKED, no source read |
| Gel timing limits | `TIMING_EVERY`, `END_GAP` | a gel every 5 to 120 min; none in the last 10 min | none | Input limits. | UNCHECKED, no source read |

### pace.js

| Range | Where | Value | Source read | What it covers | Status |
| --- | --- | --- | --- | --- | --- |
| Bike intensity factor | `BIKE_IF` | 70.3 rolling 0.73 to 0.77 (and the other three distances) | none | The 2014 and 2015 triathlon pacing papers are named but not opened. Sprint and Ironman rows are first guesses. | UNCHECKED, no source read |
| Heat and old-test cuts | `HOT_IF_CUT`, `OLD_TEST_IF_CUT` | 0.02 each | none | | UNCHECKED, no source read |
| Heart-rate and effort targets | `BIKE_HR`, `RUN_HR`, `EFFORT`, `SPEED_FACTOR` | see file | none | | UNCHECKED, no source read |
| Run off the bike | `RUN_FACTOR`, `RUN_HEAT` | 70.3 1.08 to 1.13 x threshold; hot +4% | none | | UNCHECKED, no source read |
| Swim in open water | `SWIM_FACTOR` | 70.3 1.06 to 1.12 x CSS | none | | UNCHECKED, no source read |
| Bike speed model | `BIKE_MODEL`, `COURSE_TIME` | CdA 0.29, Crr 0.005, rolling +4%, hilly +10% | none | A physics model with assumed constants. | UNCHECKED, no source read |
| Changeovers | `T1`, `T2` | 70.3 T1 4 to 5, T2 2 to 4 min | none | | UNCHECKED, no source read |
| Taper guide | `TAPER` | 10, 10, 14, 21 days (Sprint, Olympic, 70.3, Ironman); offered 10, 14, 21; limits 1 to 42 | Wang 2023 | A taper of up to 21 days helped time-trial performance in endurance athletes. It does not validate a rule for each triathlon distance, or the 14 for a 70.3. | UNCHECKED, source read, partial. Keep as an editable starting point |

## What this pass does not do

- It changes no number.
- It does not decide whether email stays on. That is a host setting and your decision. The recommendation in RD-048 stands: keep email off while the PDF carries an `UNCHECKED` range.
- It does not read the WMS or EAH sources. The fluid and sodium decisions of 4 Dec 2026 rest on your agreement, and on the brief of 29 November. They are not yet backed by a source I opened.

## Next, to move a row off UNCHECKED

1. Open the "named, not opened" sources. Add rows to this register as each is read.
2. For each row you want to mark checked, you name the source and mark it in the code. Not me.
3. Re-run the README table and the wiki pages so they say the same.
