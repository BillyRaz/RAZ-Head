---
name: raz-head
description: Fit editable native MetaHuman and Humanoit faces from three neutral views using measured geometry and separate appearance calibration.
---

Use authorized local inputs and duplicate editable characters. No generated or replacement meshes, generated missing views, texture synthesis, or public reference uploads. Never save credentials, MCP pairing codes, licensed assets or private character data in Git.

## 1. Prepare a benchmark

- Use front and anatomical left/right neutral profiles with consistent lens, level gaze and closed relaxed lips. Label visibility and uncertainty; do not fabricate measurements. Check consistency between generated concept views; conflicting targets are evidence limitations, not anatomy to force.
- Capture baseline and candidate at matching focal length, yaw, pitch, roll, crop, scale and neutral expression. Keep opaque hair/accessories out of the way. Use separately matched neutral geometry and appearance lighting; keep camera fixed after alignment. Do not normalize each changing chin/eye distance independently. Verify the camera and projection using stable anchors, not deformable landmarks alone.
- Record dense eye contours (inner/outer canthi, upper/lower lid curves, aperture and tilt), brow paths, nose bridge/alar/tip/nostril contours, lips and Cupid's bow, cheek contours and jaw/chin, plus profile forehead/nose/lips/chin silhouette and ear landmarks. Use a local detector if suitable, verify landmarks against overlays, and correct manually where necessary. Use true visible points only. Mark low-confidence features. Reserve independent contour points as holdout; don't optimize them.
- Use version 1 evidence in evidence.js; document metric units, tolerance, capture IDs and confidence. Full region coverage is mandatory for a completed stage. Sparse or conflicting evidence means partial fit, not a pass.

## 2. Native geometry

- Select a compatible native base using the same scoring protocol across several candidates if supported. Preserve original, topology, rig state, body and neck attachment. Never remove a rig to enable sculpting.
- Identify actual installed APIs through local introspection. Humanoit: paired Control MCP or authorized local Creator runtime; probe supported slider catalog and native save/reopen. MetaHuman: UE editor Python/native API, duplicate asset, verified landmarks and supported fields. Do not map Humanoit slider IDs to MetaHuman coefficient IDs.
- Use closed-loop.js with native adapter contract in FITTING.md. Probe signed changes, verify readback and wait for editor updates. Capture real renders on every trial, retain regional/holdout errors. Reject harmful changes and restore. Use global proportions first, then local eye, nose, lip, brow and jaw refinements. Recompute responses after accepted moves. Do not claim unsupported controls or edit raw DNA without an authorized supported operation.
- Report native limitations and remaining errors, e.g. slider coupling or insufficient lid controls. A stalled solve is not success. Keep unrigged state explicit.

## 3. Native appearance (geometry frozen)

- Only after geometry review, use the separate appearance stage. Capture under fixed neutral lighting with verified texture availability and exposure. Measure robust visible skin color, regional variation, iris color/pattern, brows, eyelash/liner shape, lip color and gloss. Separate shading and makeup from shape; avoid sampling highlights, shadows, hair or sclera as skin.
- Search available native skin texture presets first, then tune documented color, roughness, makeup, iris and brows. Verify texture-source downloads and texture resolution; report if missing. Use existing native textures only. Do not hallucinate capabilities or bake a portrait into an albedo.
- Prove geometry and topology unchanged. Keep hairstyle out of the fitting objective; restore or select hair for presentation only, with disclosure. Return neutral geometry and finished appearance captures separately.

## 4. Review and checkpoint

- Render front, both profiles and an extra three-quarter holdout view, same framing, before/after. Include reference overlays and per-region residuals, accepted/rejected controls and numeric baseline/end results. No single aggregate score proves likeness.
- Apply reviewed candidate to a separate duplicate, save through native facilities, reopen and verify values and captures. Test blink, gaze, smile and jaw when rigged; note unrigged or unavailable checks. Do not overwrite originals or mark production-approved without artist review.
- Keep private outputs locally. Commit only generic code, documentation and synthetic tests.

## V0.2 integration checks

Read FITTING.md for the native-session.js host contract. Confirm active duplicate identity and readback before probing. Use observations.py overlays to check calibration and reject lost points or camera drift. Keep the same capture registration across passes and reserve independent landmarks before measuring. Save the complete response columns privately. Treat projection.py predictions as unverified until checked against real renders. On incomplete evidence, report missing regions, preserve the prior checkpoint, and never label diagnostic scores as accepted changes. Check whether a texture request invokes cloud synthesis before starting it.
