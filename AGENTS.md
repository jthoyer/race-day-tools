# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot and the rest) working in this repository, and for the people running them. Claude Code reads `CLAUDE.md`, which only imports this file and `CONTRIBUTING.md`.

## Read first, in full

Before you read or change any code, read these files completely. Do not work from memory, from this summary or from a search hit.

1. [README.md](README.md): what the app does, how it fits together, and the numbers still to verify.
2. [CONTRIBUTING.md](CONTRIBUTING.md): set-up, checks, branches, the safety and privacy rules, and the policy on AI agents.
3. [docs/spec.md](docs/spec.md): the acceptance criteria every change must keep.

Start your first reply by naming the files you have read. If you have not read them in this session, stop and read them now. When a file contradicts this one, say so and ask; do not pick.

The person running you is responsible for everything you produce, and has to understand it (see *AI and automated agents* in CONTRIBUTING). Explain your changes so they can follow them, and say plainly what you are unsure of or could not check. The limits in that section apply to you in full: no merging, deploying, destructive commands or secrets unless asked in this session, and no real athlete's data in anything you write.

## This repository

- **The safety rules are the product.** Planned carbs never pass the gut figure, on any leg, for any product. (Decided and built 4 Dec 2026, RD-005: the app works out no fluid amount, sip, bottle count or sodium target, so there is no fluid cap; the athlete picks the drink servings, and a strong drink gets fewer servings, never added water. Carbs above 60 g/h on the bike need a confirmed product mix. Criterion 39 in `docs/spec.md` has the rest, still to build. Do not bring a generated fluid or sodium figure back, and do not weaken the gut cap, the mix gate or their tests.) Finish times are always a range that adds up. Never weaken these or their tests in `tests/fuel.test.js` and `tests/pace.test.js`. A change to the maths adds a test.
- **Numbers live in one place.** Every pacing and fuelling range sits at the top of `public/js/pace.js` or `public/js/fuel.js`, marked `UNCHECKED` until it is verified. Never put a number in a screen. Never mark one checked unless the owner checked it against a named source.
- **Your plan stays on the device unless the person asks.** No account, no cookie, no id. There are three network calls, all same-origin POSTs. Two are made only when the person taps: `/api/send`, to email their race card, and `/api/feedback`, to send a feedback message. Neither of those stores anything durable (each limiter keeps hashes in memory only), and each logs only a status code and a count. The third, `/api/event` (owner decision, 18 Nov 2026), adds one to an anonymous daily tally: the body is exactly `kind` and `key`, from a fixed list of screens and distances plus a source label, and never a name, number, date or plan. It is off for Do Not Track and Global Privacy Control and off on `github.io`. A new count kind or key is a change to the privacy promise: get the owner's agreement in this session first. The feedback message never carries plan data, and its recipient address comes from `FEEDBACK_TO` on the host and is never written in the repo. The content policy in each page's `<meta>` tag and in `public/_headers` allows `connect-src 'self'` and names no outside host. Keep the two in step, and don't loosen either without the owner's agreement in this session.
- **A blank is not zero.** `null >= 0` is true in JavaScript. Check a value is a finite number before comparing it (see `isNum` in `fuel.js`). This bug reached review twice on 3 November 2026.
- **A new field read from a saved plan needs a fallback for saves made before it existed.** The saved plan lives on the athlete's device and is not rebuilt when the app changes. On 17 November 2026 the PDF's swim gel line read a new saved field and was missing for every older plan.
- **Don't edit the tree while a reviewer or verifier agent is running on it.** Let it finish, or pin it to a commit. On 3 November 2026 a verifier reported a fixed bug as current because the files changed under it.
