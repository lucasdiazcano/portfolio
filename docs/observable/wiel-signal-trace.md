# Wiel interactive instruction trace

The existing four status rectangles are replaced with a readable, inspectable
signal path within the local paper simulator. The visual state is derived from
the existing evaluated intent, rule result, explicit confirmation and replay
state. This is a UI representation only: the strict parser, risk-rule fixture,
synthetic candle series, close-only matching and illustrative liquidity ladder
are unchanged. No real quotes, brokerage, transaction, network call or new
financial capability.

The first three connectors respectively require a parsed instruction, passing
policy, and an actual confirmed replay. A rejected quantity/notional stops at
policy. An invalid parser stops before policy. Edited text is never silently
approved; when no replay exists the confirmation lane instructs the reader to
evaluate the draft. A confirmed replay is still the previous evaluated
instruction, not the newly edited draft. Waiting, matching, cancelling and
expiry reflect the existing replay status.

Native stage buttons inspect the current stage detail and have a visible
selected state. An optional follow button restores active-stage inspection.
The connected path is horizontal on broad viewports, vertical in compact
containers, with one short reveal when a connector becomes enabled and no
animation in reduced-motion settings. Text and icon status convey meaning
independently of color. No extra WebGL context or expensive assets; the
existing simulator and shared portfolio hero are preserved. The static
server-rendered trace remains readable without JavaScript.

Validation: compare actual production build with the previous main, test
both locales at 1440/390/320 for blocked syntax, blocked policy, edited draft,
confirmation, replay/actual match, cancellation, stage inspection, keyboard,
reduced motion and overflow; verify standard and no-JS contexts. Scope
is limited to the Wiel simulator presentation. No real market advice.
