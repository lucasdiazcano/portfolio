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
