# iPhone Safari handoff · December 15, 2026

**Open issue.** The player reports spontaneous page refreshes and progress loss on iPhone 15 Plus in Safari while advancing years on a small human Earth world. One failure was near year 437. The exact seed and save are unknown. The player still experienced crashes after the first three patches. No physical-device result is available yet for the fourth. Memory pressure is a hypothesis. No iOS termination report has confirmed the cause.

## Where the game lives

- [Public preview](https://luhreally.github.io/Causalis/preview/) served build `e9c29f516613b0299a1dfe954cb6af89cf819f55` when checked December 15. Verify the current build with [build-sha.txt](https://luhreally.github.io/Causalis/preview/build-sha.txt).
- Local checkout `C:/Users/danie/Causalis-work/p73`, branch `universe/preview-all`. Run game commands from its `universe` directory. The local remote named `origin` points to a different checkout. The GitHub branch is `Luhreally/Causalis` → `preview`. Deployment uses the manual `preview.yml` workflow on main. Check the preview build step and the served SHA separately.
- Preview uses the IndexedDB database `causalis-preview`. The separate /universe/ site has different saves. Keep existing player data intact.

## Four deployed commits

1. `90c52a16` grew phone instance buffers on demand, capped resolution and shadows, reduced art caches, loaded checkpoints directly into a cold host, serialized saves and suppressed background frame work.
2. `77fab699` skipped rebuilding unchanged globe and region arrays, deferred phone shader compilation, adjusted Auto quality, kept history in the simulation worker and streamed checkpoint decoding.
3. `1f38262a` changed fast playback scheduling in `src/host/worker.ts` and `host.ts`, reduced summary polling, packed stores individually in `src/kernel/save.ts` and added 30-second phone checkpoints at speeds of at least 10 years per second. Slower speeds retain minute checkpoints.
4. `e9c29f51` added `SlotStream` in `src/host/storage.ts`. Phones drain packed stores into gzip as they become available and hold simulation time until the verified slot write completes. This can briefly pause the clock. In `src/app/main.ts`, unattended globe rendering targets 30 fps during fast playback. A detected phone reload restores a checkpoint paused on Low for that visit, including a manual refresh. The stored graphics preference is preserved.

## Evidence and next investigation

- Typecheck, production build, 32 focused tests and the WebKit and Chromium stability checks passed. The project lint still reported 23 existing findings. No claim of a clean full suite.
- Run `npm run typecheck`, `node --test tests/kernel/save.test.ts tests/host/host.test.ts tests/host/storage.test.ts`, `npm run build`, then `node tools/stability-check.ts`. Add `--public-preview` for the deployed site.
- On the public build, WebKit with the iPhone 15 Plus profile ran `gale 376 ~size small` at the fastest globe speed to year 859. A simulated background event saved the world. A deliberate reload restored year 859 paused on Low and playback reached 860. This does not reproduce an iOS process termination. Local evidence in `p73/universe` includes `rescue-live.log`, `rescue-browser2.log` and `rescue-measure.log`. These files are ignored by Git.
- Year 450 Node samples of additional heap and array buffers during saving were 90 and 70 MiB before streaming, 44 and 75 MiB with streaming. All four decoded document hashes matched. Samples varied and exclude Safari process and GPU memory.
- If crashes persist, collect the exact seed or exported save, iOS version, selected speed, last restored year and any iOS JetsamEvent report. Check whether the failure aligns with autosave or a particular year. Compare the same save at slower playback and top speed, then verify the restored world advances. Avoid clearing Safari site data.


## December 21 follow-up
The iPhone user still reports frequent crashes. Physical termination reason remains unknown. Phone Auto starts and stays Low. Explicit quality settings are preserved. Skip speculative host idle work on phones, limit fast globe data frames to one per 220 ms and reduce fast work slices to 9 ms. Phones use the existing slot format with a direct packed JSON path, avoiding a parse and second serialization of the largest packed chunks. Keep the verified alternate slot. Fast playback checks every two seconds and saves when a century has elapsed with a 12 second cooldown, or after 30 seconds. Slow play retains 60 seconds. A save is not guaranteed at an exact year.
Run node tools/phone-centuries.mjs after npm run build or add --public-preview. In local WebKit at 430 by 932 on gale 376 ~size small, the world reached 586, a forced reload restored 573 and playback continued. This is a synthetic test in a desktop browser. The earlier crash on the player's exact world still requires device evidence.

## Year 2000 stress test

From universe run npm run build and node tools/phone-centuries.mjs --years=2000. Add --public-preview to check the deployed game. The test uses a fresh Playwright WebKit profile, touch, 430 by 932, scale 3, the phone tier and Earth seed gale 376 ~size small. It checks performance.timeOrigin while running at the 100 years/s setting, watches autosaves, then deliberately reloads, checks the saved year and resumes playback. Check the final checkpoint separately from the last observed year. Windows desktop WebKit has different memory limits from iOS.

Before this change the production build reached 2005 in 272.4 seconds, restored 1989 and advanced. The intermediate build reached 2004 in 265.7 seconds, restored 1988 and advanced. CPU contention varied during these runs. The first visitor marker took 4327 and 3982 ms respectively. A separate Node profile matched the ties, town, trade and war hashes every 250 years through 2000 before and after the simulation changes.

- Town construction skips ineligible types in the same priority order. Recipe checks reuse their arrays. Council formation indexes seated members for the current pass.
- The foreground phone worker posts tasks between save slices. SlotStream batches small gzip writes while keeping large payloads separate. Save slots and checkpoint frequency are unchanged.
- Visitor markers use the current year's roster and resolve individual visitors. The full sky view can still request all civilizations.
- Town checkpoint scratch columns now use four bytes per integer instead of eight. The packer handles adjacent integer columns directly. The saved format is unchanged. See tests/kernel/pack.test.ts for equivalence.

Final production run reached 2007 in 255.1 seconds (7.87 years/s). Reload restored 1990 and advanced to 1991. No unplanned reload or page error. The only logged slow host query was annals.run at 119 ms. The interval around year 1666 advanced just 0.8 year in 10.4 seconds. The highest three-second sample of the Windows WebKit web process working set was 3538 MiB near this interval. Investigate checkpoint memory and the cost of the late world further. Desktop process samples do not establish a phone memory budget or the cause of a Safari termination. Local ignored logs include pace-before2.log, pace-final.log and pace-mem.log. Typecheck, build and 98 distinct focused checks across two passes succeeded. Lint still lists 23 unrelated findings.
