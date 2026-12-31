# Multiview fitting core (experimental)

The legacy browser, calibrate.js, sampled.js and native experiments remain intact. The new CommonJS closed-loop.js is an async, engine-neutral solver. It does **not** provide automatic image detection, a camera solver or a live editor bridge. Desktop integration must supply those pieces.

## Evidence
`{version:1, stage:'geometry'|'appearance', features:[{id,view,region,metric,target,tolerance,confidence,holdout}]}`

Views are front, left, right (anatomical). See evidence.js for required regions. Supply aligned image measurements in the same coordinate system for reference/candidate and fixed tolerances. Use several independent points/contours per region, not merely one ratio. Confidence below 0.5 is excluded; missing confident coverage blocks a full run. The coverage test checks presence, not density or landmark correctness. Held-out points must not be selected to favor a result. Normalized errors are not percent identity similarity.

## Native adapter
```js
const {run} = require('./closed-loop')
const result = await run(adapter, evidence, {passes:4, locks:[]})
```
- `controls`: array of {id, stage, region, min, max, step, probe, limit}. Controls and bounds must come from native API discovery. Step and probe are in native units. Group or ID locks exclude controls. A lock is not a guarantee of anatomical isolation.
- `read()`: entire canonical writable state as plain structured-cloneable data. Include all state needed to restore the duplicate absolutely. `write(state)`: apply absolute state, wait for native completion, verify readback; canonicalize quantization consistently. The core checks exact deep equality.
- `protection(stage)`: deterministic independent snapshot of protected native state (geometry/topology/rig/body during appearance, appearance/topology/rig/body during geometry). Use actual editor readback and stable native identifiers, not a constant placeholder. Include safeguards for coupled changes; if a native API cannot guarantee restoration, stop and restore a manually backed-up duplicate. The core checks equality after writes and captures.
- `capture({stage,sequence})`: return {sequence, frames:{front,left,right}, values:{featureId:number}} from fresh synchronized editor captures. Frames identify private files or evidence records. Verify camera pose, crop, light, neutral expression and asset state in the adapter. The core only validates sequence, frame metadata and numeric values, not image authenticity.

The solver samples the local Jacobian (central where possible, one-sided at bounds), applies region-balanced robust weights, bounded damped least-squares and backtracking, checks fit/total and regional/holdout regressions, returns candidate plus evidence, then restores original in finally. A failed restoration is a hard error, requiring recovery from the native backup. The defaults are provisional; tune tolerances and regression slack using repeated unchanged captures to estimate measurement noise. Record thresholds before comparison, not after. The core always reports verifiedInNativeEditor:false: native evidence, save/reopen and artist approval require separate validation. Do not apply a candidate automatically to an original asset.

## Native validation job

Implement the adapter and observation extraction on each installed editor separately. Start with a small measured set of supported controls; widen only after reliability tests. Validate known perturbations, no-op repeated renders, profile alignment, lock isolation, rejected trial recovery, and control saturation. Compare neutral baseline and refined candidate across every region under matched camera and light, then fit native appearance with geometry protected. Report residuals and unsupported regions; never claim a likeness percentage. Render a three-quarter held-out view for visual review. Save/reopen a duplicate and test expressions if rigged.

Run `node tests/closed-loop.js` (synthetic, no editor). Existing suites remain applicable. Native integration, image extraction, texture/material evaluation, visual likeness and saved project round-trip are not validated by synthetic tests.
