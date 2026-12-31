# RAZ Head

A local three-view facial sculpting experiment for RAZ Studio. Version 0.1 compares portraits with an existing character and proposes six Humanoit slider changes. No generated views, head mesh, uploads or server. The desktop modules separately support experimental native editing.

## Experimental multiview native backend

See [FITTING.md](FITTING.md) for the new asynchronous, region-balanced, regression-gated fitting core with independent geometry and appearance stages. The optional desktop adapters and local contour tools require editor transport, reviewed landmarks and camera setup. [NATIVE.md](NATIVE.md) documents the existing native experiments. Use the updated [agent skill](skills/raz-head/SKILL.md) for desktop integration and visual acceptance. The following browser guide describes the legacy 0.1 prototype.

## Start on Windows

Extract the whole ZIP and double-click **index.html** in Chrome or Edge. The local app has no runtime dependencies. Keep the tab open until both downloads are saved.

1. In [Humanoit](https://humanoit.dev/), save a separate copy of the project and export a Creator face as a v1 .face.json file. Capture its neutral left profile, front and right profile. Use level, nearly orthographic cameras. Hide hair that covers markers.
2. Load three corresponding real photos in Reference photos. Left means the subject's left cheek is visible. Use neutral expressions, centered gaze and consistent distance. Click each requested point. Front pairs follow screen order. Use the widest nostril edges and the jaw corners below the ears. On each profile mark the outer eye corner, lowest chin point, nose tip and foremost chin point. Drag to correct or undo.
3. Repeat in Character captures with the three screenshots. This manual baseline replaces live editor readback in this prototype. There are 17 marks per set.
4. Review the proposed changes. Save measurements for a private record. Load the matching original face file and save a face copy. The app cannot prove the file matches the captures. It edits only selected head.values fields, preserving other JSON data. The copy may contain private appearance data.
5. Import the copy in a duplicate Humanoit project and inspect all three views and facial motion. To revert, reopen the original. Each strength setting starts from the loaded file. Reloading discards images and markers.

## What the numbers mean

Target minus baseline, normalized separately by eye-to-chin height. Front widths project onto the pupil axis. Front error order is pupil spacing, nose width, mouth width and jaw width. Profile order is nose and chin projection relative to the visible outer eye corner. Both profiles vote equally. A difference above 0.05 or opposing changes each above 0.01 holds that control. The gains in solver.js are provisional. A pass moves at most 20 slider units at 100% strength, capped to ±100. These are requested deltas before clipping. Profile tilt, focal length, gaze and changing chin height can bias results. No camera solve, automated detection, independent asymmetry correction or live editor connection yet.

## Development handoff

- Run `node test.js` and `node tests/ui.js` from the root. Optional browser smoke test with Python Playwright and Chromium installed: `python tests/browser.py`. The browser test uses blank calibration frames and synthetic clicks.
- Check [Humanoit face serialization](https://github.com/azakhary/humanoit/blob/main/src/precision/document.js) and [slider definitions](https://github.com/azakhary/humanoit/blob/main/src/head/catalog.js) against your build. Verify a zero-strength round trip first. Then perturb each control ±5 on a duplicate, record normalized measurements, restore the baseline and estimate each response column as (positive sample − negative sample) divided by 10. Replace gains with a bounded joint solve after validation.
- Run unreal/probe.py via Execute Python Script in Unreal Editor with Python and MetaHuman plugins enabled. Check Output Log for RAZ Head. See [Epic scripting guide](https://dev.epicgames.com/documentation/metahuman/metahuman-creator-python-scripting-in-unreal-engine). Next, test readback, small landmark moves and restoration on a duplicate editable asset. Verify native results before building a write adapter.
- Agent instructions are in skills/raz-head/SKILL.md. Keep private inputs and outputs outside Git. No third-party character data is bundled.
