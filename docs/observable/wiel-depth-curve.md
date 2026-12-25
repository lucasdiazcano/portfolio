# Frozen-book cumulative depth exhibit

Optional local view alongside the existing 3D per-level plot. No orders, APIs,
account details, market feed, queue priority, commissions or execution
predictions. Uses the existing manufactured seven-level book and quantity /
side / illustrative-limit controls. Price steps are shown as absolute cents
distance to the best quote on the selected side; gold marks hypothetical
consumed units, turquoise the weighted mean and the dashed request marker
points to the requested quantity. Dashed ineligible segments are outside the
specified limit. The original 3D view and level table remain unchanged.

For level quantities \(q_i\) and price in integer cents \(p_i\), precompute
\(Q_k=\sum_{i\le k}q_i\), \(N_k=\sum_{i\le k}p_i q_i\). Given filled quantity
\(f=\min(q,Q_{eligible})\), binary search first \(Q_k\ge f\) and return
\(N_{k-1}+p_k(f-Q_{k-1})\). This is O(n) preprocessing, O(log n) query,
and safe integer arithmetic for manufactured inputs; mean may be fractional
cents. At seven levels no noticeable speed claim. Price sorting and input
bounds are checked, and the precomputed segments are memoized between size
changes. The curve is never presented as real-market price impact or advice.

Primary context: Kraken [aggregated L2 book definition](https://docs.kraken.com/api-reference/market-data/get-order-book);
Coinbase [trading rules](https://www.coinbase.com/legal/trading_rules);
Cont, Kukanov & Stoikov (2014), [The Price Impact of Order Book Events](https://doi.org/10.1093/jjfinec/nbt003),
which illustrates why the static book does not capture real dynamic order flow.

Validation: 202,400 exact synthetic queries against existing linear sweep,
plus explicit hand-calculated buy/sell, gaps, limits and inadequate depth.
An independent BigInt oracle verified the original sweep on 40,110 inputs.
The optional browser regression covers 1280 EN, 390 ES, 320 EN, buy/sell,
zero-fill limit, keyboard quantity range, table-vs-curve integer-cent notional,
and no horizontal overflow. No new canvas, external assets, dependencies,
privileged access or real transactions.
