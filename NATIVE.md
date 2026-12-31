# Native integration experiments

The browser still uses the original manual markers and estimated gains. The measured solver is a separate Node API. Run node test.js, node tests/ui.js, node tests/calibrate.mjs and node tests/sampled.js from the repository root. Keep runtime data, measurements, images and assets outside Git.

## Humanoit

Use an exported v1 Creator face and a local source checkout with authorized runtime packages. The headless adapter evaluates the native default body anchor. Characters with different body settings need their own anchor and camera validation.

```js
import {createAdapter} from './humanoit.mjs'
const adapter = await createAdapter(root, originalFace, project)
const {candidate, report} = adapter.fit(target, {locks, weights, passes: 3})
```

Supply project as a synchronous function taking native positions and returning an array of normalized measurements in target order. Keep the two profiles separate. Supply nonnegative confidence weights and catalog IDs or group names to freeze controls. A control lock does not freeze nearby geometry. Inspect the entire response column for coupling. Use only neutral, matching views. Preserve the original and inspect the returned copy in a duplicate before accepting.

The solver samples both directions at each pass, skips controls without bilateral travel, solves a damped bounded least squares problem by coordinate descent and rejects trials without improvement. The result includes the measured columns and accepted errors. The original slider state is restored on exit. Tests cover synthetic responses. Source catalog and face document creation were checked on 1.2.0. Missing licensed package tables prevented native geometry evaluation. MCP inspection required a paired editor. Geometry response, project import, expression fidelity and editor capture remain unverified on this backend.

## Unreal

Run unreal/probe.py in the editor. Use a new unrigged duplicate under /Game/RAZPrivate/ with a Study_ name. Confirm rig status manually. The path guard does not prove duplication or rig status. Open the duplicate and instantiate Study from unreal/native.py with the loaded character. Preserve Study.base privately before edits. Never remove an existing rig.

Study.sample(fields) takes a mapping of control names to dictionaries of integer landmark indices and three-component direction vectors. It samples signed moves and verifies coefficient and landmark restoration. Send the returned dictionary as local JSON to the following Node function.

```js
const propose = require('./sampled')
const prediction = propose(samples, measure, target, {weights, locks})
```

measure maps an array of native XYZ points to a flat numeric array. Multiply each field direction by prediction.state[name] or zero, accumulating contributions per index. Apply the combined dictionary through Study.move. Recompute the error from returned points and call Study.restore on regression or failure. Use a fresh Study for each accepted pass. Study.commit persists the duplicate. Predictions are local linear estimates. Confirm the rendered result after committing because previews can remain stale.

On UE 5.9.0 the five face APIs and front contour tracker were callable. Native bidirectional landmark changes, coefficient restoration, commit and viewport captures were exercised on a preset duplicate. The tracker produced partial front contours. Profile correspondences and projection assumptions require manual review. No validated camera solve, expression test or production likeness claim.