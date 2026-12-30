# Case journey navigation

Documentary Engine, Matter Engine, Spatial Asset Engine, and Wiel now expose
a compact guide beneath the global navigation. Each entry advertises what you
can do there: watch, interact, or read. The top of a case was the purposeful
placement: the previous configuration either had no early shortcut, or just
one for the film/demo near the end of the introduction (the Spanish
Documentary shortcut previously appeared around y=731 at 390×844).
There is no additional WebGL scene, media download, JS observer, or client
routing for the guide.

The native links land on existing evidence, interactive controls, or on an
explicitly named case section. Destinations are focusable by fragment but not
part of the sequential tab order. The mobile version wraps to a 2-column
grid rather than a hidden carousel. Browser history works per fragment.
Reduced motion disables hover transitions, not any link functionality.
The guide includes the Framing Lab, lens bench, mesh budget and the real
interactive paper simulator, with separate stops from their surrounding
explanatory models. No laboratory interaction, visual renderer, or scientific
claim changes.

## Validation

Baseline and candidate were checked in real Chromium at 1440×960 and
390×844. The release candidate also passed 24 ES/EN route checks at 1440,
390 and 320 px, 114 native keyboard jumps (verified focus and visible target),
history checks, and all 19 native fragment clicks with scripts disabled
on the four 390 px routes. All guide links
were at least 44 px high with no horizontal page overflow. The verify
run observed no page errors. Typecheck, production build, scoped ESLint
and the case/anchor/media regression tests passed.

Re-run the pure regression:

```
node --test scripts/test-case-journey.mjs scripts/test-portfolio-cases.mjs scripts/test-observable-anchors.mjs scripts/test-observable-media.mjs
```

## Long journeys: native progressive disclosure

The existing Matter (19 stops) and Spatial Asset (14 stops) menus now default to a compact native HTML `<details>` disclosure; Documentary (9) and Wiel (7) are unchanged. English/Spanish summary names include the number of destinations. All anchors, ordering and server-rendered destination headings remain intact. No client-side state or extra JavaScript, keyboard Enter/Space and no-JS native disclosure work. Fresh deep links resolve to content outside the disclosure; same-document hash navigation intentionally preserves its existing open/closed state.

Actual matched production Chromium before/after: 24 viewport/locale/case combinations (320, 390, 1440 CSS px; EN/ES; all four cases), all hrefs/text/order and headings exact, no horizontal overflow. Long rail 46px collapsed. ES mobile 320 Matter title y850.61→303.66 (546.95px), Spatial y678.45→303.66 (374.80px); ES390 title rises486.97/319.25px. Desktop1440ES rises229.89/146.58px. Short rails and heading positions unchanged exactly in all12 checks. Expanded visible targets ≥44.79px high and ≥144px wide in test viewports. Dedicated actual 16 browser cases include native keyboard, no JavaScript, open/close, direct hash, first/last stop focus, and both short cases; existing additions/finder/texture browser suites passed. All 43 catalog experiments remain unchanged.

Run `node scripts/test-case-journey.mjs` and `JOURNEY_TEST_URL=http://127.0.0.1:PORT node scripts/test-case-journey-disclosure-browser.cjs` against a local production build.
