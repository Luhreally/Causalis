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
