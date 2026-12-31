# Multiview fitting core (experimental)

The legacy browser, calibrate.js, sampled.js and native experiments remain intact. The new CommonJS closed-loop.js is an async, engine-neutral solver. Optional native-session.js, observations.py, projection.py and unreal/session.py modules implement the experimental adapters and observation steps below. The desktop host supplies the editor transport, native protection evidence and reviewed camera calibration.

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

## V0.2 desktop integration

Run Node 22+ and Python with NumPy, SciPy and OpenCV. Run the following from the checkout.

```
node tests/session.js
node tests/humanoit-session.js
node tests/closed-loop.js
python tests/observations_test.py
```

### Observation preparation

1. Use unreal/session.py detect_front inside the local editor with 8-bit packed RGB input. The returned curves cover only the regions detected by the installed tracker. For other regions provide ordered, visible seed curves. Never mirror a missing side. observations.silhouette takes the nose direction on screen and horizontal scanlines against a clean background. Review for hair, neck or background contamination.
2. Call observations.trace with an image and a list of curves. A curve contains id, region, points (ordered pixel pairs), confidence in [0,1], held (indices reserved before fitting), and optional manual (string index to corrected pixel pair). Inspect overlay SVGs locally. Cyan indicates fitting points, gold holdouts and red low confidence. SVGs embed private images. Use separate physical locations for validation, registration and training, including across curve endpoints. Review confidence manually. Gradient strength alone does not guarantee correspondence.
3. Use camera with calibrated intrinsics, distortion and at least six noncoplanar native anchors. It returns a rotation vector and translation for cv.projectPoints. Use align for fixed similarity registration only after perspective correction. Freeze the resulting matrix per view. Run verify_registration on independent textured anchors outside edited regions for each frame. Abort on unstable camera, exposure, or pose. Face motion or inconsistent perspective cannot be repaired by normalizing each capture independently.
4. Call features once per view with paired reviewed rows and the fixed matrix. Concatenate feature arrays in a version 1 spec. Track against the original candidate baseline via track and values, never against the last trial. Use separate reviewed masks with appearance for robust Lab summaries. Contrast is a lighting-dependent observable, not a direct measurement of roughness.
5. For a warm start only, projection.response takes native signed samples and a fixed projection function. projection.propose solves disjoint groups in order, excluding holdouts. The linear prediction is not a rendered observation. Validate it with a fresh capture before considering a save.

### Host responsibilities

Supply native-session.humanoit with call(name,args) returning the raw MCP tool result, duplicate (current filename), definitions (id, stage, region, probe and limit), saveFrame(image,view,meta) returning a unique private file ID, guard returning actual topology, rig and body identifiers, cameras keyed by view and measure returning the observed feature dictionary. Use only an authorized paired private project. Discovery takes limits and increments from list_controls. Missing cameraKey or a missing duplicate blocks this adapter. A cameraKey alone cannot prove the crop stayed fixed.

For Unreal put native.py and session.py on the editor Python import path. Instantiate LandmarkSession on a registered unrigged study duplicate with an index-to-region map and native_guard callback that reads topology and rig. Supply native-session.metahuman with bridge(operation,payload) dispatching only catalog, read, protection and write on that instance. Also provide render(view,meta) returning a unique id, view, verified camera and local frame location, plus cameras and measure. Map only reviewed axes. New sessions take a new baseline. Do not commit inside the solver.

Call staged(adapter,spec,groups,options) with ordered arrays of IDs or regions. Each stage requires full confident coverage. Keep an independent backup. If external edits break readback or protection, recover from the backup. The solver reports signed sensitivities in observation units per native step unit. Only save a reviewed candidate separately. Do not start appearance until geometry is accepted and independently frozen.

### Known limitations

The local editor can omit camera metadata and the paired browser can withhold project writes. Unreal viewport drags can return stale frames or drift. The stock high-resolution request in the tested build invokes cloud texture synthesis. Leave it disabled in local-only workflows. The tracker is partial and profiles still require seed review. These modules do not provide automatic native base selection, texture downloads, rigging, a general-purpose camera controller or a validated end-to-end likeness result.
