# Wiel synthetic time audit

Independent educational component on the Wiel case. It illustrates a correctness
condition of time-ordered evaluation: decisions at epoch t must depend only on data
available at or before t. It is not a claim that Wiel's actual backtester implements
this particular guard, not its code, not a live broker or investment recommendation.
No actual ticker, quotes, accounts, portfolio, positions, financial returns, fees,
credentials or market API. Uses a fixed manufactured sequence and its mirrored
future; one-unit score = selected 0/1 × next index change, no compounding.

The causal rule compares t with t−1; its explicit point-in-time snapshot contains
only a prefix and denies any out-of-range read. No validation of discarded future
values can change that decision. The deliberately invalid oracle attempts to read
t+1 through that same guard, is rejected, then is calculated solely as an explanatory
counterexample with an explicit rejected audit record. Never uses the invalid oracle
for market actions. At epoch 17, equal known values 110→113 yield one virtual unit
in both futures, while next changes −5/+5 give −5/+5 scores. Oracle flips 0/1 and
invalid scores 0/+5. A valid causal decision can lose.

Tests cover all 33 allowed epochs and 512 seeded arbitrary future suffixes, exact
identical pasts, true future access rejection, future poison values don't affect
valid decision, toy scores, invalid epochs, fixed plot domain. The user can reveal
or hide the counterfactual future, drag the cutoff directly or use a keyboard range
control; both labels and outcome cards update. SVG uses actual deterministic values,
no extra WebGL contexts or automatic loop. Bilingual, no new dependency/assets.

Further reading: [Wang and Ruf, Information Leakage in Backtesting (2022)](https://ssrn.com/abstract=3836631)
and [Unintended look-ahead bias in out-of-sample forecasting](https://doi.org/10.1080/13504851.2022.2159002).
The toy rule is not a reproduction of those studies, only a causal counterexample.

Visual validation: initial shared canvas glow crossed the chart and the mobile SVG
was too shallow. Local opaque inspector stacking (no shared exhibit host change)
and a dedicated compact viewBox eliminated the overlap and increased mobile plot
height. Production browser tested desktop and mobile reduced motion, drag,
keyboard, reveal/hide, reset and existing Wiel policy gate. No extra canvas,
network requests or mutable shared renderer settings.
