// The town mode's own chrome, looked at (asked 2026-11-25: "the ui and ux could be better for the rimworld/df/og
// causalis mode"): on a save given, at a phone's size and a desk's, a town gone to and its 🏘️ Run town pressed; the
// ways to run it asked on entering; by hand: the bar (its date, season, year, clock, warmth and weather), the paces'
// pill (a day a second measured), the alert column after a fire is sent on it, an alert tapped (the eye goes there and
// its inspector opens), the menu, every sheet, the inspector at each of its heights and docked, one of its people
// chosen (a ring and their name over them), a building's inspector, the night; run by its head; watched; left. The guide
// (U6): each way's welcome once and again from ≡, a lesson of each way's track ticked by its act, What now? by the way
// played, a key's words held for on a phone (or rested on at a desk) clear of it, the game's words from ≡ and from a
// help page's foot, and the clock stopped on a grave alert where that is chosen. The head's desk (U7): from the ways,
// from What now? and from the head's page, with Back; its rows each with its number; a matter taken over listed with
// Give back, and given back. Watched as stories (U8): a follow key sends the eye to one of its kind and says why, Next
// goes on within it; the quiet nights hurried, the clock saying so; at a day's turn the chronicle's card, its Go to, its
// page with the day before and Back, and the card put away. Hours and the town's own work (U10): the grid's own columns
// and their key, Make healer, a person's hours painted by a tap and a drag and shown, and hours given to many. Every
// state is read for overlap by the overlap gate's own reading (tools/hud-read.ts) and its stills kept (--shots), to be
// looked at. (npm run build first: it reads dist/.)
//   node tools/place-ui-look.ts --save file.save [--shots dir] [--people 400 | --town ref] [--browser webkit] [--only phone]
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { preview } from "vite";
import { chromium, webkit, type Page } from "playwright";
import { loadWorld, rulesetId, seedFromText } from "../src/kernel/index.ts";
import { EARTH } from "../src/host/planet.ts";
import { populationContext } from "../src/sim/index.ts";
import type { PlaceFrame } from "../src/bridge/index.ts";
import { hudRead, type HudRead } from "./hud-read.ts";

const argv = process.argv.slice(2),
  arg = (name: string) => {
    const at = argv.indexOf(name);
    return at >= 0 ? argv[at + 1] : undefined;
  },
  shots = arg("--shots"),
  saveFile = arg("--save"),
  people = Number(arg("--people") ?? 400),
  townRef = arg("--town"),
  engine = arg("--browser") ?? "chromium",
  only = arg("--only");
if (!saveFile) throw new Error("--save file.save");
if (shots) mkdirSync(shots, { recursive: true });
const problems: string[] = [],
  say = (s: string) => console.log(`  ${s}`),
  check = (ok: boolean, what: string) => {
    if (!ok) problems.push(what);
    say(`${ok ? "ok " : "NOT"} ${what}`);
  };

const bytes = readFileSync(saveFile),
  doc = JSON.parse(gunzipSync(bytes).toString("utf8")) as Parameters<typeof loadWorld>[0],
  world = loadWorld(
    doc,
    (s) => EARTH.build(s),
    rulesetId(EARTH.build(seedFromText(doc.seed)), EARTH.version),
    { allowRulesetChange: true },
  ).world,
  ctx = populationContext(world),
  town = ctx.settlements
    .all()
    .filter((s) => ctx.settlements.held(s.ref) && (!townRef || s.ref === townRef))
    .reduce((a, b) => (Math.abs(b.population - people) < Math.abs(a.population - people) ? b : a));
console.log(
  `a town entered: ${town.name} (${town.ref}), ${town.population} people, year ${Math.floor(world.now / 31_536_000)}`,
);

const root = fileURLToPath(new URL("..", import.meta.url)),
  server = await preview({ root, logLevel: "silent", preview: { port: 4437, strictPort: false } }),
  base = server.resolvedUrls!.local[0]!,
  browser =
    engine === "webkit"
      ? await webkit.launch()
      : await chromium.launch({
          args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"],
        });
console.log(`browser: ${engine} ${browser.version()}`);
const READ = hudRead([], 1);
/** The keys whose face is a sign (U3), and a reading of those shown with no word under them, or a word cut by them. */
const SIGN_KEYS = [
  ".place-insp-back",
  ".place-insp-ahead",
  ".place-insp-follow",
  ".place-insp-info",
  ".place-insp-page",
  ".place-insp-helpkey",
  ".place-insp-shut",
  ".place-lens-key",
  ".place-mode",
  ".place-leave",
  ".place-menu-key",
  ".place-row-unpin",
  ".place-info",
  ".place-log-go",
  ".place-watch-why",
  ".place-watch-stay",
  ".place-watch-next",
  ".place-sheet-help",
  ".place-sheet-shut",
  ".place-sheet-back",
  ".place-insp-go",
  ".place-levels-up",
  ".place-levels-down",
  ".place-pick-one",
  ".place-chron-shut",
].join(", ");
const SIGNED = `(() => { const out = []; for (const b of document.querySelectorAll(${JSON.stringify(SIGN_KEYS)})) { const r = b.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) continue; const w = b.querySelector(".place-capkey-words"); if (w) { const q = w.getBoundingClientRect(); if (!(q.width > 0 && q.height > 0 && (w.textContent ?? "").trim() && q.left >= r.left - 0.5 && q.right <= r.right + 0.5 && q.bottom <= r.bottom + 0.5)) out.push(b.className + " cut"); } else if (!/[A-Za-z]{3}/.test(b.textContent ?? "")) out.push(b.className + " " + JSON.stringify(b.textContent)); } return out; })()`;
type State = { on: boolean; town: string | null; told: PlaceFrame | null; ran: string };

for (const view of [
  {
    name: "phone",
    options: {
      viewport: { width: 430, height: 932 },
      deviceScaleFactor: engine === "webkit" ? 1 : 2,
      hasTouch: true,
      isMobile: true,
    },
  },
  { name: "desk", options: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
] as const) {
  if (only && only !== view.name) continue;
  console.log(`${view.name} (${view.options.viewport.width}x${view.options.viewport.height})`);
  const context = await browser.newContext(view.options),
    page: Page = await context.newPage(),
    errors: string[] = [];
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => errors.push(`${e.message}\n${e.stack ?? ""}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const phone = view.name === "phone",
    k = <T>(code: string): Promise<T> => page.evaluate(code) as Promise<T>,
    until = async (what: string, ok: () => Promise<boolean>, ms = 30000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await ok().catch(() => false)) return true;
        await page.waitForTimeout(100);
      }
      problems.push(`${view.name}: ${what} did not come`);
      say(`NOT ${what}`);
      return false;
    },
    shot = async (name: string) => {
      if (shots) await page.screenshot({ path: join(shots, `${view.name}-${name}.png`) });
    },
    state = () => k<State>("globalThis.causalis.place.state()"),
    // (Where the eye is, x and z of the stage's camera, for Go to (R7); null where it cannot be read.)
    eye = () =>
      k<[number, number] | null>(
        "(() => { const c = globalThis.causalis.stage?.camera; const p = c?.getPosition?.(); return p ? [p.x, p.z] : null; })()",
      ),
    read = async (name: string) => {
      const r = await k<HudRead>(READ);
      check(
        r.overlaps.length === 0,
        `${name}: nothing of the HUD lies over anything (${r.overlaps.slice(0, 3).join("; ")})`,
      );
      check(
        r.covered.length === 0,
        `${name}: every control can be reached (${r.covered.slice(0, 3).join("; ")})`,
      );
      check(
        r.off.length === 0 && r.gone.length === 0,
        `${name}: nothing off the screen (${[...r.off, ...r.gone].slice(0, 3).join("; ")})`,
      );
      const small = r.small.filter((x) => /place-|town-place/.test(x));
      if (phone)
        check(
          small.length === 0,
          `${name}: none of its own controls smaller than a fingertip (${small.slice(0, 4).join("; ")})`,
        );
      // (Every key whose face is only a sign has its word under it, whole within it: a phone shows no title. U3.)
      const bare = await k<string[]>(SIGNED);
      check(
        bare.length === 0,
        `${name}: every key that is only a sign has its word under it (${bare.slice(0, 3).join("; ")})`,
      );
    },
    look = async (name: string, what: string) => {
      await page.waitForTimeout(400);
      await shot(name);
      await read(what);
    },
    tap = (x: number, y: number) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)),
    box = (selector: string) =>
      k<{ x: number; y: number; w: number; h: number } | null>(
        `(() => { for (const e of document.querySelectorAll(${JSON.stringify(selector)})) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; } return null; })()`,
      ),
    shown = (selector: string) =>
      k<number>(
        `[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length`,
      ),
    text = (selector: string) =>
      k<string>(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? ""`),
    /** The lessons' card's What now? key a footer in its flow: under its list and within the card, over none of it (U2). */
    guideFooter = async (where: string): Promise<void> => {
      const laid = await k<{ now: number; list: number; card: number; end: number } | null>(
        `(() => { const n = document.querySelector(".place-guide-now")?.getBoundingClientRect(), l = document.querySelector(".place-guide-list")?.getBoundingClientRect(), c = document.querySelector(".place-guide")?.getBoundingClientRect(); return n && l && c && n.height > 0 ? { now: n.top, list: l.bottom, card: c.bottom, end: n.bottom } : null; })()`,
      );
      check(
        !!laid && laid.now >= laid.list - 0.5 && laid.end <= laid.card + 0.5,
        `What now? on the lessons' card a footer under its list, ${where} (${JSON.stringify(laid)})`,
      );
    },
    press = async (selector: string, what: string): Promise<boolean> => {
      // (Scrolled to within what holds it, as a finger would: a person's page at half the screen on a phone runs past its
      // fold. Then where it has come to rest: a sheet still rising or a row of tabs still scrolling moves it from under it.)
      await k<void>(
        `(() => { for (const e of document.querySelectorAll(${JSON.stringify(selector)})) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) { e.scrollIntoView({ block: "nearest", inline: "nearest" }); return; } } })()`,
      );
      let at = await box(selector);
      for (let n = 0; at && n < 20; n++) {
        await page.waitForTimeout(100);
        const next = await box(selector);
        if (next && Math.abs(next.x - at.x) < 0.5 && Math.abs(next.y - at.y) < 0.5) break;
        at = next;
      }
      check(!!at, `${what} is there to press`);
      if (!at) return false;
      const met = await k<string | null>(
        `(() => { for (const e of document.querySelectorAll(${JSON.stringify(selector)})) { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) continue; const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t && (t === e || e.contains(t)) ? null : (t ? t.tagName + "." + t.className : "nothing"); } return null; })()`,
      );
      check(met === null, `${what} is what a finger there meets (${met ?? ""})`);
      await tap(at.x, at.y);
      await page.waitForTimeout(350);
      return true;
    },
    /** A way's welcome (U6): heading the lessons' card the first time the way is taken up, saying what to try first; looked
     * at; put away by Got it. */
    welcomed = async (way: string, what: string): Promise<void> => {
      await page.waitForTimeout(500);
      const sel = `.place-guide-welcome[data-way="${way}"]`;
      check(
        (await shown(sel)) === 1,
        `${what}: its welcome heads the lessons' card, the first time`,
      );
      check(/Try first/.test(await text(sel)), `${what}: its welcome says what to try first`);
      await look(`02w-welcome-${way}`, `${what}: its welcome`);
      await press(".place-guide-welcome-ok", `Got it, for the welcome of ${what}`);
      check((await shown(".place-guide-welcome")) === 0, `${what}: its welcome put away`);
    },
    /** The lessons done, of the track of the way played now (U6: the card draws that track's alone). */
    lessonsDone = () =>
      k<string[]>(
        '[...document.querySelectorAll(".place-guide-lesson.done")].map((e) => e.dataset.lesson)',
      ),
    /** The town's clock run at an hour a second to an hour of its day, then stopped. */
    toHour = async (from: number, to: number, what: string) => {
      await k(`globalThis.causalis.client.setSpeed(3600)`);
      await until(
        what,
        async () => {
          const h = ((((await state()).told?.t ?? 0) % 86400) + 86400) % 86400;
          return h >= from * 3600 && h < to * 3600;
        },
        90000,
      );
      await press('.place-pace[data-pace="0"]', "the pause");
    };

  const name = "earth:place-ui-look",
    q = `universe=earth&seed=${encodeURIComponent(doc.seed)}`;
  await page.goto(`${base}?${q}&hold=1`);
  await page.waitForFunction(
    () => !!(globalThis as { causalis?: { client?: unknown } }).causalis?.client,
    undefined,
    { timeout: 120000 },
  );
  await page.waitForFunction(
    () => ((globalThis as { causalis?: { drawn?: () => number } }).causalis?.drawn?.() ?? 0) > 0,
    undefined,
    { timeout: 180000 },
  );
  await page.evaluate(
    async ([data, keep]) => {
      const b = Uint8Array.from(atob(data as string), (c) => c.charCodeAt(0));
      const c = (
        globalThis as unknown as {
          causalis: {
            client: {
              importSave(b: Uint8Array): Promise<unknown>;
              save(n: string): Promise<unknown>;
            };
          };
        }
      ).causalis.client;
      await c.importSave(b);
      await c.save(keep as string);
    },
    [bytes.toString("base64"), name],
  );
  await page.goto(`${base}?${q}&load=${encodeURIComponent(name)}&hold=1`);
  await page.waitForFunction(
    () => ((globalThis as { causalis?: { drawn?: () => number } }).causalis?.drawn?.() ?? 0) > 0,
    undefined,
    { timeout: 180000 },
  );
  await page.waitForTimeout(600);
  await k(`globalThis.causalis.goTo(${JSON.stringify(town.ref)})`);
  await until(
    "the town drawn",
    async () =>
      (await k<string>("globalThis.causalis.scale()")) === "village" &&
      (await k<string | undefined>("globalThis.causalis.planNow()?.ref")) === town.ref,
  );
  await page.waitForTimeout(2500);
  check(/Run town/.test(await text(".town-place")), "the god game's key says 🏘️ Run town");
  await look("01-god-bar", "the town, before it is run");
  // (What the page holds on its graphics card, the god game's scene and the town's, before it is run and while it is.)
  const vram = () =>
    k<{ tex: number; vb: number; ib: number } | null>(
      "(() => { const v = globalThis.causalis.stage?.device?._vram; return v ? { tex: v.tex, vb: v.vb, ib: v.ib } : null; })()",
    );
  const mb = (v: { tex: number; vb: number; ib: number } | null) =>
    v
      ? `${((v.tex + v.vb + v.ib) / 1048576).toFixed(1)} MB (textures ${(v.tex / 1048576).toFixed(1)}, meshes ${((v.vb + v.ib) / 1048576).toFixed(1)})`
      : "not told";
  const godVram = await vram();
  say(`graphics memory before the town is run: ${mb(godVram)}`);

  // Entered: its loading screen while its chunk comes and its people are read (O1), then the ways to run it asked.
  // (The mode's chunk fetched as over a slow line, a second and a half: its loading screen stands to be looked at.)
  await page.route(/townplace-[^/]*\.js$/, async (r) => {
    await new Promise((done) => setTimeout(done, 1500));
    await r.continue();
  });
  if (!(await press(".town-place", "🏘️ Run town"))) continue;
  if (
    await page
      .waitForSelector(".place-load:not([hidden])", { timeout: 3000 })
      .then(() => true)
      .catch(() => false)
  )
    // (At once: it stands a few hundred ms, less than a look's wait.)
    await shot("01b-loading");
  await until("the town entered", async () => {
    const s = await state();
    return s.on && !!s.told;
  });
  {
    const c = await k<{ loaded: number }>("globalThis.causalis.place.uiCost()");
    say(`the loading screen stood ${Math.round(c.loaded)} ms`);
    check((await shown(".place-load")) === 0, "the loading screen is away once entered");
  }
  await page.waitForTimeout(1500);
  check((await shown(".place-mode-choice")) === 3, "the three ways are asked on entering");
  // (The first time in, a welcome over the ways: G4. Once a way is chosen, never again.)
  check(
    (await shown(".place-welcome")) > 0 && /Welcome/.test(await text(".place-welcome")),
    "a welcome the first time in",
  );
  check(/leave/i.test(await text(".place-welcome")), "the welcome says how to leave");
  await look("02-choose-on-entry", "the ways asked on entering");
  await press('.place-mode-choice[data-mode="hand"]', "✋ Run it");
  check((await shown(".place-welcome")) === 0, "the welcome gone once a way is chosen");
  await welcomed("hand", "run by hand");
  await page.waitForTimeout(1200);
  const date = await text(".place-date");
  check(
    /^(Winter|Spring|Summer|Autumn) · day \d+ · year \d+$/.test(date),
    `the bar's date: "${date}"`,
  );
  const air = await text(".place-air");
  check(/-?\d+°/.test(air), `the bar's warmth and weather: "${air}"`);
  await look("03-hand", "the town run by hand");
  // (Every key's words reached with no title shown, U6: a finger held still on a key tells them in a tip, firing nothing;
  // on a desk the pointer rested on it. The tip clear of the key, and on the screen.)
  {
    type Held = {
      tip: { l: number; t: number; r: number; b: number } | null;
      key: { l: number; t: number; r: number; b: number };
      words: string;
      title: string;
      lens: boolean;
      W: number;
      H: number;
    };
    const readTip = `(() => { const b = document.querySelector(".place-lens-key"), r = b.getBoundingClientRect(), t = document.querySelector(".place-holdtip"), q = t && !t.hidden ? t.getBoundingClientRect() : null; return { tip: q ? { l: q.left, t: q.top, r: q.right, b: q.bottom } : null, key: { l: r.left, t: r.top, r: r.right, b: r.bottom }, words: t && !t.hidden ? t.textContent ?? "" : "", title: b.getAttribute("title") || b.dataset.tip || "", lens: document.querySelector(".place-hud").classList.contains("lens-on"), W: innerWidth, H: innerHeight }; })()`;
    let held: Held;
    if (phone) {
      held = await k<Held>(
        `(async () => { const b = document.querySelector(".place-lens-key"), r = b.getBoundingClientRect(), at = { bubbles: true, pointerType: "touch", pointerId: 7, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }; b.dispatchEvent(new PointerEvent("pointerdown", at)); await new Promise((d) => setTimeout(d, 700)); b.dispatchEvent(new PointerEvent("pointerup", at)); b.click(); await new Promise((d) => setTimeout(d, 200)); return ${readTip}; })()`,
      );
    } else {
      const at = await box(".place-lens-key");
      if (at) {
        await page.mouse.move(at.x - 40, at.y + 60);
        await page.mouse.move(at.x, at.y, { steps: 4 });
      }
      await page.waitForTimeout(900);
      held = await k<Held>(readTip);
    }
    say(`a key's words held for: ${JSON.stringify(held)}`);
    const t = held.tip,
      key = held.key;
    check(
      !!t && held.words.length > 10,
      `a key's words shown in a tip (${held.words.slice(0, 60)})`,
    );
    if (phone) check(!held.lens, "a finger held on a key fires nothing: no overlay turned on");
    if (t) {
      check(
        t.b <= key.t + 0.5 || t.t >= key.b - 0.5 || t.r <= key.l + 0.5 || t.l >= key.r - 0.5,
        `the tip lies clear of the key it tells of (${JSON.stringify({ t, key })})`,
      );
      check(
        t.l >= 0 && t.t >= 0 && t.r <= held.W + 0.5 && t.b <= held.H + 0.5,
        "the tip lies on the screen",
      );
    }
    await shot("03t-held-tip");
    // (Put away by the next press anywhere, or the pointer gone from the key: its title given back.)
    if (phone)
      await k(
        `document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }))`,
      );
    else {
      const vp = page.viewportSize()!;
      await page.mouse.move(vp.width / 2, vp.height / 2, { steps: 4 });
    }
    await page.waitForTimeout(300);
    const after = await k<Held>(readTip);
    check(!after.tip, "the tip put away");
    check(
      (
        (await k<string | null>(
          `document.querySelector(".place-lens-key").getAttribute("title")`,
        )) ?? ""
      ).length > 10,
      "the key's title as it was",
    );
    // (A tap still fires it: the overlays' checks below press it.)
  }
  say(`graphics memory while it is run: ${mb(await vram())}`);

  // (The paces in plain units a second, as the god bar's "1 month/s": never "1m" read as a month. U2.)
  const paceWords = await k<string[]>(
    '[...document.querySelectorAll(".place-pace[data-pace]")].filter((e) => e.dataset.pace !== "0").map((e) => e.textContent ?? "")',
  );
  check(
    paceWords.length === 4 && paceWords.every((w) => /^\d+ (min|hr|day)\/s$/.test(w)),
    `the paces in plain units a second: ${paceWords.join(", ")}`,
  );
  // A day a second: how far its clock goes in four seconds of the page's.
  await press('.place-pace[data-pace="86400"]', "the day-a-second pace");
  const t0 = (await state()).told?.t ?? 0,
    w0 = Date.now();
  await page.waitForTimeout(4000);
  const t1 = (await state()).told?.t ?? 0,
    secs = (Date.now() - w0) / 1000;
  say(
    `a day a second: ${((t1 - t0) / 86400 / secs).toFixed(2)} days of the town a second of the page`,
  );
  check(t1 - t0 > 86400, "its clock goes on by days at a day a second");
  await press('.place-pace[data-pace="600"]', "the ten-minutes-a-second pace");

  // (Pause on a grave alert, U6: off unless chosen; chosen in the menu before the fire below, which then stops the clock.)
  await press(".place-menu-key", "≡, for the pause on danger");
  check(/: off$/.test(await text(".place-menu-pause")), "the pause on danger is off unless chosen");
  await press(".place-menu-pause", "⏸ Pause on danger");
  check(/: on$/.test(await text(".place-menu-pause")), "the pause on danger chosen, and says so");
  await press(".place-menu-key", "≡ again, to close it");
  // Alerts: a fire sent on the town, told in the column; tapped, the eye goes there.
  await k(
    `globalThis.causalis.client.command("act.fire", { village: ${JSON.stringify(town.ref)} })`,
  );
  await until(
    "a fire in the alerts",
    async () => !!(await state()).told?.notices.some((n) => n.key.startsWith("fire")),
    40000,
  );
  await page.waitForTimeout(1200);
  {
    const pace = await k<string>(`document.querySelector(".place-pace.on")?.dataset.pace ?? ""`),
      said = await k<string>(
        `[...document.querySelectorAll(${JSON.stringify(phone ? ".place-notice:not([hidden]) .place-notice-words" : ".place-alert-words")})].map((e) => e.textContent ?? "").find((w) => /^Paused: /.test(w)) ?? ""`,
      );
    check(
      pace === "0",
      `a grave alert stopped the town's clock, the pause on danger chosen (${pace})`,
    );
    check(said !== "", `the alert says the clock was stopped for it: "${said.slice(0, 70)}"`);
    await look("04p-paused", "the clock stopped on a grave alert, and said");
    await press(".place-menu-key", "≡, to let the pause on danger go");
    await press(".place-menu-pause", "⏸ Pause on danger, off again");
    check(/: off$/.test(await text(".place-menu-pause")), "the pause on danger off again");
    await press(".place-menu-key", "≡ again, to close it");
  }
  await press('.place-pace[data-pace="0"]', "the pause");
  say(
    `alerts: ${((await state()).told?.notices ?? []).map((n) => `[${n.level}${n.icon} ${n.n}] ${n.words}`).join(" | ")}`,
  );
  check((await shown(".place-alert")) > 0, "the alert column is shown");
  await look("04-alerts-fire", "the alerts, a fire among them");
  // (Entered at midnight all are within: the eye as it is put on entering, by day, where most of them are out of doors.)
  await k("globalThis.causalis.place.reframe()");
  await page.waitForTimeout(1800);
  const px = await k<number>("globalThis.causalis.place.figurePx()");
  say(`its people stand ${px.toFixed(1)} px tall as the eye is put on entering, by day`);
  check(px >= 24, `its people are a finger's breadth tall on entering (${px.toFixed(1)} px)`);
  await look("03b-entry-by-day", "the eye as put on entering, by day");
  // What the mode's chrome costs a frame of the page: four seconds at ten minutes a second, one of its people chosen.
  {
    const one = await k<string | null>("globalThis.causalis.planNow()?.people[0]?.ref ?? null");
    if (one) await k(`globalThis.causalis.place.inspect(${JSON.stringify(one)})`);
    // (Their page laid out first: its first laying is told apart, as the inspector's answer; a frame's is what is kept.)
    for (
      let end = Date.now() + 5000;
      one &&
      Date.now() < end &&
      (await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""')) !== "person";
    )
      await page.waitForTimeout(100);
    await press('.place-pace[data-pace="600"]', "the ten-minutes-a-second pace");
    await page.waitForTimeout(300);
    await k("globalThis.causalis.place.uiCost()");
    await page.waitForTimeout(4000);
    const c = await k<{ ms: number; frames: number; signs?: unknown; parts?: unknown }>(
      "globalThis.causalis.place.uiCost()",
    );
    say(`  of it, the signs over heads: ${JSON.stringify(c.signs ?? null)}`);
    say(`  of it, pages laid and frames told: ${JSON.stringify(c.parts ?? null)}`);
    await press('.place-pace[data-pace="0"]', "the pause");
    await k("globalThis.causalis.place.inspect(null)");
    say(
      `the mode's chrome: ${(c.ms / Math.max(1, c.frames)).toFixed(3)} ms a frame over ${c.frames} frames (its alerts, clock, sky, ring and name)`,
    );
    check(c.frames > 0 && c.ms / c.frames < 0.3, "the mode's chrome costs a frame under 0.3 ms");
  }
  // Over heads near the eye (Q1): what bears most on them or what they are at, and a mark between two talking; none over
  // another.
  {
    let b = { signs: 0, talks: 0, near: 0 };
    for (let tries = 0; tries < 12 && !b.signs; tries++) {
      await page.waitForTimeout(500);
      b = await k<{ signs: number; talks: number; near: number }>(
        "globalThis.causalis.place.state().bubbles",
      );
    }
    say(
      `over heads near the eye: ${b.signs} signs, ${b.talks} of them two talking, of ${b.near} near it with one`,
    );
    say(
      `  what they cost: ${JSON.stringify(await k("globalThis.causalis.place.state().bubbles.ms"))}`,
    );
    check(b.signs > 0 || b.near === 0, "signs over heads near the eye, where any near it has one");
    const over = await k<number>(
      `(() => { const r = [...document.querySelectorAll(".place-bubble:not(.off)")].map((e) => e.getBoundingClientRect()); let n = 0; for (let a = 0; a < r.length; a++) for (let c = a + 1; c < r.length; c++) if (r[a].left < r[c].right - 1 && r[c].left < r[a].right - 1 && r[a].top < r[c].bottom - 1 && r[c].top < r[a].bottom - 1) n++; return n; })()`,
    );
    check(over === 0, `no sign over another (${over})`);
    await look("03c-bubbles", "signs over heads near the eye");
  }
  // (The fire's alert's own key, U16: the young kept indoors while it burns; on a phone in the alert's notice line, on a
  // desk beside it. Let go of again after, so the town goes on as it was. After the eye as put on entering, which reads
  // the town as it stands, its young out of doors.)
  {
    const act = phone ? ".place-notice:not([hidden]) .place-notice-act" : ".place-alert-act",
      indoors = () =>
        k<string>(
          `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${JSON.stringify(town.ref)}, of: ${JSON.stringify(`plcu:${town.ref}`)} } }).then((x) => (x?.areas ?? []).find((a) => a.k === -1)?.kept.map((w) => w.words + ", " + w.while).join("; ") ?? "", () => "")`,
        );
    if (phone && (await shown(act)) === 0)
      await press('.place-alert[data-key^="fire"]', "the fire's alert, for its key");
    if (
      await until("the fire's Keep the young indoors key", async () => (await shown(act)) > 0, 8000)
    ) {
      const key = await box(act);
      check(
        !!key && Math.min(key.w, key.h) >= 44,
        `its key a fingertip's size (${key ? `${Math.round(key.w)}x${Math.round(key.h)}` : "none"})`,
      );
      await look("04q-alert-indoors", "a fire's alert with its Keep the young indoors key");
      await press(act, "🏠 Keep the young indoors, from the fire's alert");
      await until(
        "the young kept indoors",
        async () => /The young, while the fire burns/.test(await indoors()),
        8000,
      );
      check(
        /The young, while the fire burns/.test(await indoors()),
        `the young kept indoors from the alert: "${await indoors()}"`,
      );
      await until("its key gone", async () => (await shown(act)) === 0, 8000);
      check((await shown(act)) === 0, "the alert's key gone once the young are kept indoors");
      await k(
        `globalThis.causalis.place.order("place.keep", { who: "young", area: null, while: "fire" })`,
      );
    }
    if (phone) {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
    }
  }
  // (An alert's words reached with no hover, U3: a finger held on its key tells them in the notice line, going nowhere.)
  if (phone) {
    if ((await shown(".place-notice-shut")) > 0)
      await press(".place-notice-shut", "the notice put away");
    const before = await k<string | null>("globalThis.causalis.place.state().inspected.ref");
    await k(
      `document.querySelector(".place-alert")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }))`,
    );
    await page.waitForTimeout(700);
    await k(
      `(() => { const b = document.querySelector(".place-alert"); b?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch" })); b?.click(); })()`,
    );
    await page.waitForTimeout(400);
    const words = await k<string>(
      `document.querySelector(".place-notice:not([hidden]) .place-notice-words")?.textContent ?? ""`,
    );
    check(
      words.length > 3 &&
        (await k<string | null>("globalThis.causalis.place.state().inspected.ref")) === before,
      `a finger held on an alert tells its words and goes nowhere ("${words.slice(0, 60)}")`,
    );
    await look("04b-alert-held", "an alert's words, a finger held on it");
  }
  await press(".place-alert", "the gravest alert");
  await page.waitForTimeout(1300);
  await look("05-alert-tapped", "an alert tapped: the eye gone there");
  // (The notice line's words and its alert's key count from one reading: a count in the words is the key's. U2.)
  await page.waitForTimeout(1500);
  const told = await k<{ words: string; n: string } | null>(
    `(() => { const w = document.querySelector(".place-notice:not([hidden]) .place-notice-words[data-key]"); if (!w) return null; const n = document.querySelector(\`.place-alert[data-key="\${CSS.escape(w.dataset.key)}"] .place-alert-n\`); return { words: w.textContent ?? "", n: n?.textContent ?? "" }; })()`,
  );
  if (told && /^\S+ (\d+) /.test(told.words) && told.n && told.n !== "99+")
    check(
      told.words.match(/^\S+ (\d+) /)![1] === told.n,
      `the notice's words and its key's count agree: "${told.words.slice(0, 60)}" / ${told.n}`,
    );
  if ((await shown(".place-alert-more")) > 0) {
    await press(".place-alert-more", "the alerts the column has no room for");
    await look("05b-alerts-more", "the rest of the alerts told");
  }
  await k("globalThis.causalis.closePage?.()");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  // The inspector: one of its people tapped (a ring at their feet, their name over them), at each height, each tab.
  type Inspected = {
    ref: string | null;
    height: string;
    name: string;
    chosen: number | null;
    answered: number | null;
  };
  const inspected = async () =>
    (await k<{ inspected: Inspected }>("globalThis.causalis.place.state()")).inspected;
  await press('.place-pace[data-pace="0"]', "the pause");
  // (The gravest alert may be one lying abed indoors, out of sight: the eye taken to the fire's, where its crew stand.)
  const anyone = () =>
    k<boolean>(
      `(() => { const c = globalThis.causalis, n = c.planNow().people.length, W = innerWidth, H = innerHeight; for (let i = 0; i < n; i++) { const p = c.personOnScreen(i); if (p && p.x > 8 && p.x < W - 8 && p.y > H * 0.15 && p.y < H * 0.8 && document.elementFromPoint(p.x, p.y)?.tagName === "CANVAS") return true; } return false; })()`,
    );
  if (!(await anyone()) && (await box('.place-alert[data-key="fire"]'))) {
    await press('.place-alert[data-key="fire"]', "the fire's alert");
    await page.waitForTimeout(1300);
    await k("globalThis.causalis.closePage?.()");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
  }
  // (The eye close on a house can have its crew behind its walls: drawn back a little, as a finger would pinch.)
  for (let tries = 0; tries < 3 && !(await anyone()); tries++) {
    const vp = page.viewportSize()!;
    // (Mobile WebKit has no mouse wheel: on a phone the same wheel is sent to the canvas, as the orbit reads it.)
    if (phone)
      await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.dispatchEvent(
            new WheelEvent("wheel", {
              deltaY: 500,
              clientX: x,
              clientY: y,
              bubbles: true,
              cancelable: true,
            }),
          ),
        { x: vp.width / 2, y: vp.height * 0.45 },
      );
    else {
      await page.mouse.move(vp.width / 2, vp.height * 0.45);
      await page.mouse.wheel(0, 500);
    }
    await page.waitForTimeout(900);
  }
  const seen = await k<{ i: number; x: number; y: number } | null>(
    `(() => { const c = globalThis.causalis, n = c.planNow().people.length, W = innerWidth, H = innerHeight; for (let i = 0; i < n; i++) { const p = c.personOnScreen(i); if (p && p.x > 8 && p.x < W - 8 && p.y > H * 0.15 && p.y < H * 0.8 && document.elementFromPoint(p.x, p.y)?.tagName === "CANVAS") return { i, x: p.x, y: p.y }; } return null; })()`,
  );
  check(!!seen, "one of its people stands on the screen, clear of the chrome");
  if (seen) {
    // (How long the host takes to answer the plainest asking now, to tell its queue from the inspector's own reading.)
    const rt = await k<number>(
      `(async () => { const t0 = performance.now(); await globalThis.causalis.client.query({ type: "place.kept", args: {} }); return Math.round(performance.now() - t0); })()`,
    );
    say(`the host answers a plain asking in ${rt} ms before the tap`);
    await tap(seen.x, seen.y);
    await until("their inspector", async () => /^plc/.test((await inspected()).ref ?? ""));
    const asked = Date.now();
    await until(
      "the inspector names them",
      async () => !/^…?$/.test(await text(".place-insp-name")),
      8000,
    );
    say(
      `the inspector told who they are in ${Date.now() - asked} ms as the tool polls; its first answer came ${(await inspected()).answered} ms after it was asked`,
    );
    await page.waitForTimeout(600);
    const ins = await inspected();
    say(`inspected: ${JSON.stringify(ins)}`);
    check(
      !/^…?$/.test(await text(".place-insp-name")),
      `the inspector names them ("${await text(".place-insp-name")}")`,
    );
    check(ins.chosen !== null, "the one tapped is chosen");
    check(
      (await shown(".place-ring")) === 1 && (await shown(".place-tag")) === 1,
      "a ring at their feet and their name over them",
    );
    check((await shown(".page-window:not([hidden])")) === 0, "no page of the god game's opens");
    await look("12-insp-first", "one of its people inspected");
    const clipped = () =>
      k<string[]>(
        `[...document.querySelectorAll(".place-insp button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && b.scrollWidth > b.clientWidth + 1; }).map((b) => b.className + " " + JSON.stringify(b.textContent))`,
      );
    {
      // (On a phone its tabs are under its peek: at half the screen.)
      if (phone) {
        await k('globalThis.causalis.place.inspectHeight("half")');
        await page.waitForTimeout(400);
        // (All eight in one row in sight at half the screen, each a fingertip wide: U3.)
        const fit = await k<{ n: number; rows: number; inside: boolean; least: number }>(
          `(() => { const b = document.querySelector(".place-insp-body").getBoundingClientRect(), t = [...document.querySelectorAll(".place-insp-tab")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0); return { n: t.length, rows: new Set(t.map((r) => Math.round(r.top))).size, inside: t.every((r) => r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5), least: Math.min(...t.map((r) => Math.min(r.width, r.height))) }; })()`,
        );
        check(
          fit.n === 8 && fit.rows === 1 && fit.inside && fit.least >= 44,
          `a person's eight tabs in one row in sight at half the screen (${JSON.stringify(fit)})`,
        );
      }
      await press('.place-insp-tab[data-tab="mood"]', "the Mood tab, to show the tabs");
      const cut = await clipped();
      check(
        cut.length === 0,
        `no key of the inspector's cut short (${cut.slice(0, 4).join("; ")})`,
      );
      await press('.place-insp-tab[data-tab="now"]', "back to the first tab");
      if (phone) {
        await k('globalThis.causalis.place.inspectHeight("peek")');
        await page.waitForTimeout(400);
      }
    }
    say(`inspector: ${(await text(".place-insp")).slice(0, 400)}`);
    if (phone) {
      // (The handle says what it does, in a word: U3.)
      check(
        /More/.test(await text(".place-insp-handle")),
        `the handle says "More" at a peek ("${await text(".place-insp-handle")}")`,
      );
      await press(".place-insp-handle", "the inspector's handle, to half");
      await look("13-insp-half", "the inspector at half the screen");
      await press(".place-insp-handle", "the inspector's handle, to all of it");
      check(
        /Less/.test(await text(".place-insp-handle")),
        `the handle says "Less" at its full height ("${await text(".place-insp-handle")}")`,
      );
      // (A quarter of the town and more in sight above it, between the paces and the tabs: U3.)
      const room = await k<{ top: number; pill: number; foot: number }>(
        `(() => { const i = document.querySelector(".place-insp").getBoundingClientRect(), p = document.querySelector(".place-pill").getBoundingClientRect(), f = document.querySelector(".place-foot").getBoundingClientRect(); return { top: i.top, pill: p.bottom, foot: f.top }; })()`,
      );
      check(
        room.top - room.pill >= 0.25 * (room.foot - room.pill) - 0.5,
        `a full inspector leaves a quarter of the town in sight (${JSON.stringify(room)})`,
      );
      await look("14-insp-full", "the inspector at its full height");
    }
    for (const tab of ["mood", "health", "skills", "social", "gear", "life", "work"]) {
      await press(`.place-insp-tab[data-tab="${tab}"]`, `the inspector's ${tab} tab`);
      await page.waitForTimeout(700);
      say(`${tab}: ${(await text(".place-insp-body")).slice(0, 400)}`);
      // (Their need bars, their table and how closely they are followed on their first tab alone; their mood's bar there
      // and on Mood: above every tab they took 430 px of a phone. U4.)
      {
        const head = await shown(
          ".place-insp-need, .place-insp-needs-key, .place-insp-table, .place-insp-tier",
        );
        check(head === 0, `the ${tab} tab shows no need bars, table or tier line (${head})`);
        if (tab !== "mood")
          check((await shown(".place-insp-mood")) === 0, `the ${tab} tab shows no mood bar`);
      }
      // (Q2: whom they know as a web of portraits, and why they think as they do of each.)
      if (
        tab === "social" &&
        (await shown(
          ".place-insp-person.tie-friend, .place-insp-person.tie-known, .place-insp-person.tie-rival",
        )) > 0
      ) {
        check(
          (await shown(".place-insp-web")) === 1,
          "the Social tab draws the web of whom they know",
        );
        check(
          /Known well to/.test(await text(".place-insp-body")),
          "the Social tab says how the town thinks of them",
        );
      }
      // (What they hold slot by slot and by its stuff, R3.)
      if (tab === "gear") {
        check(
          (await shown(".place-insp-slot")) >= 1,
          "the Gear tab has their things in their slots",
        );
        check((await shown(".place-insp-stuff-swatch")) >= 1, "and all of it by its stuff");
      }
      await look(`15-insp-${tab}`, `the inspector's ${tab} tab`);
    }
    // (One hurt in the fire: their Health tab, the wounded member on their figure.)
    const hurt = await k<number | null>(
      `globalThis.causalis.client.query({ type: "place.people", args: { ref: ${JSON.stringify(town.ref)}, occ: null } }).then((s) => s?.rows.find((r) => r.health === 1 && r.occ !== 0)?.id ?? null)`,
    );
    if (hurt !== null) {
      await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plc:${town.ref}:${hurt}`)})`);
      await until(
        "the one hurt inspected",
        async () => !/^…?$/.test(await text(".place-insp-name")),
        8000,
      );
      if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
      await press('.place-insp-tab[data-tab="health"]', "the hurt one's health tab");
      await page.waitForTimeout(800);
      say(`hurt: ${(await text(".place-insp-body")).slice(0, 500)}`);
      check((await shown(".place-insp-figure")) === 1, "their body is drawn");
      await look("15h-insp-health-hurt", "one hurt in the fire, their health");
      if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
      if (ins.ref) await k(`globalThis.causalis.place.inspect(${JSON.stringify(ins.ref)})`);
      await page.waitForTimeout(800);
    } else say("no one of its grown lies hurt to look at");
    await press(".place-insp-info", "ⓘ");
    await look("16-insp-prose", "the inspector's words behind ⓘ");
    await press(".place-insp-info", "ⓘ again");
    await press('.place-insp-tab[data-tab="now"]', "the inspector's first tab");
    // (At half the screen, where its orders show.)
    if (phone) {
      await k('globalThis.causalis.place.inspectHeight("half")');
      await page.waitForTimeout(400);
    }
    // The lessons (G1): opening a person ticked off, its Show me lighting the real key where it is out.
    {
      const done = () =>
        k<string[]>(
          '[...document.querySelectorAll(".place-guide-lesson.done")].map((e) => e.dataset.lesson)',
        );
      if (!phone) {
        check((await shown(".place-guide")) > 0, "the lessons' card out on a desk");
        check(
          (await done()).includes("enter") && (await done()).includes("person"),
          "entering and opening a person ticked off",
        );
        // (A lesson done has no Show me: the first of those whose key is out on a person's page not yet done.)
        const todo = await k<string>(
          '["mood", "back", "follow"].find((l) => document.querySelector(`.place-guide-lesson[data-lesson="${l}"] .place-guide-show`)) ?? ""',
        );
        check(todo !== "", "a lesson not yet done whose key is out on a person's page");
        if (todo) {
          await press(
            `.place-guide-lesson[data-lesson="${todo}"] .place-guide-show`,
            `Show me, for the lesson "${todo}"`,
          );
          await page.waitForTimeout(300);
          check(
            (await shown(".place-glow")) > 0,
            `Show me lights the real key for the lesson "${todo}"`,
          );
        }
        await look("16g-lessons", "the lessons beside a person's page");
        await guideFooter("on a desk");
      } else
        check((await shown(".place-guide")) === 0, "the lessons hidden on a phone till asked for");
    }
    // What this tab is, in plain words (G2): from the inspector's ?, and Back to them.
    const inspKind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""');
    await press(".place-insp-helpkey", "? on a person's page");
    await until("what this is", async () => (await inspKind()) === "help", 8000);
    say(`help: ${(await text(".place-insp")).slice(0, 200)}`);
    check(
      /What is this\?/.test(await text(".place-insp-names")),
      "what the tab is, in plain words",
    );
    await look("16h-help", "what a tab is, in plain words");
    await press(".place-insp-back", "‹ Back from what this is");
    await until(
      "them again, after what this is",
      async () => (await inspKind()) === "person",
      8000,
    );
    check((await inspKind()) === "person", "Back from what this is comes to them");
    // (A child has no orders to give.)
    if ((await shown(".place-insp-order")) > 0) {
      await press(".place-insp-order", "the inspector's Orders");
      await look("17-insp-orders", "a person's orders in the inspector");
      // (Drafting by name among them, R9.)
      check((await shown(".place-insp-draft .place-chip")) >= 2, "a draft among their orders");
      await press(".place-insp-order", "Orders, closed");
    } else say("the one inspected keeps no work: no orders to look at");
    // Their table, and what they take where they need it (P4): on their first screen.
    check((await shown(".place-insp-table")) > 0, "their household's table told on their page");
    // (Their bars on their first tab, each saying which way is worse; the mood's red tick said: U4.)
    check(
      (await shown(".place-insp-need")) >= 4 &&
        /100% can bear no more/.test(await text(".place-insp-needs-key")) &&
        /red tick/.test(await text(".place-insp-mood-key")),
      "the need bars on their first tab, with which way is worse and what the red tick is",
    );
    // (No row of drill keys, U4: their family on Social, their character on Skills, their body on Health, Why? on Now.)
    check(
      (await shown(
        ".place-insp-links, .place-insp-family, .place-insp-character, .place-insp-bodykey, .place-insp-gearkey, .place-insp-pin",
      )) === 0,
      "no row of drill keys on a person's page, and no Follow closely key beside 🎯",
    );
    say(
      `table: ${await text(".place-insp-table")}${(await shown(".place-insp-takes")) ? ` · ${await text(".place-insp-takes")}` : ""}`,
    );
    // Their family (P3), on their Social tab (U4): each of their kin a tap away, and Back to them.
    {
      const kind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
        tabOn = () =>
          k<string>(`document.querySelector(".place-insp-tab.on")?.getAttribute("data-tab") ?? ""`);
      await press('.place-insp-tab[data-tab="social"]', "Social, for their family");
      await until(
        "their family on Social",
        async () => (await shown(".place-insp-kinship .place-family-row")) >= 1,
        8000,
      );
      await page.waitForTimeout(300);
      say(`family: ${(await text(".place-insp-body")).slice(0, 300)}`);
      check(
        /Family/.test(await text(".place-insp-section")) &&
          (await shown(".place-insp-kinship .place-family-row")) >= 2,
        "their Social tab tells their family: their parents among them",
      );
      await k('document.querySelector(".place-insp-kinship")?.scrollIntoView({ block: "center" })');
      await look("16b-family", "one's family, on their Social tab");
      if ((await shown(".place-insp-kinship button.place-family-row")) > 0) {
        await press(".place-insp-kinship button.place-family-row", "one of their kin, on Social");
        await until("their kin", async () => (await inspected()).ref !== ins.ref, 8000);
        await press(".place-insp-back", "‹ Back to them from their kin");
        await until("them again", async () => (await inspected()).ref === ins.ref, 8000);
        check(
          (await inspected()).ref === ins.ref && (await kind()) === "person",
          "Back from one of their kin comes to them",
        );
      } else say("none of their kin has a page to open");
      // (Their family's, character's and body's own pages are kept for what links to them: each opened, and Back.)
      const refs = await k<{ family: string; character: string; body: string } | null>(
        `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${JSON.stringify(town.ref)}, of: ${JSON.stringify(ins.ref)} } }).then((x) => x?.familyRef ? { family: x.familyRef, character: x.characterRef, body: x.bodyRef } : null)`,
      );
      if (refs)
        for (const [want, ref] of [
          ["family", refs.family],
          ["character", refs.character],
          ["body", refs.body],
        ] as const) {
          await k(`globalThis.causalis.place.inspect(${JSON.stringify(ref)})`);
          await until(`their ${want} page`, async () => (await kind()) === want, 8000);
          check((await kind()) === want, `their ${want} page still opens by its ref`);
          await press(".place-insp-back", `‹ Back to them from their ${want} page`);
          await until("them again", async () => (await kind()) === "person", 8000);
          check((await kind()) === "person", `Back from their ${want} page comes to them`);
        }
      // Their character and mind (R2), on their Skills tab (U4).
      await press('.place-insp-tab[data-tab="skills"]', "Skills, for their character");
      await until(
        "their character on Skills",
        async () => (await shown(".place-insp-leaning")) > 0,
        8000,
      );
      say(`character: ${(await text(".place-insp-body")).slice(0, 300)}`);
      check(
        (await tabOn()) === "skills" && (await shown(".place-insp-leaning")) === 5,
        "their five leanings drawn, on their Skills tab",
      );
      if ((await shown(".place-insp-skill")) > 0)
        check(
          /8,000/.test(await text(".place-insp-skills-key")),
          "their skills' scale said over them",
        );
      await k(
        'document.querySelector(".place-insp-leanings")?.scrollIntoView({ block: "center" })',
      );
      await look("16c-character", "one's character and mind, on their Skills tab");
      // Their body and what it is written in (R4), on their Health tab (U4).
      await press('.place-insp-tab[data-tab="health"]', "Health, for their body");
      await until(
        "their body on Health",
        async () => (await shown(".place-insp-madeof")) > 0,
        8000,
      );
      say(`body: ${(await text(".place-insp-body")).slice(0, 300)}`);
      check(
        (await tabOn()) === "health" && (await shown(".place-insp-madeof")) === 1,
        "what their body is made of, on their Health tab",
      );
      await k('document.querySelector(".place-insp-madeof")?.scrollIntoView({ block: "center" })');
      await look("16d-body", "one's body and what it is written in, on their Health tab");
      // Why they do what they do (R7): the first thing on their first tab, its Why? ▸ the whole chain, and Back.
      await press('.place-insp-tab[data-tab="now"]', "their first tab, for why");
      check(
        (await shown(".place-insp-whyline .place-insp-reason")) === 1,
        "their reason, the first thing on their first tab",
      );
      await press(".place-insp-whykey", "Why? ▸, beside their reason on their first tab");
      await until("why they do it", async () => (await kind()) === "why", 8000);
      await page.waitForTimeout(400);
      say(`why: ${(await text(".place-insp")).slice(0, 300)}`);
      check(
        (await shown(".place-insp-whystep")) >= 3,
        "what they do, why, and what lies behind it",
      );
      await look("16e-why", "why one does what they do");
      if ((await shown(".place-insp-go")) > 0) {
        const was = await eye();
        await press(".place-insp-go", "🎯 Go to, on a step of why");
        await page.waitForTimeout(1400);
        const now = await eye();
        if (was && now)
          check(
            Math.hypot(now[0] - was[0], now[1] - was[1]) > 0.01 || (await kind()) === "why",
            "Go to sends the eye, the page staying",
          );
      }
      await press(".place-insp-back", "‹ Back to them from why");
      await until("them again", async () => (await kind()) === "person", 8000);
      check((await kind()) === "person", "Back from why comes to them");
    }
    // A sheet opened under it: the inspector above it, peeked.
    await press('.place-tab[data-tab="people"]', "the People tab, the inspector open");
    await page.waitForTimeout(1200);
    await look("18-insp-and-sheet", "the inspector over a sheet");
    {
      const was = (await inspected()).ref,
        rows = await k<number>(`document.querySelectorAll(".place-person-row").length`);
      if (rows > 1) {
        await k(
          `(() => { const want = ${JSON.stringify(was)}; for (const b of document.querySelectorAll(".place-person-row")) { b.scrollIntoView({ block: "center" }); return true; } })()`,
        );
        await page.waitForTimeout(300);
        await press(".place-person:nth-child(2) .place-person-row", "a row of the People sheet");
        await until(
          "one opened from the People sheet",
          async () => (await inspected()).ref !== was,
          8000,
        );
        await press(".place-insp-back", "‹ Back from one opened from the People sheet");
        await until(
          "Back to the one before the sheet's",
          async () => (await inspected()).ref === was,
          8000,
        );
      } else say("the People sheet has no rows to open");
    }
    await press(".place-sheet-shut", "the sheet's close");
    // Every way back (asked 2026-11-26: "it doesnt let me click back when i click on person/like follow closesly"):
    // each lets the eye go of whom it was kept with and leads back, from Follow closely and 🎯 alike.
    const now = () =>
        k<{ following: boolean; inspected: Inspected }>("globalThis.causalis.place.state()"),
      reopen = async (what: string) => {
        await k(`globalThis.causalis.place.inspect(null)`);
        await k(`globalThis.causalis.place.inspect(${JSON.stringify(ins.ref)})`);
        await until(what, async () => !/^…?$/.test(await text(".place-insp-name")), 8000);
        if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
        await page.waitForTimeout(300);
      },
      kept = async (what: string) => {
        await press(".place-insp-follow", `🎯 ${what}`);
        await page.waitForTimeout(600);
        check((await now()).following, `${what}: the eye is kept with them`);
      };
    // (From the first opened: what was looked at before closed, then it opened anew.)
    await reopen("opened first");
    if (phone) await k('globalThis.causalis.place.inspectHeight("half")');
    await page.waitForTimeout(300);
    if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
    await page.waitForTimeout(300);
    // (One key that follows, U4: 🎯 keeps the eye with them and has their day worked out in full by your word, "Follow
    // closely" as it was; its state on it. Again: both let go.)
    const pinned = () =>
      k<string>(
        `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${JSON.stringify(town.ref)}, of: ${JSON.stringify(ins.ref)} } }).then((x) => (x?.tier ? (x.tier.pinned ? (x.tier.soft ? "looked at" : "by word") : "no") : ""))`,
      );
    await kept("followed closely");
    await page.waitForTimeout(600);
    check(
      (await pinned()) === "by word" &&
        /Following/.test(await text(".place-insp-follow")) &&
        (await k<string>(
          'document.querySelector(".place-insp-follow")?.getAttribute("aria-pressed") ?? ""',
        )) === "true",
      "🎯 follows them: the eye kept, their day worked out in full by your word, the key lit and saying so",
    );
    await press(".place-insp-follow", "🎯 again, to let them go");
    await page.waitForTimeout(900);
    check(
      !(await now()).following &&
        (await pinned()) !== "by word" &&
        !/Following/.test(await text(".place-insp-follow")),
      "🎯 again lets them go: the eye and your word both",
    );
    await kept("followed again");

    await look("19-insp-follow", "the eye kept with them");
    await press(".place-insp-back", "‹ Back, from the first");
    await page.waitForTimeout(900);
    {
      const s = await now();
      check(
        !s.following && s.inspected.ref === null,
        `Back from the first lets the eye go and closes (${JSON.stringify(s.inspected.ref)}, ${s.following})`,
      );
    }
    await look("19b-back-closed", "Back from the first: closed, the eye where it was");
    // ×.
    await reopen("reopened for ×");
    await kept("for ×");
    await press(".place-insp-shut", "× with the eye kept");
    {
      const s = await now();
      check(!s.following && s.inspected.ref === null, "× closes and lets the eye go");
    }
    // A drag over the land: the eye let go, the inspector left open.
    await reopen("reopened for a drag");
    await kept("for a drag");
    {
      const vp = page.viewportSize()!,
        y = vp.height * 0.3;
      await page.mouse.move(vp.width * 0.3, y);
      await page.mouse.down();
      for (let s = 1; s <= 6; s++) await page.mouse.move(vp.width * (0.3 + s * 0.05), y + s * 4);
      await page.mouse.up();
      await page.waitForTimeout(500);
      const s = await now();
      check(!s.following && s.inspected.ref === ins.ref, "a drag over the land lets the eye go");
    }
    // To another (as a thought's source or a friend's name leads), then Back to the first.
    const other = await k<string | null>(
      `globalThis.causalis.client.query({ type: "place.people", args: { ref: ${JSON.stringify(town.ref)}, occ: null } }).then((s) => { const r = s?.rows.find((r) => \`plc:${town.ref}:\${r.id}\` !== ${JSON.stringify(ins.ref)}); return r ? \`plc:${town.ref}:\${r.id}\` : null; })`,
    );
    if (other) {
      await kept("before going to another");
      await k(`globalThis.causalis.place.inspect(${JSON.stringify(other)})`);
      await until("the other inspected", async () => (await now()).inspected.ref === other, 8000);
      await page.waitForTimeout(600);
      await look("19c-to-another", "another inspected, Back to the first");
      say(`back key: ${await text(".place-insp-back")}`);
      await press(".place-insp-back", "‹ Back to the first");
      await until("Back to the first", async () => (await now()).inspected.ref === ins.ref, 8000);
      check(!(await now()).following, "Back from another: the eye let go");
      check(
        !(await k<boolean>(`document.querySelector(".place-insp-ahead")?.disabled ?? true`)),
        "Forward is lit, the one gone back from ahead",
      );
      await press(".place-insp-ahead", "› Forward to the other again");
      await until("Forward to the other", async () => (await now()).inspected.ref === other, 8000);
      await look("19d-forward", "Forward: the other again");
      check(
        await k<boolean>(`document.querySelector(".place-insp-ahead")?.disabled ?? false`),
        "Forward greyed, nothing ahead",
      );
      await press(".place-insp-back", "‹ Back to the first again");
      await until(
        "Back to the first again",
        async () => (await now()).inspected.ref === ins.ref,
        8000,
      );
      // Escape: closed, the eye let go.
      await kept("for Escape");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(500);
      {
        const s = await now();
        check(!s.following && s.inspected.ref === null, "Escape lets the eye go and closes");
      }
      // A tap on the bare ground: closed, the eye let go. (Well clear of anyone: a tap within TAP_REACH, 44 px, of one
      // chooses them, and they walk while it is found. On the scene's canvas, not a portrait's: at desk the first spot
      // found was the inspector's portrait, docked at the left, and the click met it, not the town.)
      await reopen("reopened for a tap on the ground");
      await kept("for a tap on the ground");
      const bare = await k<{ x: number; y: number } | null>(
        `(() => { const c = globalThis.causalis, W = innerWidth, H = innerHeight; for (let y = H * 0.2; y < H * 0.6; y += 23) for (let x = 20; x < W - 20; x += 29) { { const e = document.elementFromPoint(x, y); if (e?.tagName !== "CANVAS" || e.closest(".place-insp, .place-sheet, .place-hud")) continue; } let near = false; const n = c.planNow().people.length; for (let i = 0; i < n && !near; i++) { const p = c.personOnScreen(i); if (p && Math.hypot(p.x - x, p.y - y) < 70) near = true; } if (!near) return { x, y }; } return null; })()`,
      );
      if (bare) {
        await tap(bare.x, bare.y);
        await page.waitForTimeout(600);
        const s = await now();
        check(!s.following, "a tap beside them on the town lets the eye go");
        // (Where a lot lay under it, that lot is opened instead.)
        if (/^plcl:/.test(s.inspected.ref ?? "")) say("the tap met a lot: it opened");
        else check(s.inspected.ref === null, "a tap on the bare ground closes");
      } else say("no bare ground on the screen to tap");
    } else say("no other of its people to go to");
  }
  // A building's inspector.
  const lot = await k<number | null>(
    `globalThis.causalis.client.query({ type: "place.work", args: { ref: ${JSON.stringify(town.ref)} } }).then((s) => s?.buildings[0]?.lot ?? null)`,
  );
  if (lot !== null) {
    // (From a peek: any page but one of its people opens at half the screen on a phone, U3.)
    if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
    await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plcl:${town.ref}:${lot + 3}`)})`);
    await until("a building's inspector", async () => (await text(".place-insp-body")).length > 0);
    await page.waitForTimeout(900);
    if (phone)
      check(
        (await inspected()).height === "half",
        `a building's page opens at half the screen on a phone (${(await inspected()).height})`,
      );
    say(`building: ${(await text(".place-insp")).slice(0, 400)}`);
    say(`the building's first answer came ${(await inspected()).answered} ms after it was asked`);
    await look("20-insp-lot", "a building inspected");
    // (How warm it keeps those in it: P5.)
    check((await shown(".place-insp-warmth")) > 0, "a building's warmth told on its page");
    // Its zone (O2): made a meeting place by its key, the page saying so; the Zones overlay below shows it.
    check((await shown(".place-insp-zones .place-chip")) >= 2, "a lot's page has its zone keys");
    // (Its zone keys below the fold: at half the screen and scrolled to, as a finger would.)
    await k('globalThis.causalis.place.inspectHeight("half")');
    await page.waitForTimeout(400);
    await k(
      'document.querySelector(".place-insp-zones .place-chip:nth-child(2)")?.scrollIntoView({ block: "center" })',
    );
    await page.waitForTimeout(300);
    await press(".place-insp-zones .place-chip:nth-child(2)", "Meeting place, on the lot's page");
    await until(
      "the lot zoned a meeting place",
      async () => /A meeting place/.test(await text(".place-insp-body")),
      8000,
    );
    say(`zoned: ${(await text(".place-insp-body")).match(/A meeting place[^.]*\./)?.[0] ?? ""}`);
    check(/Ground: /.test(await text(".place-insp-body")), "a lot's page says what its ground is");
    await look("20b-insp-zone", "a lot zoned a meeting place");
    // The guard's post (O7): posted here by its key, the page saying what it watches; and back to the square.
    await k('document.querySelector(".place-insp-post")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-post", "Post the guard here, on the lot's page");
    await until(
      "the lot made the guard's post",
      async () => /The guard's post by your order/.test(await text(".place-insp-body")),
      8000,
    );
    check(
      /The guard's post by your order/.test(await text(".place-insp-body")),
      "a lot posted says it is the guard's post",
    );
    say(
      `posted: ${(await text(".place-insp-body")).match(/The guard's post by your order[^.]*\.[^.]*\./)?.[0] ?? ""}`,
    );
    await look("20b2-insp-post", "a lot made the guard's post");
    await k('document.querySelector(".place-insp-post")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-post", "the guard's post, back to the square");
    await until(
      "the post let go",
      async () => !/The guard's post by your order/.test(await text(".place-insp-body")),
      8000,
    );
    // Inside it (O3): its plan on its tiles; one of those there opened from it, and Back to the plan, and to the lot.
    await k('document.querySelector(".place-insp-inside")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-inside", "Inside ▸, on the lot's page");
    await until("the plan inside", async () => (await shown(".place-inside-plan")) > 0, 8000);
    await page.waitForTimeout(600);
    say(`inside: ${(await text(".place-insp-body")).slice(0, 300)}`);
    check((await shown(".place-inside-plan")) > 0, "the plan inside is drawn");
    await look("20c-inside", "inside a building, on its tiles");
    // (No one there now, as at night: a home's inside, where its household is, its people opened from it.)
    let homeToo = false;
    if ((await shown(".place-insp-people .place-insp-person")) === 0) {
      const home = await k<number | null>(
        `globalThis.causalis.client.query({ type: "place.overlay", args: { ref: ${JSON.stringify(town.ref)}, of: "room" } }).then((o) => o?.lots?.find((l) => /^[1-9]/.test(l.words))?.lot ?? null)`,
      );
      if (home !== null) {
        await k(
          `globalThis.causalis.place.inspect(${JSON.stringify(`plci:${town.ref}:${home + 3}`)})`,
        );
        homeToo = true;
        await until(
          "a home's plan",
          async () => (await shown(".place-insp-people .place-insp-person")) > 0,
          8000,
        );
        await page.waitForTimeout(600);
        await look("20d-inside-home", "inside a home, its household there");
      }
    }
    if ((await shown(".place-insp-people .place-insp-person")) > 0) {
      await k(
        'document.querySelector(".place-insp-people .place-insp-person")?.scrollIntoView({ block: "center" })',
      );
      await page.waitForTimeout(300);
      await press(".place-insp-people .place-insp-person", "one of those inside");
      await until("their page", async () => (await shown(".place-inside-plan")) === 0, 8000);
      await press(".place-insp-back", "‹ Back to the plan inside");
      await until("the plan again", async () => (await shown(".place-inside-plan")) > 0, 8000);
      check((await shown(".place-inside-plan")) > 0, "Back from one inside comes to the plan");
      await press(".place-insp-ahead", "› Forward to them again");
      await until("their page again", async () => (await shown(".place-inside-plan")) === 0, 8000);
      check((await shown(".place-inside-plan")) === 0, "Forward goes to them again");
      await press(".place-insp-back", "‹ Back to the plan");
      await until("the plan once more", async () => (await shown(".place-inside-plan")) > 0, 8000);
    } else say("no one inside now: none to open from the plan");
    if (homeToo) await press(".place-insp-back", "‹ Back from the home to the building's plan");
    await press(".place-insp-back", "‹ Back to the lot's page");
    await until(
      "the lot's page",
      async () => /Ground: /.test(await text(".place-insp-body")),
      8000,
    );
    check(
      /Ground: /.test(await text(".place-insp-body")),
      "Back from inside comes to the lot's page",
    );
    // Its things (O5): one kept in a home opened from its plan, on its own page; its holder a tap away; Back and Forward.
    const kept = await k<number | null>(
      `globalThis.causalis.client.query({ type: "place.overlay", args: { ref: ${JSON.stringify(town.ref)}, of: "room" } }).then((o) => o?.lots?.find((l) => /^[1-9]/.test(l.words))?.lot ?? null)`,
    );
    const kind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""');
    if (kept !== null) {
      await k(
        `globalThis.causalis.place.inspect(${JSON.stringify(`plci:${town.ref}:${kept + 3}`)})`,
      );
      await until("a home's things", async () => (await shown(".place-inside-item")) > 0, 8000);
    }
    if (kept !== null && (await shown(".place-inside-item")) > 0) {
      await k('document.querySelector(".place-inside-item")?.scrollIntoView({ block: "center" })');
      await page.waitForTimeout(300);
      await press(".place-inside-item", "a thing kept in the home");
      await until("the thing's page", async () => (await kind()) === "item", 8000);
      await page.waitForTimeout(600);
      say(`thing: ${(await text(".place-insp")).slice(0, 400)}`);
      check(
        /Held by/.test(await text(".place-insp-body")) &&
          (await shown(".place-insp-body .place-meter")) > 0,
        "a thing's page says who holds it and how worn it is",
      );
      await look("20e-item", "a thing on its own page");
      // (Its wear's words whole within the page, wrapped where they must be, not cut at its edge: U2.)
      const worn = await k<{ right: number; edge: number; cut: boolean } | null>(
        `(() => { const v = document.querySelector(".place-insp-wear .place-insp-value"), b = document.querySelector(".place-insp-body"); if (!v || !b) return null; const r = v.getBoundingClientRect(); return { right: r.right, edge: b.getBoundingClientRect().right, cut: v.scrollWidth > v.clientWidth + 1 }; })()`,
      );
      check(
        !!worn && !worn.cut && worn.right <= worn.edge + 0.5,
        `a thing's wear said whole on its page (${JSON.stringify(worn)})`,
      );
      const holder = await k<string | null>(
        `(() => { const l = [...document.querySelectorAll(".place-insp-facts .place-insp-label")].find((e) => e.textContent === "Held by"); return l?.nextElementSibling?.getAttribute("data-ref") ?? null; })()`,
      );
      check(!!holder, "its holder is a key");
      if (holder) {
        const sel = `.place-insp-facts .place-link[data-ref="${holder}"]`;
        await k(
          `document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({ block: "center" })`,
        );
        await page.waitForTimeout(300);
        await press(sel, "its holder, on the thing's page");
        await until("its holder's page", async () => (await kind()) === "person", 8000);
        await press(".place-insp-back", "‹ Back to the thing");
        await until("the thing again", async () => (await kind()) === "item", 8000);
        check((await kind()) === "item", "Back from its holder comes to the thing");
        await press(".place-insp-ahead", "› Forward to its holder again");
        await until("its holder again", async () => (await kind()) === "person", 8000);
        check((await kind()) === "person", "Forward goes to its holder again");
        await press(".place-insp-back", "‹ Back to the thing once more");
        await until("the thing once more", async () => (await kind()) === "item", 8000);
      }
      await press(".place-insp-back", "‹ Back to the home's plan");
      await until("the home's plan", async () => (await kind()) === "inside", 8000);
      check((await kind()) === "inside", "Back from a thing comes to the plan it was kept in");
      await press(".place-insp-back", "‹ Back to the lot's page from the home");
      await until(
        "the lot's page again",
        async () => /Ground: /.test(await text(".place-insp-body")),
        8000,
      );
    } else say("no home with its things to open");
    // Its fields and flock (O6): from the fields' page, out in them; one out there opened, Back and Forward, Back to it.
    await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plcl:${town.ref}:1`)})`);
    await until("the fields' page", async () => (await shown(".place-insp-inside")) > 0, 8000);
    await k('document.querySelector(".place-insp-inside")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-inside", "Out in the fields ▸, on the fields' page");
    await until("the fields laid out", async () => (await kind()) === "fields", 8000);
    await page.waitForTimeout(600);
    say(`fields: ${(await text(".place-insp")).slice(0, 400)}`);
    check(
      (await shown(".place-fields-plan")) > 0 && (await shown(".place-fields-field")) > 0,
      "the fields are drawn off the town's plan",
    );
    await look("20f-fields", "the fields and the flock");
    if ((await shown(".place-insp-people .place-insp-person")) > 0) {
      await k(
        'document.querySelector(".place-insp-people .place-insp-person")?.scrollIntoView({ block: "center" })',
      );
      await page.waitForTimeout(300);
      await press(".place-insp-people .place-insp-person", "one out in the fields");
      await until("their page", async () => (await kind()) === "person", 8000);
      await press(".place-insp-back", "‹ Back to the fields");
      await until("the fields again", async () => (await kind()) === "fields", 8000);
      check((await kind()) === "fields", "Back from one out there comes to the fields");
      await press(".place-insp-ahead", "› Forward to them again");
      await until("them again", async () => (await kind()) === "person", 8000);
      check((await kind()) === "person", "Forward goes to them again");
      await press(".place-insp-back", "‹ Back to the fields once more");
      await until("the fields once more", async () => (await kind()) === "fields", 8000);
    } else say("no one out in the fields now");
    await press(".place-insp-back", "‹ Back to the fields' page");
    await until("the fields' page again", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from the fields comes to their page");
    // The town's own pages (U3): the foot's Town key lists them, at half the screen on a phone; its ground level by level
    // a tap from the list (three from entering); Back to the list. And from the menu, where a town watched has no foot.
    {
      await k("globalThis.causalis.place.inspect(null)");
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      await page.waitForTimeout(300);
      await press('.place-tab[data-tab="town"]', "🏘️ Town, at the foot");
      await until("the town's own pages", async () => (await kind()) === "townpages", 8000);
      await page.waitForTimeout(400);
      say(`the town's pages: ${(await text(".place-insp-body")).slice(0, 300)}`);
      check(
        (await shown(".place-town-row")) === 14,
        `the Town key lists the town's eight pages, its levels, its neighbours, its court, its history, its allowed areas and its squads (${await shown(".place-town-row")})`,
      );
      if (phone)
        check(
          (await inspected()).height === "half",
          "the town's pages open at half the screen on a phone",
        );
      await look("20s-town-pages", "the town's own pages");
      await press(
        '.place-town-row[data-ref^="plcz:"]',
        "Its ground, level by level, from the town's pages",
      );
      await until(
        "its levels, from the town's pages",
        async () => (await kind()) === "levels",
        8000,
      );
      check((await kind()) === "levels", "the town's ground level by level a tap from its pages");
      await press(".place-insp-back", "‹ Back to the town's pages");
      await until("the town's pages again", async () => (await kind()) === "townpages", 8000);
      check((await kind()) === "townpages", "Back from one of them comes to the town's pages");
      await press(".place-insp-shut", "× the town's pages");
      await press(".place-menu-key", "the menu, for the town's pages");
      await press(".place-menu-town", "🏘️ The town's own pages, first in the menu");
      await until(
        "the town's pages, from the menu",
        async () => (await kind()) === "townpages",
        8000,
      );
      check((await kind()) === "townpages", "the menu opens the town's pages too");
      await press(".place-insp-shut", "× the town's pages, opened from the menu");
      await page.waitForTimeout(300);
    }
    // Below the town (O8): from the square's page; its ground cut through, its water and wells, its lodes; Back to it.
    await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plcl:${town.ref}:0`)})`);
    await until("the square's page", async () => (await shown(".place-insp-below")) > 0, 8000);
    await k('document.querySelector(".place-insp-below")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-below", "Below ground ▸, on the square's page");
    await until("below the town", async () => (await kind()) === "below", 8000);
    await page.waitForTimeout(600);
    say(`below: ${(await text(".place-insp")).slice(0, 400)}`);
    check(
      (await shown(".place-below-cut")) > 0 && /mm of rain/.test(await text(".place-insp-body")),
      "below the town: its ground cut through, its water said",
    );
    await look("20g-below", "below the town");
    // The dig (U18), the town's own: a lode its land works taken in hand by its crew, and given up; who decides what.
    {
      check((await shown(".place-insp-decide")) > 0, "below the town: who decides what, said");
      const can = await shown(".place-insp-dig:not(:disabled)");
      say(`dig: ${can} lode(s) the town could dig`);
      if (can > 0) {
        await press(".place-insp-dig:not(:disabled)", "⛏️ Dig, below the town");
        await until(
          "the dig in hand",
          async () => (await shown(".place-insp-dig-words")) > 0,
          8000,
        );
        say(`dig: ${(await text(".place-insp-dig-words")).slice(0, 300)}`);
        check(
          (await shown(".place-insp-dig-stop")) > 0 && (await shown(".place-insp-dig-drop")) > 0,
          "the dig in hand, with Stop and Give it up",
        );
        await k(
          'document.querySelector(".place-insp-dig-words")?.scrollIntoView({ block: "center" })',
        );
        await look("20g2-dig", "the dig taken in hand");
        await press(".place-insp-dig-drop", "Give it up, below the town");
        await until(
          "the dig given up",
          async () => (await shown(".place-insp-dig-words")) === 0,
          8000,
        );
        check((await shown(".place-insp-dig-words")) === 0, "the dig given up");
      } else {
        await k(
          'document.querySelector(".place-insp-decide")?.scrollIntoView({ block: "center" })',
        );
        await look("20g2-dig", "below the town: no lode to dig, and who decides what");
      }
    }
    // Its ground level by level (R8): a level down, and Back to below the town.
    await k('document.querySelector(".place-insp-levels")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-levels", "Its ground, level by level ▸, below the town");
    await until("its levels", async () => (await kind()) === "levels", 8000);
    await page.waitForTimeout(400);
    const first = await text(".place-levels-label");
    await press(".place-levels-down", "▼ the level below");
    await page.waitForTimeout(300);
    const second = await text(".place-levels-label");
    say(`levels: ${first} → ${second}; ${(await text(".place-insp-body")).slice(0, 240)}`);
    check(first !== second && /^2 of /.test(second), "a level down, its own");
    await look("20q-levels", "the town's ground, a level down");
    await press(".place-insp-back", "‹ Back to below the town from its levels");
    await until("below the town again", async () => (await kind()) === "below", 8000);
    check((await kind()) === "below", "Back from its levels comes to below the town");
    // What now? (G3): from the menu, a page of the inspector's with one to three things, each with somewhere to go.
    {
      await press(".place-menu-key", "the menu, for What now?");
      await page.waitForTimeout(300);
      await press(".place-menu-now", "💡 What now?, from the menu");
      await until("what now", async () => (await kind()) === "whatnow", 8000);
      const tips = await shown(".place-tip");
      say(`what now: ${(await text(".place-insp-body")).slice(0, 300)}`);
      check(tips >= 1 && tips <= 3, "one to three things worth doing next");
      check(
        (await shown(".place-tip-go")) +
          (await shown(".place-tip-open")) +
          (await shown(".place-tip-sheet")) >=
          tips,
        "each with somewhere to go",
      );
      await look("20j-whatnow", "what now");
      await press(".place-insp-back", "‹ Back from what now");
      await page.waitForTimeout(400);
    }
    // The game's words (U6): from ≡, a page of the inspector's, Back to where it was opened; and from a help page's foot,
    // Back to the help.
    {
      const words = () =>
        k<number>(
          '[...document.querySelectorAll(".place-insp .place-glossary-word")].filter((e) => e.getBoundingClientRect().height > 0).length',
        );
      const was = await kind();
      await press(".place-menu-key", "the menu, for the game's words");
      await page.waitForTimeout(300);
      await press(".place-menu-words", "📖 The game's words, from the menu");
      await until("the game's words", async () => (await words()) > 0, 8000);
      say(`the game's words: ${(await text(".place-insp-body")).slice(0, 200)}`);
      check(
        (await kind()) === "help" && (await words()) > 0,
        "the game's words from ≡, each in a line",
      );
      await look("20w-words", "the game's words");
      await press(".place-insp-back", "‹ Back from the game's words");
      await until("back from the game's words", async () => (await kind()) === was, 8000);
      check(
        (await kind()) === was,
        `Back from the game's words comes to where they were opened (${was})`,
      );
      await press(".place-insp-helpkey", "? on that page");
      await until("its help", async () => (await kind()) === "help", 8000);
      check(
        (await shown(".place-help-glossary")) === 1,
        "the game's words at the help page's foot",
      );
      await press(".place-help-glossary", "📖 The game's words, from the help page's foot");
      await until("the game's words from a help page", async () => (await words()) > 0, 8000);
      check((await words()) > 0, "the game's words from a help page's foot");
      await look("20x-words-from-help", "the game's words, from a help page");
      await press(".place-insp-back", "‹ Back from the game's words to the help");
      await until(
        "the help again",
        async () => (await kind()) === "help" && (await words()) === 0,
        8000,
      );
      check(
        (await kind()) === "help" && (await words()) === 0,
        "Back from the game's words comes to the help",
      );
      await press(".place-insp-back", "‹ Back from the help");
      await until("back from the help", async () => (await kind()) === was, 8000);
    }
    // (Its lessons asked for from the menu, on a phone in the sheet's place, and put back by a sheet; ticks kept.)
    if (phone) {
      await press(".place-menu-key", "the menu, for the lessons");
      await page.waitForTimeout(300);
      await press(".place-menu-lessons", "🎓 Lessons, from the menu");
      await page.waitForTimeout(400);
      check((await shown(".place-guide")) > 0, "the lessons out on a phone when asked for");
      const ticked = await k<string[]>(
        '[...document.querySelectorAll(".place-guide-lesson.done")].map((e) => e.dataset.lesson)',
      );
      say(`lessons done: ${ticked.join(", ")}`);
      for (const l of ["enter", "person", "back", "follow", "mood"])
        check(ticked.includes(l), `the lesson "${l}" ticked off by doing it`);
      await look("20h-lessons", "the lessons on a phone, asked for");
      await guideFooter("on a phone");
      await press(".place-guide-shut", "× the lessons put away");
      await page.waitForTimeout(300);
      check((await shown(".place-guide")) === 0, "the lessons put away");
    }
    await press(".place-insp-back", "‹ Back to the square's page");
    await until("the square's page again", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from below comes to the square's page");
    // Its legends (O9): from the square's page; a work on its own page from them, Back and Forward; Back to the square's.
    await k('document.querySelector(".place-insp-legends")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-legends", "Its legends ▸, on the square's page");
    await until("its legends", async () => (await kind()) === "legends", 8000);
    await page.waitForTimeout(600);
    say(`legends: ${(await text(".place-insp")).slice(0, 400)}`);
    check((await shown(".place-legend-line")) > 0, "its legends tell what befell it");
    await look("20h-legends", "the town's legends");
    if ((await shown("button.place-legend-work")) > 0) {
      await k(
        'document.querySelector("button.place-legend-work")?.scrollIntoView({ block: "center" })',
      );
      await page.waitForTimeout(300);
      await press("button.place-legend-work", "one of its works, in its legends");
      await until("the work's page", async () => (await kind()) === "work", 8000);
      await page.waitForTimeout(400);
      say(`work: ${(await text(".place-insp")).slice(0, 300)}`);
      await look("20i-work", "a work on its own page");
      await press(".place-insp-back", "‹ Back to its legends");
      await until("its legends again", async () => (await kind()) === "legends", 8000);
      check((await kind()) === "legends", "Back from a work comes to the legends");
      await press(".place-insp-ahead", "› Forward to the work again");
      await until("the work again", async () => (await kind()) === "work", 8000);
      check((await kind()) === "work", "Forward goes to the work again");
      await press(".place-insp-back", "‹ Back to its legends once more");
      await until("its legends once more", async () => (await kind()) === "legends", 8000);
    } else say("no work of the town's kept yet");
    await press(".place-insp-back", "‹ Back to the square's page from its legends");
    await until("the square's page once more", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from its legends comes to the square's page");
    // Its gate (P2): from the square's page; shut to newcomers and opened again by its key; Back to the square's.
    await k('document.querySelector(".place-insp-gate")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-gate", "At the gate ▸, on the square's page");
    await until("its gate", async () => (await kind()) === "gate", 8000);
    await page.waitForTimeout(600);
    say(`gate: ${(await text(".place-insp")).slice(0, 400)}`);
    await look("20k-gate", "who comes to the town's gate");
    if ((await shown(".place-insp-gate-key")) > 0) {
      const pressed = async () =>
        await k('document.querySelector(".place-insp-gate-key")?.getAttribute("aria-pressed")');
      await press(".place-insp-gate-key", "Shut the gate to newcomers");
      await until("the gate shut", async () => (await pressed()) === "true", 8000);
      check((await pressed()) === "true", "its gate shut by its key");
      await press(".place-insp-gate-key", "Open the gate to newcomers");
      await until("the gate open", async () => (await pressed()) === "false", 8000);
      check((await pressed()) === "false", "its gate opened again by its key");
    } else say("no order can be given the town watched");
    // The gate answered (U11): today's parties first, each a key to its own page; one opened, turned away by its key and
    // the answer taken back again, its page saying each; Back to the gate's page; every key a fingertip, nothing over
    // anything (look).
    {
      const opened = () => k<string | null>("globalThis.causalis.place.state().inspected.ref"),
        parties = await shown(".place-gate-party");
      check(
        parties > 0 || (await text(".place-insp")).includes("No one comes"),
        `its parties listed, each a key to its own page (${parties})`,
      );
      if (parties > 0) {
        // (One still to come, where any is, so that it can be answered; else the first.)
        await k(
          `(() => { const rows = [...document.querySelectorAll(".place-gate-party")]; const e = rows.find((r) => /Comes |to come/.test(r.textContent ?? "")) ?? rows[0]; e?.classList.add("look-party"); })()`,
        );
        await press(".look-party", "a party at the gate, to its own page");
        await until("the party's page", async () => ((await opened()) ?? "").includes("|"), 8000);
        await page.waitForTimeout(500);
        say(`party: ${(await text(".place-insp-body")).slice(0, 400)}`);
        check((await kind()) === "gate", "a party's page is the gate's, opened on it");
        await look("20k2-party", "a party at the gate on its own page");
        if ((await shown(".place-gate-answer")) === 3) {
          const on = () =>
            k<string | null>(
              `document.querySelector('.place-gate-answer[aria-pressed="true"]')?.dataset.answer ?? null`,
            );
          check((await on()) === "order", "unanswered, it is left to the gate's order");
          await press('.place-gate-answer[data-answer="away"]', "🚫 Turn away, for this party");
          await until("the party turned away", async () => (await on()) === "away", 8000);
          check((await on()) === "away", "the party turned away by its key");
          check(
            /Turn away:/.test(await text(".place-gate-does li.on")),
            "what turning them away does, said under the keys",
          );
          await look("20k3-refused", "a party turned away at the gate");
          await press(
            '.place-gate-answer[data-answer="order"]',
            "🚪 As the gate's order: the answer taken back",
          );
          await until("the answer taken back", async () => (await on()) === "order", 8000);
          check((await on()) === "order", "the answer taken back by its key");
        } else say("this party has come in already, or the town is watched: it is given no answer");
        await press(".place-insp-back", "‹ Back to the gate's page from the party");
        await until(
          "the gate's page from the party",
          async () => (await kind()) === "gate" && !((await opened()) ?? "|").includes("|"),
          8000,
        );
        check(
          (await kind()) === "gate" && !((await opened()) ?? "|").includes("|"),
          "Back from a party comes to the gate's page",
        );
        await press(".place-insp-ahead", "› Forward to the party again");
        await until("the party again", async () => ((await opened()) ?? "").includes("|"), 8000);
        check(((await opened()) ?? "").includes("|"), "Forward goes to the party again");
        await press(".place-insp-back", "‹ Back to the gate's page once more");
        await until("the gate's page once more", async () => (await kind()) === "gate", 8000);
      }
    }
    await press(".place-insp-back", "‹ Back to the square's page from its gate");
    await until("the square's page from its gate", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from its gate comes to the square's page");
    // Those come to its gate seen passing (U11): the next party told drawn as come in a while ago (the view's own: the place
    // untouched), on the town's ground in the town's own figure, a dozen at the most and cheap a frame; a tap on one opens
    // its party's page, and Back closes it.
    {
      type Folk = {
        visits: number;
        drawn: number;
        onScreen: { ref: string; x: number; y: number }[];
        where: { x: number; z: number }[];
        ms: number;
        frames: number;
      };
      const folk = () => k<Folk>("globalThis.causalis.place.gateFolk()");
      await k("globalThis.causalis.place.inspect(null)");
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      const eyeWas = await k<unknown>("globalThis.causalis.rig.view");
      if (await k<boolean>("globalThis.causalis.place.gateFolkTry()")) {
        await until("those come to the gate drawn", async () => (await folk()).drawn > 0, 15000);
        const first = (await folk()).where[0];
        // (The eye over them, near enough to tell them apart.)
        if (first)
          await k(
            `globalThis.causalis.rig.flyTo({ target: { x: ${first.x * 0.1}, y: 0, z: ${first.z * 0.1} }, distance: 9, pitch: -48 }, 0.2)`,
          );
        await page.waitForTimeout(1500);
        await folk();
        await page.waitForTimeout(1000);
        const g = await folk(),
          each = g.ms / Math.max(1, g.frames);
        say(
          `gate folk: ${g.drawn} drawn of ${g.visits} told, ${each.toFixed(3)} ms a frame to pose`,
        );
        check(
          g.drawn > 0 && g.drawn <= 12,
          `those come to the gate drawn, a dozen at most (${g.drawn})`,
        );
        check(each < 0.1, `posing them is cheap (${each.toFixed(3)} ms a frame)`);
        await look("20k4-visitors", "those come to the gate, drawn in the town");
        const W = await k<number>("innerWidth"),
          H = await k<number>("innerHeight"),
          one = g.onScreen.find((s) => s.x > 50 && s.x < W - 50 && s.y > 150 && s.y < H - 200);
        if (one) {
          await tap(one.x, one.y);
          await until(
            "a party's page from a tap on one of them",
            async () =>
              (await k<string | null>("globalThis.causalis.place.state().inspected.ref")) ===
              one.ref,
            8000,
          );
          check(
            (await k<string | null>("globalThis.causalis.place.state().inspected.ref")) === one.ref,
            "a tap on one come to the gate opens their party's page",
          );
          await look("20k5-visitor-page", "a party's page, from a tap on one of them");
          await press(".place-insp-back", "‹ Back from the party's page");
          await page.waitForTimeout(400);
        } else
          problems.push(`${view.name}: none of those come to the gate stood on the screen to tap`);
        // (Its parties as its place tells them again, and the eye where it was: what is looked at next is as it was.)
        await k("globalThis.causalis.place.gateFolkTry(false)");
        await k(`globalThis.causalis.rig.flyTo(${JSON.stringify(eyeWas)}, 0.2)`);
        await page.waitForTimeout(600);
      } else say("no party comes to the gate in these days: none drawn");
    }
    // Fights seen on the street (U13): the town's clock run at a day a second till blows come, then the latest of them
    // begun again now (the view's own: the place untouched) at a minute a second; the two drawn fighting where they are,
    // those who saw it about them, a sign over each head, cheap a frame; a tap on the two opens the fight's page, its
    // rows each a key a fingertip; Back closes it; nothing over anything.
    {
      type Fights = {
        told: number;
        drawn: number;
        figures: number;
        onScreen: { ref: string; x: number; y: number }[];
        signs: { k: number; sign: string }[];
        where: { x: number; z: number }[];
        ms: number;
        frames: number;
      };
      const fights = () => k<Fights>("globalThis.causalis.place.fights()"),
        kindNow = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
        openedNow = () => k<string | null>("globalThis.causalis.place.state().inspected.ref"),
        paceWas = await k<string>('document.querySelector(".place-pace.on")?.dataset.pace ?? "0"');
      await k("globalThis.causalis.place.inspect(null)");
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      const eyeWas = await k<unknown>("globalThis.causalis.rig.view");
      if ((await fights()).told === 0) {
        await press('.place-pace[data-pace="86400"]', "the day-a-second pace, for blows to come");
        // (Not a failing wait: a town may go these days without blows, said below.)
        for (let end = Date.now() + 25000; Date.now() < end && (await fights()).told === 0;)
          await page.waitForTimeout(200);
      }
      await press('.place-pace[data-pace="60"]', "the minute-a-second pace, to watch a fight");
      // (Blows came: one of them must be drawn, its two whoever they are; the town drawn again with them first, where its
      // plan left them out, so the first asking may wait on it.)
      const blows = (await fights()).told > 0;
      if (
        blows &&
        (await until(
          "a fight begun with its own two drawn",
          () => k<boolean>("globalThis.causalis.place.fightTry()"),
          20000,
        ))
      ) {
        await until("a fight drawn", async () => (await fights()).drawn > 0, 8000);
        const spot = (await fights()).where[0];
        if (spot)
          await k(
            `globalThis.causalis.rig.flyTo({ target: { x: ${spot.x * 0.1}, y: 0, z: ${spot.z * 0.1} }, distance: 9, pitch: -48 }, 0.2)`,
          );
        await page.waitForTimeout(1200);
        await fights();
        await page.waitForTimeout(1000);
        const g = await fights(),
          each = g.ms / Math.max(1, g.frames);
        say(
          `fights: ${g.drawn} drawn of ${g.told} told, ${g.figures} figures in it, signs ${g.signs.map((s) => s.sign).join("")}, ${each.toFixed(3)} ms a frame to pose`,
        );
        check(
          g.drawn > 0 && g.figures >= 2,
          `a fight drawn where it happens (${g.figures} figures)`,
        );
        check(
          g.signs.some((s) => s.sign === "💢"),
          "a sign over the two who fight",
        );
        check(each < 0.15, `posing a fight is cheap (${each.toFixed(3)} ms a frame)`);
        await look("20k6-fight", "a fight in the street, those who saw it about it");
        const W = await k<number>("innerWidth"),
          H = await k<number>("innerHeight"),
          one = g.onScreen.find((s) => s.x > 50 && s.x < W - 50 && s.y > 150 && s.y < H - 200);
        if (one) {
          await tap(one.x, one.y);
          await until(
            "a fight's page from a tap on the two",
            async () => ((await openedNow()) ?? "").startsWith("plcbr:"),
            8000,
          );
          // (Its page told as the host answers: the ref is the inspector's at once, its kind once told.)
          for (let end = Date.now() + 8000; Date.now() < end && (await kindNow()) !== "fight";)
            await page.waitForTimeout(100);
          check((await kindNow()) === "fight", "a tap on the two fighting opens the fight's page");
          if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
          await page.waitForTimeout(600);
          check(
            (await text(".place-insp")).includes("Who saw it") &&
              (await text(".place-insp")).includes("What it cost"),
            "its page says who saw it and what it cost",
          );
          await look("20k7-fight-page", "a fight's page, from a tap on the two");
          await press(".place-insp-back", "‹ Back from the fight's page");
          await until(
            "the fight's page closed by Back",
            async () => !((await openedNow()) ?? "").startsWith("plcbr:"),
            8000,
          );
          check(!((await openedNow()) ?? "").startsWith("plcbr:"), "Back from the fight's page");
          if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
        } else
          problems.push(`${view.name}: neither of the two fighting stood on the screen to tap`);
        await k(`globalThis.causalis.rig.flyTo(${JSON.stringify(eyeWas)}, 0.2)`);
        await page.waitForTimeout(600);
      } else if (blows) say("blows came, yet no fight of them could be drawn");
      else say("no blows came in these days: no fight drawn");
      await press(`.place-pace[data-pace="${paceWas}"]`, "the pace as it was");
    }
    // A killing in the town (U14): one brought to now by the look hook (its land kills few a year: the place's own way of
    // one, outside the year's count), watched at a minute a second; drawn where it happens with those who saw it about
    // it, a 🔪 over the one who killed, cheap a frame; a tap on those in it opens its page (why, how it went, who saw it,
    // the case), every key a fingertip; Back closes it; the case on the court's page from the Town key, a tap from it to
    // the killing and Back again; nothing over anything.
    {
      type Fights = {
        told: number;
        drawn: number;
        figures: number;
        onScreen: { ref: string; x: number; y: number }[];
        signs: { k: number; sign: string }[];
        where: { x: number; z: number }[];
        ms: number;
        frames: number;
      };
      const fights = () => k<Fights>("globalThis.causalis.place.fights()"),
        kindNow = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
        openedNow = () => k<string | null>("globalThis.causalis.place.state().inspected.ref"),
        keySizes = () =>
          k<number[]>(
            `[...document.querySelectorAll(".place-insp .place-tip-open, .place-insp .place-tip-go, .place-insp .place-court-open")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))`,
          ),
        paceWas = await k<string>('document.querySelector(".place-pace.on")?.dataset.pace ?? "0"');
      await k("globalThis.causalis.place.inspect(null)");
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      const eyeWas = await k<unknown>("globalThis.causalis.rig.view");
      // (None out of doors to kill or be killed, at night: the town's clock run at an hour a second till some are, a day at
      // the most; then a minute a second to watch it.)
      let killed = await k<boolean>("globalThis.causalis.place.killTry()");
      if (!killed) {
        await press(
          '.place-pace[data-pace="3600"]',
          "an hour a second, till some are out of doors",
        );
        for (let end = Date.now() + 30000; Date.now() < end && !killed;) {
          await page.waitForTimeout(400);
          killed = await k<boolean>("globalThis.causalis.place.killTry()");
        }
      }
      await press('.place-pace[data-pace="60"]', "the minute-a-second pace, to watch a killing");
      if (killed) {
        // (The town drawn again with its people first, where its plan left them out.)
        await until(
          "a killing drawn",
          async () => (await fights()).signs.some((s) => s.sign === "🔪"),
          20000,
        );
        const at = (await fights()).where.at(-1);
        if (at)
          await k(
            `globalThis.causalis.rig.flyTo({ target: { x: ${at.x * 0.1}, y: 0, z: ${at.z * 0.1} }, distance: 9, pitch: -48 }, 0.2)`,
          );
        await page.waitForTimeout(1200);
        await fights();
        await page.waitForTimeout(1000);
        const g = await fights(),
          each = g.ms / Math.max(1, g.frames);
        say(
          `killing: ${g.drawn} drawn, ${g.figures} figures, signs ${g.signs.map((s) => s.sign).join("")}, ${each.toFixed(3)} ms a frame to pose`,
        );
        check(
          g.signs.some((s) => s.sign === "🔪"),
          "a 🔪 over the one who killed",
        );
        check(g.figures >= 2, `a killing drawn where it happens (${g.figures} figures)`);
        check(each < 0.15, `posing a killing is cheap (${each.toFixed(3)} ms a frame)`);
        await look("20k8-killing", "a killing in the town, those who saw it about it");
        const W = await k<number>("innerWidth"),
          H = await k<number>("innerHeight"),
          one = g.onScreen.find(
            (s) =>
              s.ref.startsWith("plckl:") && s.x > 50 && s.x < W - 50 && s.y > 150 && s.y < H - 200,
          );
        if (one) {
          await tap(one.x, one.y);
          await until(
            "a killing's page from a tap on those in it",
            async () => ((await openedNow()) ?? "").startsWith("plckl:"),
            8000,
          );
          for (let end = Date.now() + 8000; Date.now() < end && (await kindNow()) !== "killing";)
            await page.waitForTimeout(100);
          check((await kindNow()) === "killing", "a tap on those in a killing opens its page");
          if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
          await page.waitForTimeout(600);
          const words = await text(".place-insp");
          check(
            words.includes("Why, as the town knows it") &&
              words.includes("Who saw it") &&
              words.includes("What it cost") &&
              words.includes("The case"),
            "its page says why, who saw it, what it cost, and the case",
          );
          const keys = await keySizes();
          check(
            keys.length > 0 && keys.every((x) => x >= 44),
            `its keys a fingertip each (${keys.map((x) => Math.round(x)).join(", ")})`,
          );
          await look("20k9-killing-page", "a killing's page, from a tap on those in it");
          await press(".place-insp-back", "‹ Back from the killing's page");
          await until(
            "the killing's page closed by Back",
            async () => !((await openedNow()) ?? "").startsWith("plckl:"),
            8000,
          );
          check(!((await openedNow()) ?? "").startsWith("plckl:"), "Back from the killing's page");
        } else
          problems.push(`${view.name}: none of those in the killing stood on the screen to tap`);
        // The case on the court's page: from the Town key; a tap to the killing, and Back to the court, Back to the list.
        await k("globalThis.causalis.place.inspect(null)");
        if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
        await page.waitForTimeout(400);
        await press('.place-tab[data-tab="town"]', "🏘️ Town, for its court");
        await until(
          "the town's own pages, for its court",
          async () => (await kindNow()) === "townpages",
          8000,
        );
        await press('.place-town-row[data-ref^="plcju:"]', "⚖️ Its court, from the town's pages");
        await until("its court", async () => (await kindNow()) === "court", 8000);
        if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
        await page.waitForTimeout(600);
        check(
          (await shown(".place-court-killings .place-tip")) >= 1,
          `the killing's case on the court's page (${(await text(".place-court-killings")).slice(0, 160)})`,
        );
        const courtKeys = await keySizes();
        check(
          courtKeys.length > 0 && courtKeys.every((x) => x >= 44),
          `the court's keys a fingertip each (${courtKeys.map((x) => Math.round(x)).join(", ")})`,
        );
        await look("20k10-court", "the town's court, its killing first");
        await press(
          ".place-court-killings .place-court-open",
          "Open ▸ the killing, from the court",
        );
        await until(
          "the killing from the court",
          async () => (await kindNow()) === "killing",
          8000,
        );
        await press(".place-insp-back", "‹ Back from the killing to the court");
        await until("the court again", async () => (await kindNow()) === "court", 8000);
        check((await kindNow()) === "court", "Back from the killing comes to the court");
        await press(".place-insp-back", "‹ Back from the court");
        await until("the town's pages again", async () => (await kindNow()) === "townpages", 8000);
        check((await kindNow()) === "townpages", "Back from the court comes to the town's pages");
        if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
        await k("globalThis.causalis.place.inspect(null)");
        await k(`globalThis.causalis.rig.flyTo(${JSON.stringify(eyeWas)}, 0.2)`);
        await page.waitForTimeout(600);
      } else say("no one of the town could kill or be killed in a day: no killing drawn");
      await press(`.place-pace[data-pace="${paceWas}"]`, "the pace as it was");
    }
    // Town to town (U15): its neighbours from the Town key, a row each, one opened on what stands between them, Back to the
    // list and to the town's pages; raiders brought to its gate by the look hook (its land is seldom risen), seen coming up
    // the road with the town's alarm (its alert chip, those about doing by their nature: signs over their heads), its page
    // from the alert with the answers open to it, each key a fingertip, Back; a brawl at the market brought to now with
    // those come from the town it stands worst with, drawn at the market, its page from a tap on one in it, Back; nothing
    // over anything.
    {
      type Fights = {
        told: number;
        drawn: number;
        figures: number;
        onScreen: { ref: string; x: number; y: number }[];
        signs: { k: number; sign: string }[];
        where: { x: number; z: number }[];
        ms: number;
        frames: number;
      };
      const fights = () => k<Fights>("globalThis.causalis.place.fights()"),
        kindNow = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
        openedNow = () => k<string | null>("globalThis.causalis.place.state().inspected.ref"),
        keySizes = () =>
          k<number[]>(
            `[...document.querySelectorAll(".place-insp .place-tip-open, .place-insp .place-tip-go, .place-insp .place-raid-key, .place-insp .place-nb-town, .place-insp .place-nb-all")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))`,
          ),
        gateFolk = () =>
          k<{ visits: number; drawn: number; onScreen: { ref: string; x: number; y: number }[] }>(
            "globalThis.causalis.place.gateFolk()",
          ),
        paceWas = await k<string>('document.querySelector(".place-pace.on")?.dataset.pace ?? "0"');
      // Its neighbours, from the Town key.
      await k("globalThis.causalis.place.inspect(null)");
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      await page.waitForTimeout(400);
      await press('.place-tab[data-tab="town"]', "🏘️ Town, for its neighbours");
      await until(
        "the town's own pages, for its neighbours",
        async () => (await kindNow()) === "townpages",
        8000,
      );
      await press('.place-town-row[data-ref^="plcnb:"]', "🗺️ Neighbours, from the town's pages");
      await until("its neighbours", async () => (await kindNow()) === "neighbours", 8000);
      if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
      await page.waitForTimeout(600);
      const nbWords = await text(".place-insp");
      say(`neighbours: ${nbWords.slice(0, 400)}`);
      check(
        (await shown(".place-nb-row")) >= 1 && nbWords.includes("What the world does not tell"),
        `its neighbours listed, a row each, and what the world does not tell (${await shown(".place-nb-row")} rows)`,
      );
      const nbKeys = await keySizes();
      check(
        nbKeys.length > 0 && nbKeys.every((x) => x >= 44),
        `the neighbours' keys a fingertip each (${nbKeys.map((x) => Math.round(x)).join(", ")})`,
      );
      await look("20k11-neighbours", "the town's neighbours, each how it stands to it");
      if ((await shown(".place-nb-row .place-tip-open")) > 0) {
        await press(".place-nb-row .place-tip-open", "Open ▸ one of its neighbours");
        await until(
          "one neighbour opened",
          async () => ((await openedNow()) ?? "").includes("|"),
          8000,
        );
        await page.waitForTimeout(500);
        check(
          (await shown(".place-nb-between .place-tip")) >= 1 &&
            (await text(".place-insp")).includes("What stands between them"),
          "one neighbour opened on what stands between them",
        );
        await look("20k12-neighbour", "one neighbour, what stands between them and why");
        await press(".place-insp-back", "‹ Back to the neighbours");
        await until(
          "the neighbours again",
          async () =>
            (await kindNow()) === "neighbours" && !((await openedNow()) ?? "").includes("|"),
          8000,
        );
        check((await kindNow()) === "neighbours", "Back from one neighbour comes to the list");
      }
      await press(".place-insp-back", "‹ Back from the neighbours");
      await until("the town's pages again", async () => (await kindNow()) === "townpages", 8000);
      check(
        (await kindNow()) === "townpages",
        "Back from the neighbours comes to the town's pages",
      );
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      await k("globalThis.causalis.place.inspect(null)");
      // Raiders brought to the gate: seen coming up the road, the alarm, those about doing by their nature.
      const eyeWas = await k<unknown>("globalThis.causalis.rig.view");
      await press('.place-pace[data-pace="60"]', "the minute-a-second pace, to watch raiders come");
      if (await k<boolean>("globalThis.causalis.place.raidTry()")) {
        await until(
          "raiders seen coming",
          async () => (await gateFolk()).visits > 0 && (await fights()).drawn > 0,
          12000,
        );
        const at = (await fights()).where.at(-1);
        if (at)
          await k(
            `globalThis.causalis.rig.flyTo({ target: { x: ${at.x * 0.1}, y: 0, z: ${at.z * 0.1} }, distance: 14, pitch: -42 }, 0.2)`,
          );
        await page.waitForTimeout(1500);
        await fights();
        await page.waitForTimeout(1000);
        const g = await fights(),
          folk = await gateFolk(),
          each = g.ms / Math.max(1, g.frames);
        say(
          `raid: ${folk.drawn} come drawn, ${g.figures} of the town in its alarm, signs ${g.signs.map((s) => s.sign).join("")}, ${each.toFixed(3)} ms a frame`,
        );
        check(folk.drawn > 0, `the raiders drawn coming up the road (${folk.drawn})`);
        check(
          g.signs.some((s) => ["😱", "😨", "👀", "🛡️"].includes(s.sign)),
          "those about do by their nature, a sign over each",
        );
        check(each < 0.15, `posing the alarm is cheap (${each.toFixed(3)} ms a frame)`);
        const chip = await k<boolean>(`!!document.querySelector('.place-alert[data-key^="raid"]')`);
        check(chip, "the town's alert says raiders are at the gate");
        await look("20k13-raid", "raiders at the gate, the town's alarm");
        // Its page, from the alert where it stands, else as the Log opens it.
        const ref = await k<string | null>(
          '(globalThis.causalis.place.state().told?.notices ?? []).find((n) => n.key.startsWith("raid"))?.ref ?? null',
        );
        if (ref) await k(`globalThis.causalis.place.inspect(${JSON.stringify(ref)})`);
        else await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plcnb:${town.ref}`)})`);
        await until(
          "the raid's page",
          async () => (await kindNow()) === "raid" || (await kindNow()) === "neighbours",
          8000,
        );
        if (
          (await kindNow()) === "neighbours" &&
          (await shown(".place-nb-met-row .place-tip-open")) > 0
        )
          await press(".place-nb-met-row .place-tip-open", "Open ▸ the raid, from the neighbours");
        await until("the raid's page", async () => (await kindNow()) === "raid", 8000);
        if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
        await page.waitForTimeout(600);
        const words = await text(".place-insp");
        check(
          words.includes("The alarm") &&
            words.includes("Your answers") &&
            /Shut the gate|The gate is shut/.test(words),
          "its page says the alarm and the answers open to it",
        );
        check(
          (await shown(".place-raid-answer")) === 4,
          `its four answers, each a row (${await shown(".place-raid-answer")})`,
        );
        const keys = await keySizes();
        check(
          keys.length > 0 && keys.every((x) => x >= 44),
          `its keys a fingertip each (${keys.map((x) => Math.round(x)).join(", ")})`,
        );
        await look("20k14-raid-page", "the raid's page: the alarm, the answers");
        await press(".place-insp-back", "‹ Back from the raid's page");
        await until(
          "the raid's page closed by Back",
          async () => !((await openedNow()) ?? "").startsWith("plcrd:"),
          8000,
        );
        check(!((await openedNow()) ?? "").startsWith("plcrd:"), "Back from the raid's page");
        if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
        await k("globalThis.causalis.place.inspect(null)");
      } else say("town to town is not lived here: no raiders brought");
      // A brawl at the market, with those come from the town it stands worst with.
      if (await k<boolean>("globalThis.causalis.place.frayTry()")) {
        await until(
          "a brawl at the market drawn",
          async () =>
            (await fights()).onScreen.some((s) => s.ref.startsWith("plcmb:")) ||
            (await fights()).signs.some((s) => s.sign === "💢"),
          12000,
        );
        const at = (await fights()).where.at(-1);
        if (at)
          await k(
            `globalThis.causalis.rig.flyTo({ target: { x: ${at.x * 0.1}, y: 0, z: ${at.z * 0.1} }, distance: 9, pitch: -48 }, 0.2)`,
          );
        await page.waitForTimeout(1200);
        await fights();
        await page.waitForTimeout(1000);
        const g = await fights(),
          each = g.ms / Math.max(1, g.frames);
        say(
          `brawl at the market: ${g.drawn} drawn, ${g.figures} figures, signs ${g.signs.map((s) => s.sign).join("")}, ${each.toFixed(3)} ms a frame`,
        );
        check(
          g.signs.some((s) => s.sign === "💢"),
          "a sign over the one of the town at blows",
        );
        check((await gateFolk()).drawn > 0, "those come from the other town drawn at the market");
        await look("20k15-fray", "a brawl at the market with those come from another town");
        const W = await k<number>("innerWidth"),
          H = await k<number>("innerHeight"),
          one = g.onScreen.find(
            (s) =>
              s.ref.startsWith("plcmb:") && s.x > 50 && s.x < W - 50 && s.y > 150 && s.y < H - 200,
          );
        if (one) {
          await tap(one.x, one.y);
          await until(
            "the brawl's page from a tap on one in it",
            async () => ((await openedNow()) ?? "").startsWith("plcmb:"),
            8000,
          );
          check(
            (await kindNow()) === "fight",
            "a tap on one at blows at the market opens its page",
          );
          if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
          await page.waitForTimeout(600);
          const words = await text(".place-insp");
          check(
            words.includes("A brawl at the market") && words.includes("What it cost"),
            "its page says who, where, what it cost",
          );
          const keys = await keySizes();
          check(
            keys.length > 0 && keys.every((x) => x >= 44),
            `its keys a fingertip each (${keys.map((x) => Math.round(x)).join(", ")})`,
          );
          await look("20k16-fray-page", "a brawl at the market's page");
          await press(".place-insp-back", "‹ Back from the brawl's page");
          await until(
            "the brawl's page closed by Back",
            async () => !((await openedNow()) ?? "").startsWith("plcmb:"),
            8000,
          );
          check(!((await openedNow()) ?? "").startsWith("plcmb:"), "Back from the brawl's page");
        } else
          problems.push(`${view.name}: no one at blows at the market stood on the screen to tap`);
        if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
        await k("globalThis.causalis.place.inspect(null)");
      } else say("no market in this town, or town to town not lived: no brawl brought");
      await k(`globalThis.causalis.rig.flyTo(${JSON.stringify(eyeWas)}, 0.2)`);
      await page.waitForTimeout(600);
      await press(`.place-pace[data-pace="${paceWas}"]`, "the pace as it was");
    }
    // Its history (U9): from the Town key's pages and from ≡, Back to the pages each way; its six charts drawn and named,
    // the axis in words; a range key draws another range in the page's place; an order just given in its ledger, with its
    // day; every key a fingertip, nothing over anything.
    {
      // (An order given now, by the page's own path, so the ledger has one whatever the gate's key did above.)
      await k('globalThis.causalis.place.order("place.hold", { months: 1 })');
      await k('globalThis.causalis.place.order("place.hold", { months: 0 })');
      await k("globalThis.causalis.place.inspect(null)");
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      await page.waitForTimeout(400);
      await press('.place-tab[data-tab="town"]', "🏘️ Town, for its history");
      await until(
        "the town's own pages, for its history",
        async () => (await kind()) === "townpages",
        8000,
      );
      await press('.place-town-row[data-ref^="plcp:"]', "📈 History, from the town's pages");
      await until("its history", async () => (await kind()) === "history", 8000);
      await page.waitForTimeout(600);
      say(`history: ${(await text(".place-insp-body")).slice(0, 500)}`);
      type Drawn = { key: string; label: string; drawn: boolean; axis: string };
      const charts = () =>
        k<Drawn[]>(
          `[...document.querySelectorAll(".place-past-chart")].map((c) => ({ key: c.dataset.chart ?? "", label: c.querySelector("figcaption")?.textContent ?? "", drawn: !!c.querySelector("svg path"), axis: c.querySelector(".axis")?.textContent ?? "" }))`,
        );
      const drawn = await charts();
      check(
        drawn.length === 6 && drawn.every((c) => c.label.length > 3),
        `its six charts, each named (${drawn.map((c) => c.label).join(" | ")})`,
      );
      check(
        drawn.some((c) => c.drawn) || (await shown(".place-past-few")) > 0,
        "its charts drawn, or it says it keeps too little yet",
      );
      check(
        drawn.filter((c) => c.drawn).every((c) => /today|yesterday|ago/.test(c.axis)),
        `each chart's axis in words (${drawn.map((c) => c.axis).join(" | ")})`,
      );
      const ledger = await text(".place-past-orders");
      check(
        /food back in the granary/.test(ledger) && /(Today|Yesterday|Day \d+)/.test(ledger),
        `an order given is in its ledger, with its day (${ledger.slice(0, 160)})`,
      );
      const keys = await k<{ h: number; w: number }[]>(
        `[...document.querySelectorAll(".place-past-range")].map((b) => { const r = b.getBoundingClientRect(); return { h: r.height, w: r.width }; })`,
      );
      check(
        keys.length === 3 && keys.every((x) => x.h >= 44 && x.w >= 44),
        `its range keys a fingertip each (${keys.map((x) => `${Math.round(x.w)}x${Math.round(x.h)}`).join(", ")})`,
      );
      if (phone)
        check(
          (await inspected()).height !== "peek",
          "its history opens taller than a peek on a phone",
        );
      await look("20t-history", "the town's history");
      const pressed = (r: string) =>
        k<string | null>(
          `document.querySelector('.place-past-range[data-range="${r}"]')?.getAttribute("aria-pressed") ?? null`,
        );
      check((await pressed("30")) === "true", "the thirty days drawn first");
      await press('.place-past-range[data-range="year"]', "A year, on its history");
      await until(
        "its history over a year",
        async () =>
          (await inspected()).ref?.endsWith("|year") === true && (await pressed("year")) === "true",
        8000,
      );
      check(
        (await inspected()).ref?.endsWith("|year") === true && (await pressed("year")) === "true",
        "a range key draws its history over that range",
      );
      await page.waitForTimeout(400);
      await look("20u-history-year", "the town's history over a year");
      await press(".place-insp-back", "‹ Back from its history");
      await until(
        "the town's pages from its history",
        async () => (await kind()) === "townpages",
        8000,
      );
      check(
        (await kind()) === "townpages",
        "Back from its history comes to the town's pages (a range is no step back)",
      );
      await press(".place-menu-key", "the menu, for its history");
      await press(".place-menu-history", "📈 History, in the menu");
      await until("its history, from the menu", async () => (await kind()) === "history", 8000);
      check((await kind()) === "history", "the menu opens its history too");
      await press(".place-insp-back", "‹ Back from its history, opened from the menu");
      await until(
        "the town's pages again, from its history",
        async () => (await kind()) === "townpages",
        8000,
      );
      check((await kind()) === "townpages", "Back from it comes to the page it was opened over");
      await press(".place-insp-shut", "× the town's pages, after its history");
      await page.waitForTimeout(300);
    }
    // (Its history was opened over the town's pages: the square's page opened again for the rest, as below's was.)
    await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plcl:${town.ref}:0`)})`);
    await until("the square's page after its history", async () => (await kind()) === "lot", 8000);
    // Its bound (P6): from the square's page, and Back.
    await k('document.querySelector(".place-insp-bound")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-bound", "The bound ▸, on the square's page");
    await until("its bound", async () => (await kind()) === "bound", 8000);
    await page.waitForTimeout(400);
    say(`bound: ${(await text(".place-insp")).slice(0, 300)}`);
    await look("20l-bound", "the town's bound");
    await press(".place-insp-back", "‹ Back to the square's page from its bound");
    await until("the square's page from its bound", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from its bound comes to the square's page");
    // Its faith and rank (P7): from the square's page, and Back.
    await k('document.querySelector(".place-insp-faith")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-faith", "Faith and rank ▸, on the square's page");
    await until("its faith", async () => (await kind()) === "faith", 8000);
    await page.waitForTimeout(400);
    say(`faith: ${(await text(".place-insp")).slice(0, 300)}`);
    check((await shown(".place-insp-rite")) > 0, "its rites told");
    await look("20m-faith", "the town's faith and rank");
    await press(".place-insp-back", "‹ Back to the square's page from its faith");
    await until("the square's page from its faith", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from its faith comes to the square's page");
    // What it lives on (R5): from the square's page, and Back.
    await k('document.querySelector(".place-insp-making")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-making", "What it lives on ▸, on the square's page");
    await until("what it lives on", async () => (await kind()) === "making", 8000);
    await page.waitForTimeout(400);
    say(`making: ${(await text(".place-insp")).slice(0, 300)}`);
    check((await shown(".place-insp-stuff-swatch")) >= 1, "all it holds, by its stuff");
    await look("20o-making", "what the town lives on");
    await press(".place-insp-back", "‹ Back to the square's page from what it lives on");
    await until(
      "the square's page from what it lives on",
      async () => (await kind()) === "lot",
      8000,
    );
    check((await kind()) === "lot", "Back from what it lives on comes to the square's page");
    // Its works and orders (R6): from the square's page, and Back.
    await k('document.querySelector(".place-insp-civic")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-civic", "Its works and orders ▸, on the square's page");
    await until("its works and orders", async () => (await kind()) === "civic", 8000);
    await page.waitForTimeout(400);
    say(`civic: ${(await text(".place-insp")).slice(0, 300)}`);
    await look("20p-civic", "the town's works and orders");
    // Study (U18), the town's own: one of its most learned set to teach, the page saying so; let go again.
    {
      check(
        (await shown(".place-insp-decide")) > 0,
        "its works and orders: who decides what, said",
      );
      if ((await shown(".place-insp-teach:not(.on)")) > 0) {
        await press(".place-insp-teach:not(.on)", "📖 Teach, on its works and orders");
        await until("a teacher set", async () => (await shown(".place-insp-teach.on")) > 0, 8000);
        check((await shown(".place-insp-teach.on")) > 0, "one of its most learned set to teach");
        await k(
          'document.querySelector(".place-insp-study-words")?.scrollIntoView({ block: "center" })',
        );
        await look("20p2-study", "its works and orders, a teacher set");
        await press(".place-insp-teach.on", "Let go, on its works and orders");
        await until(
          "the teacher let go",
          async () => (await shown(".place-insp-teach.on")) === 0,
          8000,
        );
        check((await shown(".place-insp-teach.on")) === 0, "the teacher let go");
      } else check(false, "its works and orders offer one to teach");
    }
    await press(".place-insp-back", "‹ Back to the square's page from its works and orders");
    await until("the square's page from its works", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from its works and orders comes to the square's page");
    // Its beasts and power (R9): from the square's page, and Back.
    await k('document.querySelector(".place-insp-beasts")?.scrollIntoView({ block: "center" })');
    await page.waitForTimeout(300);
    await press(".place-insp-beasts", "Beasts and power ▸, on the square's page");
    await until("its beasts and power", async () => (await kind()) === "beasts", 8000);
    await page.waitForTimeout(400);
    say(`beasts: ${(await text(".place-insp")).slice(0, 300)}`);
    check((await shown(".place-insp-rung")) === 4, "the four rungs of what drives its works");
    await look("20r-beasts", "the town's beasts and power");
    // Training (U18), the town's own: a keeper set to train its beasts, the page saying so; and stopped again.
    {
      check((await shown(".place-insp-decide")) > 0, "its beasts: who decides what, said");
      say(`training: ${(await text(".place-insp-train-words")).slice(0, 300)}`);
      if ((await shown(".place-insp-train:not(.on)")) > 0) {
        await press(".place-insp-train:not(.on)", "🐂 Train, on its beasts");
        await until(
          "a keeper set to train",
          async () => (await shown(".place-insp-train.on")) > 0,
          8000,
        );
        check((await shown(".place-insp-train.on")) > 0, "a keeper set to train its beasts");
        await k(
          'document.querySelector(".place-insp-train-words")?.scrollIntoView({ block: "center" })',
        );
        await look("20r2-train", "its beasts, a keeper set to train");
        await press(".place-insp-train.on", "Stop, on its beasts");
        await until(
          "the keeper let go",
          async () => (await shown(".place-insp-train.on")) === 0,
          8000,
        );
        check((await shown(".place-insp-train.on")) === 0, "the keeper back at the herds");
      } else {
        await k(
          'document.querySelector(".place-insp-decide")?.scrollIntoView({ block: "center" })',
        );
        await look("20r2-train", "its beasts: none to train, and who decides what");
      }
    }
    await press(".place-insp-back", "‹ Back to the square's page from its beasts and power");
    await until("the square's page from its beasts", async () => (await kind()) === "lot", 8000);
    check((await kind()) === "lot", "Back from its beasts and power comes to the square's page");
    // One of its dead (R1): the Log's names lead to them; their page outlives them, and Back comes again.
    {
      await press('.place-tab[data-tab="log"]', "the log tab, for one of its dead");
      // (What the Log is, in plain words, G2: its sheet's ?, told in the sheet itself with ‹ Back to the sheet, U3; no
      // page of the inspector's over it, where each had some 150 px of a phone.)
      {
        await until("the log sheet's ?", async () => (await shown(".place-sheet-help")) > 0, 8000);
        const was = (await inspected()).ref;
        await press(".place-sheet-help", "? on the Log");
        await until(
          "what the Log is, in the sheet",
          async () => (await shown(".place-sheet-helpwords")) > 0,
          8000,
        );
        check(
          /Log/.test(await text(".place-sheet-head h2")) &&
            (await shown(".place-sheet-back")) === 1,
          `what the Log is, in plain words, in the sheet itself ("${await text(".place-sheet-head h2")}")`,
        );
        check((await inspected()).ref === was, "no page opened over the sheet for it");
        await look("20i-sheet-help", "what a sheet is, in the sheet");
        await press(".place-sheet-back", "‹ Back to the Log from what it is");
        await until(
          "the Log again",
          async () =>
            (await shown(".place-sheet-helpwords")) === 0 &&
            !/^…$/.test(await text(".place-sheet-body")),
          8000,
        );
        check(
          (await shown(".place-sheet-back")) === 0 &&
            (await text(".place-sheet-head h2")) === "Log",
          "Back from what the Log is comes to the Log",
        );
      }
      await until("the log sheet", async () => !/^…$/.test(await text(".place-sheet-body")));
      await page.waitForTimeout(500);
      const refs = await k<string[]>(
        `[...document.querySelectorAll('.place-log-names .place-link[data-ref^="plc:"]')].map((b) => b.dataset.ref).slice(0, 40)`,
      );
      // (Its rows' Go to keys, R7: to whom each was of, and where.)
      const gos = await shown(".place-log-go");
      say(`the log's Go to keys: ${gos}`);
      check(gos > 0, "the log's rows have Go to keys");
      if (gos > 0) {
        // (Its keys to different places in turn, up to four: a row of where the eye already is sends it nowhere, and in a fire
        // every row is of the burning lot the eye was sent to. U2.)
        let moved = false,
          read = true,
          tried = 0;
        for (let i = 0; i < Math.min(gos, 4) && !moved; i++) {
          await k(
            `(() => { for (const x of document.querySelectorAll("[data-look-try]")) x.removeAttribute("data-look-try"); const seen = new Set(), keys = [...document.querySelectorAll(".place-log-go")].filter((e) => { const r = e.getBoundingClientRect(), w = e.getAttribute("aria-label"); if (!(r.width > 0 && r.height > 0) || seen.has(w)) return false; seen.add(w); return true; }), e = keys[${i}]; if (e) e.setAttribute("data-look-try", "1"); })()`,
          );
          if (!(await shown('[data-look-try="1"]'))) break;
          const was = await eye();
          await press('[data-look-try="1"]', `🎯 Go to, on the log's key ${i + 1}`);
          await page.waitForTimeout(1400);
          const now = await eye();
          tried++;
          say(
            `the log's key ${i + 1}: ${await k<string>('document.querySelector("[data-look-try]")?.getAttribute("aria-label") ?? "(gone)"')}; the eye ${JSON.stringify(was)} to ${JSON.stringify(now)}; following ${await k<string>('String(document.querySelector(".place-insp-follow")?.classList.contains("on"))')}`,
          );
          if (!was || !now) read = false;
          else if (Math.hypot(now[0] - was[0], now[1] - was[1]) > 0.01) moved = true;
        }
        if (read) check(moved, `a row's Go to sends the eye (${tried} of its keys tried)`);
        else say("the eye's place could not be read");
      }
      await press('.place-tab[data-tab="log"]', "the log tab again, to close it");
      let found = false;
      for (const ref of refs) {
        await k(`globalThis.causalis.place.inspect(${JSON.stringify(ref)})`);
        await page.waitForTimeout(250);
        if ((await kind()) === "dead") {
          found = true;
          break;
        }
      }
      if (found) {
        await page.waitForTimeout(400);
        say(`dead: ${(await text(".place-insp")).slice(0, 300)}`);
        check(
          /^Died day \d+ of year \d+/.test(await text(".place-insp-sub")),
          "when they died, on their page",
        );
        await look("20n-dead", "one of its dead, on a page that outlives them");
        const kin = await shown(".place-insp-kin button");
        if (kin > 0) {
          await press(
            ".place-insp-kin button",
            "one of their kin or those they knew, from the page of the dead",
          );
          await page.waitForTimeout(500);
          await press(".place-insp-back", "‹ Back to the page of the dead");
          await until("the page of the dead again", async () => (await kind()) === "dead", 8000);
          check((await kind()) === "dead", "Back from their kin comes to the page of the dead");
        } else say("none of their kin or those they knew has a page");
      } else say("none of the log's names is one of its dead kept for their page");
    }
    // Raised by hand (P1): a home's lot page offers what the town could raise on its lots; asked there, it is offered no more.
    if (kept !== null) {
      await k(
        `globalThis.causalis.place.inspect(${JSON.stringify(`plcl:${town.ref}:${kept + 3}`)})`,
      );
      await until("a home's lot page", async () => (await kind()) === "lot", 8000);
      await k('globalThis.causalis.place.inspectHeight("half")');
      await page.waitForTimeout(600);
      const offered = await shown(".place-insp-raise-key");
      if (offered > 0) {
        say(`raise here: ${(await text(".place-insp-raise")).slice(0, 300)}`);
        await k(
          'document.querySelector(".place-insp-raise-key")?.scrollIntoView({ block: "center" })',
        );
        await page.waitForTimeout(300);
        await look("20j-raise-here", "what could be raised on a home's lots");
        // (Where it clears homes it asks first, saying what it clears, and nothing is asked of the town till Raise. U2.)
        const clears = /clears the homes? of/.test(
          await text(".place-insp-raise .place-build-row"),
        );
        await press(".place-insp-raise-key", "Raise here, on a home's lot page");
        await page.waitForTimeout(300);
        if (clears) {
          const ask = await text(".place-insp-raise-sure");
          check(
            (await shown(".place-insp-raise-yes")) === 1 &&
              (await shown(".place-insp-raise-no")) === 1 &&
              /^Clears \d+ households?'s? homes?: raise /.test(ask),
            `Raise here asks first, saying what it clears: "${ask}"`,
          );
          const keys = await k<number[]>(
            '[...document.querySelectorAll(".place-insp-raise-yes, .place-insp-raise-no")].map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))',
          );
          check(
            keys.length === 2 && keys.every((x) => x >= 44),
            `its Raise and Cancel keys 44 px: ${keys.join(", ")}`,
          );
          await look("20j2-raise-sure", "Raise here asking first what it clears");
          // (Cancel clears nothing: the offer stands as it was.)
          await press(".place-insp-raise-no", "Cancel, on Raise here's question");
          await page.waitForTimeout(400);
          check(
            (await shown(".place-insp-raise-key")) === offered &&
              (await shown(".place-insp-raise-sure")) === 0,
            "cancelled: nothing cleared, the offer as it was",
          );
          await press(".place-insp-raise-key", "Raise here again");
          await page.waitForTimeout(300);
          await press(".place-insp-raise-yes", "Raise, clearing the homes it said");
        }
        await until(
          "the asking taken",
          async () => (await shown(".place-insp-raise-key")) < offered,
          8000,
        );
        check(
          (await shown(".place-insp-raise-key")) < offered,
          "raised there: no longer offered on its lots",
        );
      } else say("nothing the town could raise on this home's lots");
    }
    await k('globalThis.causalis.place.inspectHeight("peek")');
  }
  // Where a good is made, with its bills (N10), and the market, with what it takes; at half height.
  const made = await k<{ ref: string | null; market: number | null }>(
    `globalThis.causalis.client.query({ type: "place.work", args: { ref: ${JSON.stringify(town.ref)} } }).then((s) => ({ ref: s?.bills.find((b) => b.ref)?.ref ?? null, market: s?.buildings.find((b) => /market/.test(b.name))?.lot ?? null }))`,
  );
  for (const [ref, still, words] of [
    [made.ref, "20b-insp-making", "a building where a good is made, its bills"],
    [
      made.market !== null ? `plcl:${town.ref}:${made.market + 3}` : null,
      "20c-insp-market",
      "the market, what it takes",
    ],
  ] as const) {
    if (!ref) continue;
    await k(`globalThis.causalis.place.inspect(${JSON.stringify(ref)})`);
    await until(words, async () => (await text(".place-insp-body")).length > 0);
    await k(`globalThis.causalis.place.inspectHeight("full")`);
    await page.waitForTimeout(900);
    say(`${words}: ${(await text(".place-insp-body")).slice(0, 300)}`);
    await look(still, words);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  check((await shown(".place-insp")) === 0, "Esc lets go of what was inspected");

  // The menu: the town's pages, sound, the ways, what now, the lessons, leaving.
  await press(".place-menu-key", "≡");
  check(
    (await shown(".place-menu-item")) === 12,
    "the menu has its twelve items: the town's pages, sound, the pause on danger, the hurry through quiet nights, the ways, what now, the lessons, the game's words, the guide again, the chronicle, the history, leaving",
  );
  await look("06-menu", "the menu open");
  await press(".place-menu-key", "≡ again, to close it");

  // Every sheet.
  for (const tab of ["people", "stocks", "work", "build", "dangers", "log"]) {
    await press(`.place-tab[data-tab="${tab}"]`, `the ${tab} tab`);
    await until(`the ${tab} sheet`, async () => !/^…$/.test(await text(".place-sheet-body")));
    await page.waitForTimeout(700);
    say(`${tab}: ${(await text(".place-sheet-body")).slice(0, 300)}`);
    await look(`07-sheet-${tab}`, `the ${tab} sheet open`);
    // (How long each lasts its first number, in days; what it holds in months' food or units, spelt: U4.)
    if (tab === "stocks" && (await shown(".place-stock-table .place-tr:not(.place-th)")) > 0) {
      const st = await k<{ head: string[]; units: string[] }>(
        `({ head: [...document.querySelectorAll(".place-stock-table .place-th > span")].map((e) => e.textContent ?? ""), units: [...document.querySelectorAll(".place-stock-table .place-unit")].map((e) => (e.textContent ?? "").trim()) })`,
      );
      check(
        st.head[1] === "Lasts" &&
          st.head[2] === "Held" &&
          st.units.length > 0 &&
          st.units.every((u) => /^(months' food|units|days?|none used)$/.test(u)),
        `the stocks say how long each lasts first, its units spelt out (${st.head.join("|")}; ${[...new Set(st.units)].join(", ")})`,
      );
    }
    // (The Log's Go to keys on the line of the name they are of, never wrapped away from it: U2.)
    if (tab === "log") {
      const apart = await k<string[]>(
        `[...document.querySelectorAll(".place-log-who")].flatMap((u) => { const n = u.querySelector(".place-link")?.getBoundingClientRect(); if (!n || !n.height) return []; return [...u.querySelectorAll(".place-log-go")].filter((g) => { const r = g.getBoundingClientRect(); return r.height > 0 && Math.abs(r.top + r.height / 2 - (n.top + n.height / 2)) > 8 && u.getBoundingClientRect().width < u.parentElement.getBoundingClientRect().width - 1; }).map(() => u.textContent ?? ""); })`,
      );
      check(
        apart.length === 0,
        `the Log's 🎯 keys beside their names (${apart.slice(0, 3).join(" | ")})`,
      );
    }
    // (The Work sheet's priorities grid, each kind's skill under its key.)
    if (tab === "work" && (await box(".place-grid-open"))) {
      // (Below the sheet's fold where its healer's line comes first: scrolled to, as a finger would.)
      await page.evaluate(() =>
        document.querySelector(".place-grid-open")?.scrollIntoView({ block: "center" }),
      );
      await page.waitForTimeout(300);
      await press(".place-grid-open", "the priorities grid");
      await page.waitForTimeout(900);
      say(`grid: ${(await text(".place-grid")).slice(0, 300)}`);
      await page.evaluate(() =>
        document.querySelector(".place-grid")?.scrollIntoView({ block: "start" }),
      );
      await page.waitForTimeout(300);
      check((await shown(".place-grid-lv")) > 0, "the grid tells each kind's skill");
      {
        const key = await text(".place-grid-legend");
        check(
          /priority/i.test(key) && /skill/i.test(key) && /master/.test(key),
          `the grid's two numbers said over it ("${key.slice(0, 80)}")`,
        );
      }
      // (Its columns past the right edge told where there are any, and each name's full words on its key: U2.)
      const cue = await k<{ over: boolean; hint: string; named: boolean }>(
        `(() => { const g = document.querySelector(".place-grid"), h = document.querySelector(".place-grid-hint"), n = document.querySelector(".place-grid-rows .place-grid-row:not(.place-grid-head) .place-grid-name"); return { over: !!g && g.scrollWidth > g.clientWidth + 1, hint: h && !h.hidden && h.getBoundingClientRect().height > 0 ? h.textContent : "", named: !!n && (n.title ?? "").length > 2 }; })()`,
      );
      check(
        !cue.over || /swipe/i.test(cue.hint),
        `the grid's columns past its edge told: "${cue.hint}"`,
      );
      check(cue.named, "each name in the grid whole on its key's title");
      await look("07b-grid", "the priorities grid, with skills");
      await page.evaluate(() =>
        document.querySelector(".place-grid-open")?.scrollIntoView({ block: "center" }),
      );
      await page.waitForTimeout(300);
      await press(".place-grid-open", "the priorities grid, closed");
    }
  }
  await press(".place-sheet-shut", "the sheet's close");

  // Its overlays: each laid on its lots, its legend under the pill; one with a sheet open beside it.
  await k("globalThis.causalis.closePage?.()");
  await press(".place-lens-key", "🗺 the overlays");
  for (const lens of ["needs", "mood", "room", "comfort", "work", "age", "danger", "zones"]) {
    await press(`.place-lens-chip[data-lens="${lens}"]`, `the ${lens} overlay`);
    await until(
      `the ${lens} overlay laid`,
      async () =>
        (await k<number>("globalThis.causalis.place.overlaid().lots")) > 0 ||
        /Nothing burns/.test(await text(".place-lens-legend")),
      8000,
    );
    await page.waitForTimeout(500);
    const laid = await k<{ lots: number; spots: unknown[] }>(
        "globalThis.causalis.place.overlaid()",
      ),
      n = laid.lots;
    say(
      `${lens} overlay: ${n} lots tinted on the ground, ${laid.spots.length} of them on the screen; legend "${await text(".place-lens-legend")}"`,
    );
    check(n > 0 || lens === "danger", `the ${lens} overlay tints its lots`);
    await look(`21-overlay-${lens}`, `the ${lens} overlay`);
  }
  await press('.place-tab[data-tab="people"]', "the People tab, an overlay shown");
  await page.waitForTimeout(800);
  await look("22-overlay-and-sheet", "an overlay with a sheet open");
  await press(".place-sheet-shut", "the sheet's close");
  await press(".place-lens-off", "× no overlay");
  // (The lot zoned above let go: the town as it was.)
  if (lot !== null)
    await k(`globalThis.causalis.place.order("place.zone", { lot: ${lot}, zone: null })`);
  check(
    (await k<number>("globalThis.causalis.place.overlaid().lots")) === 0,
    "no overlay once put away",
  );

  // Built by hand (U12): Build's Pick a lot lights every open lot on the town; a tap on a lit one opens its raise there,
  // asking with what it takes; one not lit says why; a home raised, a room furnished, each page with its Back.
  {
    const pickKind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""');
    /** Of the points given, those a finger meets the town's ground at (not under the HUD). */
    const onGround = (spots: { x: number; y: number }[]) =>
      k<{ x: number; y: number }[]>(
        `${JSON.stringify(spots)}.filter((s) => document.elementFromPoint(s.x, s.y)?.tagName === "CANVAS")`,
      );
    await k('globalThis.causalis.place.inspectHeight("peek")');
    await press('.place-tab[data-tab="build"]', "the Build tab, for a home by your hand");
    await until("the Build sheet", async () => (await shown(".place-pick-home")) > 0, 8000);
    const keys = await k<number[]>(
      '[...document.querySelectorAll(".place-pick-lot")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))',
    );
    check(
      keys.length > 0 && keys.every((x) => x >= 44),
      `Build's Pick a lot keys 44 px: ${keys.join(", ")}`,
    );
    await press(".place-pick-home", "🏠 Pick a lot, for a home");
    await until(
      "the picker's lots lit",
      async () => (await k<number>("globalThis.causalis.place.picking()?.lit ?? 0")) > 0,
      10000,
    );
    await page.waitForTimeout(1200);
    const picked = await k<{
      what: string;
      lit: number;
      fits: number;
      spots: { i: number; x: number; y: number }[];
      misses: { x: number; y: number; lot: number }[];
      ms: number;
    } | null>("globalThis.causalis.place.picking()");
    say(
      `picker: ${picked?.lit ?? 0} lots lit for ${picked?.fits ?? 0} places, ${picked?.spots.length ?? 0} on the screen; laid in ${picked?.ms.toFixed(2) ?? "?"} ms`,
    );
    check((await pickKind()) === "pick", "the picker's page open");
    check((picked?.lit ?? 0) > 0, "the picker lights the lots a home fits");
    check(
      (await k<number>("globalThis.causalis.place.overlaid().lots")) === (picked?.lit ?? -1),
      "the lots lit are the ones it fits, no more",
    );
    await look("23-pick-home", "the picker, the lots a home fits lit on the town");
    // (A lot not lit: told why, on the picker's page, and the picker stays.)
    const miss = (await onGround(picked?.misses ?? []))[0];
    if (miss) {
      await tap(miss.x, miss.y);
      await page.waitForTimeout(600);
      const said = await text(".place-pick-said");
      check(
        (await pickKind()) === "pick" && /^Lot \d+: .{8,}/.test(said),
        `a tap on a lot not lit says why: "${said}"`,
      );
      await look("23b-pick-unlit", "the picker, a lot not lit told why");
    } else say("no lot not lit on the screen to tap");
    // (A lit lot: its page, the raise asking with what it takes before its key.)
    const lit = (await onGround(picked?.spots ?? []))[0];
    check(!!lit, "a lit lot on the screen to tap");
    if (lit) {
      await tap(lit.x, lit.y);
      await until("the lit lot's page", async () => (await pickKind()) === "lot", 8000);
      await page.waitForTimeout(600);
      check(
        (await k<number>("globalThis.causalis.place.overlaid().lots")) === 0,
        "the lights put away as the lot's page opens",
      );
      const ask = await text(".place-insp-raise-sure");
      check(
        (await shown(".place-insp-raise-yes")) === 1 && /^Raise a home here\?/.test(ask),
        `a tap on a lit lot opens its raise there, asking: "${ask}"`,
      );
      const sure = await k<number[]>(
        '[...document.querySelectorAll(".place-insp-raise-yes, .place-insp-raise-no")].map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))',
      );
      check(
        sure.length === 2 && sure.every((x) => x >= 44),
        `its Raise and Cancel 44 px: ${sure.join(", ")}`,
      );
      await look("23c-pick-raise", "a lit lot's page, its raise asked");
      // (Back: to the picker, its lots lit again.)
      await press(".place-insp-back", "‹ Back to the picker");
      await until("the picker again", async () => (await pickKind()) === "pick", 8000);
      await until(
        "its lots lit again",
        async () => (await k<number>("globalThis.causalis.place.overlaid().lots")) > 0,
        8000,
      );
      check((await pickKind()) === "pick", "Back from the lot's page comes to the picker, lit");
      await press(".place-insp-ahead", "Forward to the lot's page");
      await until("the lot's page again", async () => (await pickKind()) === "lot", 8000);
    }
    // (Raised, from its page's list as a tap would: the home going up by the town's own hands.)
    const at = await k<number | null>(
      `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${JSON.stringify(town.ref)}, of: ${JSON.stringify(`plce:${town.ref}|home`)} } }).then((x) => x?.fits?.[0] ?? null, () => null)`,
    );
    if (at !== null) {
      await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plcl:${town.ref}:${at + 3}`)})`);
      await until("the open lot's page", async () => (await pickKind()) === "lot", 8000);
      await page.waitForTimeout(500);
      if ((await shown(".place-insp-raise-home")) > 0) {
        await press(".place-insp-raise-home", "Raise here, a home by your hand");
        await page.waitForTimeout(400);
        if ((await shown(".place-insp-raise-yes")) > 0)
          await press(".place-insp-raise-yes", "Raise, the home by your hand");
        await until("the home going up", async () => (await shown(".place-insp-hand")) > 0, 10000);
        check(
          /raising a home|going up by your hand/i.test(await text(".place-insp-hand")),
          `the home going up, on its page: "${await text(".place-insp-hand")}"`,
        );
        check((await shown(".place-insp-handwork")) === 1, "its Stop the work key");
        await look("23d-hand-home", "a home going up by your hand");
      } else say(`nothing offered on lot ${at} now`);
    }
    // (A room furnished: a home's Its things ▸, its page, a thing made, Back to the home.)
    const homeLot = await k<number | null>(
      `globalThis.causalis.client.query({ type: "place.overlay", args: { ref: ${JSON.stringify(town.ref)}, of: "room" } }).then((o) => o?.lots?.find((l) => /^[1-9]/.test(l.words))?.lot ?? null)`,
    );
    if (homeLot !== null) {
      await k(
        `globalThis.causalis.place.inspect(${JSON.stringify(`plcl:${town.ref}:${homeLot + 3}`)})`,
      );
      await until("a home's page", async () => (await shown(".place-insp-furnish")) > 0, 8000);
      await press(".place-insp-furnish", "🪑 Its things ▸");
      await until("its things' page", async () => (await pickKind()) === "furnish", 8000);
      await page.waitForTimeout(500);
      say(`its things: ${(await text(".place-insp-body")).slice(0, 300)}`);
      await look("23e-furnish", "a home's things, what can be made");
      if ((await shown(".place-furnish-make")) > 0) {
        await press(".place-furnish-make", "Make, a thing for the home");
        await until(
          "the thing being made",
          async () => /Being made/.test(await text(".place-insp-body")),
          10000,
        );
        check(/Being made/.test(await text(".place-insp-body")), "a thing being made for the home");
        await look("23f-furnished", "a home's things, one being made");
      } else say("nothing the town holds enough for, to make for this home");
      await press(".place-insp-back", "‹ Back to the home's page");
      await until("the home's page again", async () => (await pickKind()) === "lot", 8000);
      check((await pickKind()) === "lot", "Back from its things comes to the home's page");
    } else say("no home lived in, to furnish");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    check(
      (await k<number>("globalThis.causalis.place.overlaid().lots")) === 0 &&
        (await k<unknown>("globalThis.causalis.place.picking()")) === null,
      "the picker draws nothing once shut",
    );
    if ((await shown(".place-sheet-shut")) > 0)
      await press(".place-sheet-shut", "the sheet's close, after building by hand");
  }

  // Allowed areas (U16): the page among the town's own; a new area named and its lots picked by taps on the town, each lit
  // pale as it is put in; Done, the area lit in its shade; the young kept to it, one of them whose page says why; Back and
  // Forward between them; its keys a fingertip's size; nothing over anything. Let go of after, the town as it was.
  {
    const kind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
      areasRef = `plcu:${town.ref}`,
      lit = () =>
        k<{
          lit: number;
          picking: number | null;
          spots: unknown[];
          lots: { x: number; y: number; lot: number }[];
        } | null>("globalThis.causalis.place.areas()"),
      onGround = (spots: { x: number; y: number }[]) =>
        k<{ x: number; y: number; lot?: number }[]>(
          `${JSON.stringify(spots)}.filter((s) => document.elementFromPoint(s.x, s.y)?.tagName === "CANVAS")`,
        ),
      keys = async (what: string) => {
        const sizes = await k<number[]>(
          '[...document.querySelectorAll(".place-area-key, .place-insp-keptkey")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)))',
        );
        check(
          sizes.length > 0 && sizes.every((x) => x >= 44),
          `${what}: its keys 44 px (${sizes.join(", ")})`,
        );
      };
    await k('globalThis.causalis.place.inspectHeight("half")');
    await k(`globalThis.causalis.place.inspect(${JSON.stringify(areasRef)})`);
    await until("the allowed areas page", async () => (await kind()) === "areas", 8000);
    await page.waitForTimeout(600);
    check(
      /Indoors/.test(await text(".place-insp-body")) && (await shown(".place-area-make")) === 1,
      "the areas page: Indoors, and a key for a new area",
    );
    await keys("the areas page");
    await look("24-areas", "the allowed areas page");
    // (A new area: named, then its lots picked by taps on the town.)
    await page.fill(".place-area-input", "The Hall's yard");
    await press(".place-area-make", "➕ New area");
    await until("its lots being picked", async () => (await shown(".place-area-done")) > 0, 8000);
    await page.waitForTimeout(1200);
    const ground = (await onGround((await lit())?.lots ?? [])).slice(0, 3);
    check(ground.length > 0, `lots of the town on the screen to tap (${ground.length})`);
    for (const g of ground) {
      await tap(g.x, g.y);
      await page.waitForTimeout(300);
    }
    const picking = await lit();
    say(
      `areas: ${picking?.lit ?? 0} lots lit while picking area ${picking?.picking}; said "${await text(".place-area-said")}"`,
    );
    check(
      picking?.picking === -1 && (picking?.lit ?? 0) >= ground.length,
      `each lot tapped lit pale as it is put in (${picking?.lit ?? 0} of ${ground.length})`,
    );
    check(
      /^Lot \d+ put in: \d+ lots? picked\./.test(await text(".place-area-said")),
      `the page says each lot put in: "${await text(".place-area-said")}"`,
    );
    await keys("picking an area's lots");
    await look("24b-areas-picking", "an area's lots picked on the town, lit pale");
    await press(".place-area-done", "✔ Done, the lots kept");
    await until(
      "the area kept",
      async () => /The Hall's yard/.test(await text(".place-area-card .place-area-name")),
      8000,
    );
    await page.waitForTimeout(500);
    const kept = await lit();
    check(
      kept?.picking === null && (kept?.lit ?? 0) >= ground.length,
      `the area lit in its shade once Done (${kept?.lit ?? 0} lots)`,
    );
    // (The young kept to it.)
    await press(".place-area-keepkey", "Keep… on The Hall's yard");
    await press('.place-area-group[data-who="young"]', "The young, kept to The Hall's yard");
    await until(
      "the young kept to it",
      async () => /The young/.test(await text(".place-area-card .place-area-kept")),
      8000,
    );
    check(
      /The young/.test(await text(".place-area-card .place-area-kept")),
      `the young kept to The Hall's yard: "${await text(".place-area-card .place-area-kept")}"`,
    );
    await keys("the areas page, the young kept");
    await look("24c-areas-kept", "the young kept to an area");
    // (One of the young: their page says why, with the areas a tap away; Back and Forward between the two.)
    const young = await k<number | null>(
      `globalThis.causalis.client.query({ type: "place.people", args: { ref: ${JSON.stringify(town.ref)}, occ: 100 } }).then((s) => s?.rows.find((r) => r.kept === "The Hall's yard")?.id ?? null, () => null)`,
    );
    check(young !== null, "one of the young, kept to it, on the People sheet");
    if (young !== null) {
      await k(`globalThis.causalis.place.inspect(${JSON.stringify(`plc:${town.ref}:${young}`)})`);
      await until("their page", async () => (await shown(".place-insp-keptline")) > 0, 8000);
      const why = await text(".place-insp-keptline");
      check(
        /Kept to The Hall's yard by your order/.test(why),
        `their page says why: "${why.slice(0, 120)}"`,
      );
      await keys("a young one's page, kept");
      await look("24d-areas-person", "a young one's page, kept to an area");
      await press(".place-insp-back", "‹ Back to the areas");
      await until("the areas page again", async () => (await kind()) === "areas", 8000);
      await page.waitForTimeout(500);
      check((await lit())?.lit ? true : false, "Back comes to the areas, lit again");
      await press(".place-insp-ahead", "Forward to their page");
      await until("their page again", async () => (await kind()) === "person", 8000);
      check((await kind()) === "person", "Forward comes to their page again");
      await press(".place-insp-keptkey", "Areas ▸, from their page");
      await until("the areas from their page", async () => (await kind()) === "areas", 8000);
    }
    // (Let go of: the young, then the area; the lights put away as the page is left.)
    await k(`globalThis.causalis.place.order("place.keep", { who: "young", area: null })`);
    await k(
      `globalThis.causalis.place.order("place.area", { area: 0, lots: null, name: "The Hall's yard" })`,
    );
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    check(
      (await lit()) === null &&
        (await k<number>("globalThis.causalis.place.overlaid().lots")) === 0,
      "the areas draw nothing once their page is shut",
    );
  }

  // Squads and the fight at the walls (U17): the squads' page among the town's own, with the call to arms where none stand
  // to it; given, those under arms formed into squads, a card each; one posted at the gate by its 📍 Post… key; one of it
  // opened, Back and Forward between them. Raiders brought to the gate with two of the town to fall: the squads at the
  // gate run to it and stand across the road, ⚔️ over each, 🚩 over each who leads; the young kept indoors while they are
  // there; the blows, then those who fell lying where they stood; a tap on one who fought opens the raid's page, its fight
  // at the walls and who fell, and from it the squads' page and Back. Every key a fingertip's, nothing over anything.
  // Stood down after, the town as it was.
  {
    type Walls = {
      told: number;
      drawn: number;
      figures: number;
      onScreen: { ref: string; x: number; y: number }[];
      signs: { k: number; sign: string }[];
      where: { x: number; z: number }[];
      ms: number;
      frames: number;
      lying: number;
      scenes: { ref: string; s: number; ends: number; backAt: number }[];
    };
    const kind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
      opened = () => k<string | null>("globalThis.causalis.place.state().inspected.ref"),
      fights = () => k<Walls>("globalThis.causalis.place.fights()"),
      squadsRef = `plcsq:${town.ref}`,
      pressed = (selector: string) =>
        k<string>(
          `document.querySelector(${JSON.stringify(selector)})?.getAttribute("aria-pressed") ?? ""`,
        ),
      keys = async (what: string) => {
        const sizes = await k<number[]>(
          '[...document.querySelectorAll(".place-insp .place-squad-sum, .place-insp .place-squad-go, .place-insp .place-squad-lead, .place-insp .place-squad-post, .place-insp .place-squad-makelead, .place-insp .place-raid-key, .place-insp .place-raid-squadskey, .place-insp .place-tip-open")].filter((e) => e.getBoundingClientRect().height > 0).map((e) => Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)))',
        );
        check(
          sizes.length > 0 && sizes.every((x) => x >= 44),
          `${what}: its keys 44 px (${sizes.join(", ")})`,
        );
      };
    const paceWas = await k<string>(
        'document.querySelector(".place-pace.on")?.dataset.pace ?? "0"',
      ),
      indoorsKey = '.place-raid-answer[data-answer="indoors"] .place-raid-key',
      armsKey = '.place-raid-answer[data-answer="arms"] .place-raid-key',
      gateKey = '.place-squad-card .place-squad-post[data-post="gate"]';
    await k('globalThis.causalis.place.inspectHeight("half")');
    await k(`globalThis.causalis.place.inspect(${JSON.stringify(squadsRef)})`);
    await until("the squads' page", async () => (await kind()) === "squads", 8000);
    if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
    await page.waitForTimeout(600);
    if ((await shown(".place-squad-card")) === 0) {
      check(
        (await shown(".place-squad-muster .place-raid-key")) === 1,
        "where none stand to arms, the squads' page has the call to arms",
      );
      await keys("the squads' page, none under arms");
      await look("25-squads-none", "the squads' page, none under arms yet");
      await press(".place-squad-muster .place-raid-key", "Stand to arms, from the squads' page");
    }
    await press('.place-pace[data-pace="600"]', "ten minutes a second, while they stand to arms");
    await until("squads formed", async () => (await shown(".place-squad-card")) > 0, 30000);
    await press('.place-pace[data-pace="60"]', "the minute-a-second pace, for the squads");
    await page.waitForTimeout(800);
    const cards = await shown(".place-squad-card"),
      sqWords = await text(".place-insp-body");
    say(`squads: ${cards} cards; ${sqWords.slice(0, 300)}`);
    check(cards > 0, `those under arms formed into squads, a card each (${cards})`);
    check(
      /'s squad · \d+/.test(sqWords) && !/undefined|NaN/.test(sqWords),
      "each card says who leads it and how many",
    );
    await keys("the squads' page");
    await look("25-squads", "the town's squads");
    // (📍 Post… the first at the gate.)
    await press(
      ".place-squad-card .place-squad-posts .place-squad-sum",
      "📍 Post… on the first squad",
    );
    await page.waitForTimeout(400);
    await keys("a squad's posts, open");
    await look("25b-squads-post", "where a squad can be posted");
    if ((await pressed(gateKey)) !== "true")
      await press(gateKey, "🚪 At the gate, the first squad");
    await until(
      "the first squad posted at the gate",
      async () => (await pressed(gateKey)) === "true",
      8000,
    );
    check(
      /at the gate/i.test(await text(".place-squad-card .place-squad-at")),
      `the first squad stands at the gate: "${await text(".place-squad-card .place-squad-at")}"`,
    );
    // (Who is of it: one opened, Back to the squads, Forward to them again.)
    await press(
      ".place-squad-card .place-squad-who .place-squad-sum",
      "👥 Who is of it, the first squad",
    );
    await page.waitForTimeout(400);
    await keys("a squad's people, open");
    await look("25c-squads-who", "who is of a squad");
    await press(".place-squad-card .place-squad-member .place-tip-open", "Open ▸ one of the squad");
    await until("one of the squad's page", async () => (await kind()) === "person", 8000);
    await page.waitForTimeout(500);
    check(/squad/i.test(await text(".place-insp-body")), "their page says they stand in a squad");
    await press(".place-insp-back", "‹ Back to the squads");
    await until("the squads' page again", async () => (await kind()) === "squads", 8000);
    check((await kind()) === "squads", "Back comes to the squads");
    await press(".place-insp-ahead", "Forward to the one of the squad");
    await until("their page again", async () => (await kind()) === "person", 8000);
    check((await kind()) === "person", "Forward comes to their page again");
    await press(".place-insp-back", "‹ Back to the squads, again");
    await until("the squads' page, again", async () => (await kind()) === "squads", 8000);
    if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
    await k("globalThis.causalis.place.inspect(null)");
    // Raiders at the gate, two of the town to fall: the fight at the walls. (A headless browser draws a frame a second or
    // so, and a scene's clock goes by its frames: an hour a second while those at the gate run to it, a minute a second to
    // look.)
    if (await k<boolean>("globalThis.causalis.place.raidTry(2)")) {
      await until(
        "the fight at the walls drawn",
        async () => (await fights()).signs.some((s) => s.sign === "⚔️" || s.sign === "🚩"),
        40000,
      );
      check(
        await k<boolean>(`!!document.querySelector('.place-alert[data-key^="raid"]')`),
        "the town's alert says raiders are at the gate",
      );
      // (The raid's page while they are at the gate: the latest raid's, from the town's alerts.)
      const raidRef = await k<string | null>(
        '(globalThis.causalis.place.state().told?.notices ?? []).filter((n) => n.key.startsWith("raid")).sort((a, b) => Number(b.key.slice(4)) - Number(a.key.slice(4)))[0]?.ref ?? null',
      );
      check(!!raidRef, `the raid's alert opens its page (${raidRef})`);
      if (raidRef) await k(`globalThis.causalis.place.inspect(${JSON.stringify(raidRef)})`);
      await until("the raid's page", async () => (await kind()) === "raid", 8000);
      if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
      await page.waitForTimeout(600);
      // (The young kept indoors while they are at the gate.)
      if ((await pressed(indoorsKey)) !== "true")
        await press(indoorsKey, "🏠 Keep the young indoors, while raiders are at the gate");
      await until(
        "the young kept indoors",
        async () => (await pressed(indoorsKey)) === "true",
        8000,
      );
      check(
        (await pressed(indoorsKey)) === "true",
        "the young kept indoors while raiders are at the gate",
      );
      const during = await text(".place-insp-body");
      check(
        during.includes("The fight at the walls") && (await shown(".place-raid-squad")) > 0,
        "the raid's page says the fight at the walls, the squads that met them",
      );
      await keys("the raid's page, the fight at the walls");
      await look("25e-walls-page", "the raid's page as they come to the walls");
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      await k("globalThis.causalis.place.inspect(null)");
      // (The eye to the line at the gate; those at the walls run to it.)
      const walls = async () => {
          const f = await fights(),
            n = f.scenes.findIndex((s) => s.ref.endsWith("|walls"));
          return { f, n, at: n >= 0 ? f.where[n] : undefined };
        },
        inReach = async () => {
          const W = await k<number>("innerWidth"),
            H = await k<number>("innerHeight");
          return (await fights()).onScreen.filter(
            (s) =>
              s.ref.endsWith("|walls") && s.x > 50 && s.x < W - 50 && s.y > 150 && s.y < H - 220,
          );
        };
      const at = (await walls()).at;
      if (at)
        await k(
          `globalThis.causalis.rig.flyTo({ target: { x: ${at.x * 0.1}, y: 0, z: ${at.z * 0.1} }, distance: 7, pitch: -40 }, 0.2)`,
        );
      await press('.place-pace[data-pace="3600"]', "an hour a second, while they run to the gate");
      await until(
        "those at the walls come up to it",
        async () => (await inReach()).length >= 6,
        120000,
      );
      await press(
        '.place-pace[data-pace="60"]',
        "a minute a second, to watch the fight at the walls",
      );
      await page.waitForTimeout(1500);
      await fights();
      await page.waitForTimeout(1500);
      const g = await fights(),
        each = g.ms / Math.max(1, g.frames),
        wall = g.signs.filter((s) => s.sign === "⚔️").length,
        leads = g.signs.filter((s) => s.sign === "🚩").length,
        near = await inReach();
      say(
        `the fight at the walls: ${g.figures} drawn, ⚔️ ${wall}, 🚩 ${leads}, ${near.length} of them within reach on the screen, ${each.toFixed(3)} ms a frame; scenes ${JSON.stringify(g.scenes.map((s) => [s.ref.slice(-6), +s.s.toFixed(1), +s.ends.toFixed(1)]))}`,
      );
      check(
        wall + leads > 0,
        `those who fight at the walls, a sign over each (⚔️ ${wall}, 🚩 ${leads})`,
      );
      check(leads > 0, `a 🚩 over each who leads a squad (${leads})`);
      check(wall + leads <= 30, `those fighting, thirty at the most (${wall + leads})`);
      check(
        near.length >= 6,
        `those at the walls stand in their line at the gate, on the screen (${near.length})`,
      );
      // (Thirty of the town and their raiders posed: a quarter of a millisecond a frame at the most, of sixteen.)
      check(each < 0.25, `posing the fight at the walls is cheap (${each.toFixed(3)} ms a frame)`);
      await look("25d-walls", "the fight at the walls");
      // (A tap on one who fights: the raid's page.)
      const W = await k<number>("innerWidth"),
        H = await k<number>("innerHeight"),
        one = near.sort(
          (a, b) => Math.hypot(a.x - W / 2, a.y - H / 2) - Math.hypot(b.x - W / 2, b.y - H / 2),
        )[0];
      if (one) {
        const now = (await inReach()).find((s) => Math.hypot(s.x - one.x, s.y - one.y) < 30) ?? one;
        await tap(now.x, now.y);
        await until(
          "the raid's page from a tap on one at the walls",
          async () => ((await opened()) ?? "").startsWith("plcrd:"),
          8000,
        );
        check(
          ((await opened()) ?? "").startsWith("plcrd:"),
          "a tap on one at the walls opens the raid's page",
        );
      } else problems.push(`${view.name}: no one at the walls stood on the screen to tap`);
      if (!((await opened()) ?? "").startsWith("plcrd:") && raidRef)
        await k(`globalThis.causalis.place.inspect(${JSON.stringify(raidRef)})`);
      await until("the raid's page", async () => (await kind()) === "raid", 8000);
      if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
      // (Those who fell lying where they stood, as the blows end.)
      await press('.place-pace[data-pace="3600"]', "an hour a second, till the blows end");
      let lying = 0;
      await until(
        "those who fell lying where they stood",
        async () => (lying = Math.max(lying, (await fights()).lying)) > 0,
        90000,
      );
      await press('.place-pace[data-pace="60"]', "a minute a second, those who fell");
      say(`the fight at the walls: ${lying} lying where they fell`);
      check(lying > 0, `those who fell lying where they stood (${lying})`);
      await look("25f-walls-fallen", "those who fell at the walls, lying");
      // (Over: who fell, each where they stood; the young let go of; the squads' page from it, and Back.)
      await press('.place-pace[data-pace="600"]', "ten minutes a second, till the raid is over");
      await until(
        "the fight at the walls over, who fell told",
        async () => (await shown(".place-raid-fallen")) > 0,
        60000,
      );
      await press('.place-pace[data-pace="60"]', "the minute-a-second pace, the raid over");
      if (phone) await k('globalThis.causalis.place.inspectHeight("full")');
      await page.waitForTimeout(800);
      const after = await text(".place-insp-body");
      say(`after the walls: ${after.slice(0, 400)}`);
      check(
        (await shown(".place-raid-fallen")) === 2,
        `who fell, two as the raid was brought, each told (${await shown(".place-raid-fallen")})`,
      );
      check(/Fell /.test(after), "each who fell, where they stood");
      check((await pressed(indoorsKey)) !== "true", "the young let go of once it is over");
      await keys("the raid's page, the fight over");
      await look("25g-walls-over", "the raid's page once the fight at the walls is over");
      await press(".place-raid-squadskey", "🛡️ The town's squads ▸, from the raid's page");
      await until("the squads from the raid", async () => (await kind()) === "squads", 8000);
      check((await kind()) === "squads", "the squads' page from the raid's");
      await press(".place-insp-back", "‹ Back to the raid's page");
      await until("the raid's page again", async () => (await kind()) === "raid", 8000);
      check((await kind()) === "raid", "Back from the squads comes to the raid's page");
      // (Stood down.)
      if ((await pressed(armsKey)) === "true" && (await shown(`${armsKey}:not([disabled])`)) > 0)
        await press(armsKey, "Stand down, from the raid's page");
    } else say("town to town is not lived here: no raiders brought to the walls");
    // (Stood down and let go of whatever came of it, the town as it was for what follows.)
    await k(`globalThis.causalis.place.order("place.respond", { what: "muster", on: false })`);
    await k(`globalThis.causalis.place.order("place.keep", { who: "young", area: null })`);
    if (phone) await k('globalThis.causalis.place.inspectHeight("peek")');
    await k("globalThis.causalis.place.inspect(null)");
    await press(`.place-pace[data-pace="${paceWas}"]`, "the pace as it was, after the walls");
    await k("globalThis.causalis.place.inspect(null)");
  }

  // The people bar's pins in the town's People sheet (asked 2026-11-26: "people i have pinned from that town should be in
  // the people tab"): one of its people pinned on the bar and one pinned who is no one of it; the Pinned chip first,
  // the one of it first in All, marked, followed in full; the other greyed under the chip; each let go of by its key.
  {
    const row = await k<{ ref: string; name: string; id: number } | null>(
      `globalThis.causalis.client.query({ type: "place.people", args: { ref: ${JSON.stringify(town.ref)}, occ: null } }).then((s) => { const r = s?.rows.find((x) => !x.ref.startsWith("plc:")) ?? s?.rows[3]; return r ? { ref: r.ref, name: r.name, id: r.id } : null; })`,
    );
    // (One who is elsewhere: the first the people bar puts before the world as a whole, of no town.)
    const far = await k<{ ref: string; name: string } | null>(
      `globalThis.causalis.client.query({ type: "people.bar", args: { cell: null, town: null, pins: [], followed: [] } }).then((r) => { const x = r?.people.find((y) => !y.gone && !y.ref.startsWith("plc:")); return x ? { ref: x.ref, name: x.name } : null; })`,
    );
    if (row && far) {
      await k(
        `(() => { const b = globalThis.causalis.barPins; for (const x of [...b.all]) b.off(x.ref); b.toggle(${JSON.stringify(row.ref)}, ${JSON.stringify(row.name)}); b.toggle(${JSON.stringify(far.ref)}, ${JSON.stringify(far.name)}); })()`,
      );
      await page.waitForTimeout(1200);
      await press('.place-tab[data-tab="people"]', "the People tab, two pinned");
      await page.waitForTimeout(1500);
      const ref = JSON.stringify(row.ref),
        fake = JSON.stringify(far.ref),
        chip = await text(".place-chip-pinned"),
        here = await k<number>(
          `globalThis.causalis.client.query({ type: "place.people", args: { ref: ${JSON.stringify(town.ref)}, occ: 102, pins: globalThis.causalis.barPins.all.map((x) => x.ref) } }).then((s) => s?.pinned ?? -1)`,
        ),
        bar = await k<number>("globalThis.causalis.barPins.all.length");
      say(
        `pinned: chip "${chip}", ${here} of its people pinned, ${bar} on the bar; first row "${(await text(".place-person-row")).slice(0, 60)}"`,
      );
      check(
        chip.endsWith(` ${here + 1}`),
        `the Pinned chip counts its pinned and the one elsewhere (${chip}; ${here} + 1)`,
      );
      check(
        await k<boolean>(
          `document.querySelector(".place-person-row")?.classList.contains("pinned") ?? false`,
        ),
        "the pinned first in All, marked",
      );
      await press(".place-chip-pinned", "📌 Pinned");
      await page.waitForTimeout(1500);
      check(
        await k<boolean>(
          `!!document.querySelector(\`.place-person[data-ref=\${JSON.stringify(${ref})}] .place-person-row.pinned\`)`,
        ),
        "under the chip: the one of it pinned on the bar",
      );
      check(
        (await shown(".place-away-row")) === 1 &&
          (await text(".place-away-row")).includes(far.name),
        `under the chip: the one elsewhere, greyed, with where they are (${await text(".place-away")})`,
      );
      await look("23-pinned", "the pinned, here and elsewhere");
      const tier = await k<string>(
        `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${JSON.stringify(town.ref)}, of: ${JSON.stringify(`plc:${town.ref}:${row.id}`)} } }).then((x) => (x?.tier ? \`\${x.tier.pinned ? "pinned: " : ""}\${x.tier.words}\` : ""))`,
      );
      say(`the one pinned, as its tier reads: ${tier}`);
      check(/^pinned: .*full/i.test(tier), `the one pinned is followed in full, by word (${tier})`);
      await press(`.place-person[data-ref=${fake}] .place-row-unpin`, "📌✕ the one elsewhere");
      await page.waitForTimeout(1500);
      check((await shown(".place-away-row")) === 0, "the one elsewhere let go of");
      await press(`.place-person[data-ref=${ref}] .place-row-unpin`, "📌✕ the one of it");
      await page.waitForTimeout(1500);
      check(
        !(await k<boolean>(
          `globalThis.causalis.barPins.has(${ref}) || globalThis.causalis.barPins.has(${fake})`,
        )),
        "both off the people bar",
      );
      check(
        !(await k<boolean>(
          `!!document.querySelector(\`.place-person[data-ref=\${JSON.stringify(${ref})}]\`)`,
        )),
        "the one of it no longer under the chip",
      );
      await k(
        `[...document.querySelectorAll(".place-chip")].find((b) => /^All/.test(b.textContent ?? ""))?.click()`,
      );
      await page.waitForTimeout(600);
      await press(".place-sheet-shut", "the sheet's close");
    } else say("no one of it, or no one elsewhere, to pin");
  }

  // People at scale (U5): a name typed narrows the rows and the box stays put with its focus; a column's key orders
  // them and says so, and again the other way; the pages move and count; a grouping shows its heads with their counts;
  // a ready narrowing holds as many as its chip says; many picked are given one order (a draft, then stood down), each
  // as their own, and the sheet says how many took it; the priorities grid pages and is searched. Every new key a
  // fingertip's, nothing over anything.
  {
    const ref = JSON.stringify(town.ref),
      rows = () =>
        k<{ id: number; name: string }[]>(
          `[...document.querySelectorAll(".place-rows > .place-person")].map((e) => ({ id: Number(e.dataset.id), name: (e.querySelector(".place-row-name")?.textContent ?? "").replace(/^📌 /, "") }))`,
        ),
      plain = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
      settle = async (what: string, ok: () => Promise<boolean>) => {
        await until(what, ok, 8000);
        await page.waitForTimeout(300);
      },
      big = async (selector: string, what: string) => {
        if (!phone) return;
        const small = await k<string[]>(
          `[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 43.5 || r.height < 43.5); }).map((e) => e.className + " " + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height))`,
        );
        check(
          small.length === 0,
          `${what}: every key a fingertip's (${small.slice(0, 3).join("; ")})`,
        );
      };
    await press('.place-tab[data-tab="people"]', "the People tab, at scale");
    await settle("the People sheet's rows", async () => (await rows()).length > 0);
    const all = await k<{ all: number; most: number }>(
      `globalThis.causalis.client.query({ type: "place.people", args: { ref: ${ref}, occ: null } }).then((s) => ({ all: s?.all ?? 0, most: s?.most ?? 60 }))`,
    );
    const before = await rows();
    say(`people at scale: ${all.all} in all, ${before.length} on the first page`);
    check(
      before.length === Math.min(all.all, all.most),
      `a page holds ${all.most} at most (${before.length} of ${all.all})`,
    );
    await big(
      ".place-people-find input, .place-pick-key, .place-sort, .place-pager button, .place-group-key, .place-only-chip",
      "the People sheet's tools",
    );
    // (A name typed: only those whose name holds it, the box where it was, still with the finger's focus.)
    const sought = plain(
      (before[Math.min(2, before.length - 1)]?.name ?? "a").split(" ")[0]!.slice(0, 3),
    );
    const boxAt = await box(".place-people-find input");
    await page.locator(".place-people-find input").click();
    await page.keyboard.type(sought, { delay: 60 });
    await settle(`the rows narrowed to "${sought}"`, async () => {
      const now = await rows();
      return now.length > 0 && now.every((r) => plain(r.name).includes(sought));
    });
    const narrowed = await rows(),
      boxNow = await box(".place-people-find input");
    say(`"${sought}": ${narrowed.length} rows, "${await text(".place-pager .place-page-words")}"`);
    check(
      narrowed.length > 0 &&
        narrowed.length <= before.length &&
        narrowed.every((r) => plain(r.name).includes(sought)),
      `a name typed narrows the rows to those it names (${narrowed.length} of ${all.all})`,
    );
    check(
      !!boxAt && !!boxNow && Math.abs(boxAt.y - boxNow.y) < 2,
      `the name box does not move as it is typed in (${boxAt?.y} to ${boxNow?.y})`,
    );
    check(
      await k<boolean>(
        `document.activeElement === document.querySelector(".place-people-find input")`,
      ),
      "the name box keeps its focus as the rows are drawn again",
    );
    await look("24-people-found", "the People sheet, a name sought");
    await page.locator(".place-people-find input").fill("");
    await page.keyboard.press("Enter");
    await k(`document.activeElement?.blur()`);
    await settle("all the rows again", async () => (await rows()).length === before.length);
    // (By name, A to Z, its key saying so; again, Z to A.)
    await press('.place-sort[data-sort="name"]', "the Name column's key");
    await settle("the rows by name", async () =>
      /▲/.test(await text('.place-sort[data-sort="name"]')),
    );
    const az = (await rows()).map((r) => plain(r.name)),
      head = await k<{ words: string; sort: string | null; on: boolean }>(
        `(() => { const b = document.querySelector('.place-sort[data-sort="name"]'); return { words: b?.textContent ?? "", sort: b?.getAttribute("aria-sort") ?? null, on: !!b?.classList.contains("on") }; })()`,
      );
    check(
      az.length > 1 && az.every((x, i) => i === 0 || az[i - 1]! <= x),
      `ordered by name, A to Z (${az.slice(0, 3).join(", ")} …)`,
    );
    check(
      head.on && /▲/.test(head.words) && head.sort === "ascending",
      `the Name key shows the order: "${head.words}", ${head.sort}`,
    );
    await press('.place-sort[data-sort="name"]', "the Name column's key again");
    await settle("the rows by name, the other way", async () =>
      /▼/.test(await text('.place-sort[data-sort="name"]')),
    );
    const za = (await rows()).map((r) => plain(r.name));
    check(
      za.length > 1 && za.every((x, i) => i === 0 || za[i - 1]! >= x) && za[0] !== az[0],
      `again: Z to A, its key "${await text('.place-sort[data-sort="name"]')}"`,
    );
    await look("25-people-sorted", "the People sheet ordered by name");
    await press('.place-sort[data-sort="eye"]', "the Urgent column's key");
    await settle("the rows by what wants the eye", async () =>
      /▼/.test(await text('.place-sort[data-sort="eye"]')),
    );
    // (The pages: the next one where the first ended, counted; and back.)
    if (all.all > all.most) {
      const firstIds = (await rows()).map((r) => r.id);
      await press(".place-pager .place-page-next", "Next ›");
      await settle("the second page", async () =>
        (await text(".place-pager .place-page-words")).startsWith(`${all.most + 1}–`),
      );
      const words = await text(".place-pager .place-page-words"),
        second = (await rows()).map((r) => r.id);
      check(
        words === `${all.most + 1}–${Math.min(all.all, 2 * all.most)} of ${all.all}` &&
          second.length > 0 &&
          second.every((id) => !firstIds.includes(id)),
        `Next shows the next ${all.most}, counted: "${words}"`,
      );
      await look("26-people-page", "the People sheet's second page");
      await press(".place-pager .place-page-prev", "‹ Prev");
      await settle("the first page again", async () =>
        (await text(".place-pager .place-page-words")).startsWith("1–"),
      );
      check(
        (await text(".place-pager .place-page-words")) === `1–${all.most} of ${all.all}`,
        `Prev comes back to the first: "${await text(".place-pager .place-page-words")}"`,
      );
    } else
      check(
        (await text(".place-pager .place-page-words")) === `${all.all} people`,
        `one page: "${await text(".place-pager .place-page-words")}"`,
      );
    // (Grouped by household: a head over each household's rows, with how many are in it.)
    await press(".place-group-key", "Group ▾");
    await press('.place-group-chip[data-group="house"]', "Group: Household");
    await settle("the households' heads", async () => (await shown(".place-group-head")) > 0);
    const heads = await k<string[]>(
      `[...document.querySelectorAll(".place-group-head")].map((e) => e.textContent ?? "")`,
    );
    say(`grouped by household: ${heads.length} heads, ${heads.slice(0, 3).join(" | ")}`);
    check(
      heads.length > 0 && heads.every((h) => /household\d+ (person|people)$/.test(h)),
      `grouped by household: a head each, with its count (${heads[0]})`,
    );
    await look("27-people-grouped", "the People sheet grouped by household");
    await press(".place-group-key", "Group ▾ again");
    await press('.place-group-chip[data-group="none"]', "Group: None");
    await settle("no heads", async () => (await shown(".place-group-head")) === 0);
    // (A ready narrowing: as many as its chip says, its chip marked.)
    {
      const chip = await k<{ only: string; n: number } | null>(
        `(() => { const b = document.querySelector(".place-only-chip"); if (!b) return null; const m = /(\\d+)$/.exec(b.textContent ?? ""); return { only: b.dataset.only ?? "", n: m ? Number(m[1]) : -1 }; })()`,
      );
      if (chip) {
        await press(`.place-only-chip[data-only="${chip.only}"]`, `the ${chip.only} chip`);
        await settle(
          `only the ${chip.only}`,
          async () =>
            await k<boolean>(
              `!!document.querySelector('.place-only-chip[data-only="${chip.only}"].on')`,
            ),
        );
        const words = await text(".place-pager .place-page-words");
        check(
          words === `${chip.n} ${chip.n === 1 ? "person" : "people"}` ||
            words.endsWith(` of ${chip.n}`),
          `the ${chip.only} chip shows as many as it counts (${chip.n}: "${words}")`,
        );
        await press(`.place-only-chip[data-only="${chip.only}"]`, `the ${chip.only} chip, again`);
        await settle("everyone again", async () => (await shown(".place-only-chip.on")) === 0);
      } else say("no ready narrowing holds anyone now");
    }
    // (Pick many: all of this page picked, drafted at once, the sheet saying how many took it; then stood down.)
    await press(".place-pick-key", "Pick many");
    await settle("the pick keys", async () => (await shown(".place-pick-one")) > 0);
    await press(".place-pick-all", "Pick all on this page");
    const picked = await k<number>(
      `Number(/^(\\d+)/.exec(document.querySelector(".place-pick-count")?.textContent ?? "")?.[1] ?? -1)`,
    );
    check(
      picked === Math.min(all.all, all.most),
      `all on the page picked, and counted: "${await text(".place-pick-count")}"`,
    );
    await big(".place-pick-bar button, .place-pick-one", "picking many");
    await look("28-people-picked", "the People sheet, many picked");
    await press('.place-pick-order[data-order="draft"]', "⚔️ Draft, for all picked");
    await settle("what the draft came to", async () =>
      /^Drafted \d+ of \d+/.test(await text(".place-pick-said")),
    );
    // (The sheet read again after it, so each picked is known drafted before they are stood down.)
    await page.waitForTimeout(1500);
    const said = await text(".place-pick-said"),
      took = Number(/^Drafted (\d+) of (\d+)/.exec(said)?.[1] ?? -1),
      of = Number(/^Drafted (\d+) of (\d+)/.exec(said)?.[2] ?? -1),
      drafted = () =>
        k<number>(
          `globalThis.causalis.client.query({ type: "place.people", args: { ref: ${ref}, occ: null, only: "arms" } }).then((s) => s ? s.rows.filter((r) => r.drafted).length + (s.all > s.rows.length ? 1e6 : 0) : -1)`,
        );
    say(`the draft: "${said}"`);
    check(of === picked, `the draft says it was given to all ${picked} picked (${of})`);
    const byName = await drafted();
    check(
      took > 0 && byName === took,
      `each drafted by their own order: ${took} said, ${byName} drafted by name`,
    );
    await look("29-people-drafted", "many drafted at once, and said");
    check(
      (await lessonsDone()).includes("draft"),
      "the lesson of the draft ticked off by drafting",
    );
    await press('.place-pick-order[data-order="undraft"]', "Stand down, for all picked");
    await settle("what standing down came to", async () =>
      /^Stood \d+ of \d+ down/.test(await text(".place-pick-said")),
    );
    check((await drafted()) === 0, `all stood down again: "${await text(".place-pick-said")}"`);
    await press(".place-pick-clear", "Clear");
    check(/^0 picked/.test(await text(".place-pick-count")), "Clear lets all go");
    await press(".place-pick-key", "Done picking");
    check((await shown(".place-pick-one")) === 0, "done picking: the rows open pages again");
    await press(".place-sheet-shut", "the sheet's close");
    // (The priorities grid a page at a time, and searched by name.)
    await press('.place-tab[data-tab="work"]', "the Work tab, for the grid at scale");
    await until("the Work sheet", async () => !/^…$/.test(await text(".place-sheet-body")));
    await page.evaluate(() =>
      document.querySelector(".place-grid-open")?.scrollIntoView({ block: "center" }),
    );
    await page.waitForTimeout(300);
    if (await box(".place-grid-open")) {
      await press(".place-grid-open", "the priorities grid, at scale");
      await settle("the grid's page line", async () => (await shown(".place-grid-pager")) > 0);
      const g = await k<{ all: number; most: number }>(
        `globalThis.causalis.client.query({ type: "place.work", args: { ref: ${ref} } }).then((s) => ({ all: s?.grid.all ?? 0, most: s?.grid.most ?? 48 }))`,
      );
      const words = await text(".place-grid-pager .place-page-words");
      say(`the grid: ${g.all} in all, "${words}"`);
      if (g.all > g.most) {
        check(words === `1–${g.most} of ${g.all}`, `the grid's first page counted: "${words}"`);
        await press(".place-grid-pager .place-page-next", "the grid's Next ›");
        await settle("the grid's second page", async () =>
          (await text(".place-grid-pager .place-page-words")).startsWith(`${g.most + 1}–`),
        );
        check(
          // (Each row's name, not the row: a row is laid out as its cells alone, display: contents, and has no box of its own.)
          (await shown(
            ".place-grid-rows .place-grid-row:not(.place-grid-head) > .place-grid-name",
          )) === Math.min(g.most, g.all - g.most),
          `the grid's Next shows the rest: "${await text(".place-grid-pager .place-page-words")}"`,
        );
        await press(".place-grid-pager .place-page-prev", "the grid's ‹ Prev");
      } else check(/people?$|person$/.test(words), `the grid on one page: "${words}"`);
      const gridName = plain(
        (
          await text(".place-grid-rows .place-grid-row:not(.place-grid-head) .place-grid-who")
        ).split(" ")[0]!,
      );
      await page.locator(".place-grid-find input").click();
      await page.keyboard.type(gridName.slice(0, 3), { delay: 60 });
      await settle("the grid narrowed by name", async () => {
        const names = await k<string[]>(
          `[...document.querySelectorAll(".place-grid-rows .place-grid-who")].map((e) => e.textContent ?? "")`,
        );
        return names.length > 0 && names.every((x) => plain(x).includes(gridName.slice(0, 3)));
      });
      check(
        await k<boolean>(
          `document.activeElement === document.querySelector(".place-grid-find input")`,
        ),
        "the grid's name box keeps its focus as the grid is drawn again",
      );
      await big(".place-grid-find input, .place-grid-pager button", "the grid's tools");
      await look("30-grid-found", "the priorities grid, a name sought");
      await page.locator(".place-grid-find input").fill("");
      await page.keyboard.press("Enter");
      await k(`document.activeElement?.blur()`);
      await page.waitForTimeout(800);
      await press(".place-grid-open", "the priorities grid, closed again");
    } else say("the Work sheet has no priorities grid");
    await press(".place-sheet-shut", "the sheet's close");
  }

  // Hours and the town's own work (U10): the priorities grid's Healing and Cooking columns marked ⌂ with their key line,
  // a Cooking key tapped taking it on; one of the grid opened, Make healer on their Work tab and their page then saying
  // they are the healer; their hours painted by a tap and by a finger drawn across, their words and their day showing
  // them, Clear their hours there; each in the ledger in words; and hours given to many from Pick many. Every key a
  // fingertip's, each hour 44 px tall at the least, nothing over anything.
  {
    const ref = JSON.stringify(town.ref),
      settle = async (what: string, ok: () => Promise<boolean>) => {
        await until(what, ok, 8000);
        await page.waitForTimeout(300);
      },
      big = async (selector: string, what: string) => {
        if (!phone) return;
        const small = await k<string[]>(
          `[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 43.5 || r.height < 43.5); }).map((e) => e.className + " " + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height))`,
        );
        check(
          small.length === 0,
          `${what}: every key a fingertip's (${small.slice(0, 3).join("; ")})`,
        );
      },
      ledger = () =>
        k<string[]>(
          `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${ref}, of: "plcp:" + ${ref} } }).then((x) => (x?.orders ?? []).map((o) => o.words))`,
        ),
      inspKind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""');
    await press('.place-tab[data-tab="work"]', "the Work tab, for the town's own work");
    await until("the Work sheet", async () => !/^…$/.test(await text(".place-sheet-body")));
    await page.evaluate(() =>
      document.querySelector(".place-grid-open")?.scrollIntoView({ block: "center" }),
    );
    await page.waitForTimeout(300);
    if (await box(".place-grid-open")) {
      await press(".place-grid-open", "the priorities grid, for its own columns");
      await settle(
        "the grid's own columns",
        async () => (await shown(".place-grid-key.place-grid-town")) > 0,
      );
      const heads = await k<string[]>(
        `[...document.querySelectorAll(".place-grid-kind.place-grid-town")].map((e) => e.textContent ?? "")`,
      );
      check(
        // (U18 added Training and Teaching.)
        heads.join(" | ") === "Healing ⌂ | Cooking ⌂ | Training ⌂ | Teaching ⌂",
        `the grid's own columns marked ⌂ (${heads.join(" | ")})`,
      );
      check(
        /⌂ Healing and Cooking: the town's own work, in the town only/.test(
          await text(".place-grid-legend-town"),
        ),
        `their key line says they are the town's own: "${await text(".place-grid-legend-town")}"`,
      );
      await big(".place-grid-key.place-grid-town", "the grid's own keys");
      // (A Cooking key tapped: as they would, then first. Read off its number as the grid is drawn again.)
      const cook =
        '.place-grid-rows .place-grid-row:not(.place-grid-head) .place-grid-key[data-own="cooking"]';
      check(
        (await text(`${cook} .place-grid-num`)) === "·",
        "a Cooking key unset reads · (as they would)",
      );
      await page.evaluate(
        (sel) =>
          document.querySelector(sel)?.scrollIntoView({ block: "nearest", inline: "center" }),
        cook,
      );
      await press(cook, "a Cooking key of the grid");
      await settle(
        "the Cooking key set first",
        async () => (await text(`${cook} .place-grid-num`)) === "1",
      );
      check((await text(`${cook} .place-grid-num`)) === "1", "a tap sets their cooking first");
      await look("31-grid-own", "the priorities grid, its own columns");
      // (One of the grid opened: their page, Work.)
      await press(
        ".place-grid-rows .place-grid-row:not(.place-grid-head) > .place-grid-name",
        "a name on the grid, for their page",
      );
      await until("their page", async () => (await inspKind()) === "person", 8000);
      await press('.place-insp-tab[data-tab="work"]', "their Work tab, for their hours");
      await settle(
        "their hours on their Work tab",
        async () => (await shown(".place-hours-cell")) === 24,
      );
      check((await shown(".place-hours-cell")) === 24, "a day of 24 hours to paint");
      check(
        (await shown(".place-hours-brush")) === 4,
        "four brushes: Work, Free, Sleep, As they would",
      );
      await big(
        ".place-hours-cell, .place-hours-brush, .place-insp-makehealer, .place-insp-hours-clear",
        "their hours' and Make healer's keys",
      );
      const tall = await k<number[]>(
        `[...document.querySelectorAll(".place-hours-cell")].map((e) => e.getBoundingClientRect().height)`,
      );
      check(
        tall.length === 24 && tall.every((x) => x >= 44),
        `each hour 44 px tall at the least (${Math.round(Math.min(...tall))})`,
      );
      // Make healer.
      if ((await shown(".place-insp-makehealer")) > 0) {
        const can = await k<boolean>(`!document.querySelector(".place-insp-makehealer")?.disabled`);
        if (can) {
          await press(".place-insp-makehealer", "🩺 Make healer");
          await settle(
            "their page saying they are the healer",
            async () => (await shown(".place-insp-healer")) > 0,
          );
          check(
            /the town's healer now/.test(await text(".place-insp-healer")),
            `Make healer: their page says they are the healer ("${await text(".place-insp-healer")}")`,
          );
          check(
            (await ledger()).some((x) => /^Made .+ the town's healer$/.test(x)),
            "Make healer in the ledger",
          );
        } else
          check(
            (await text(".place-insp-healer-words")).length > 20,
            `Make healer greyed, and why said: "${await text(".place-insp-healer-words")}"`,
          );
      } else
        check(
          (await shown(".place-insp-healer")) > 0,
          "they are the healer already, and it says so",
        );
      // Their hours: Sleep tapped at 02:00, then a finger drawn from 03:00 to 06:00.
      await press(".place-hours-brush.hours-s", "the Sleep brush");
      check(
        (await k<string | null>(
          `document.querySelector(".place-hours-brush.hours-s")?.getAttribute("aria-checked") ?? null`,
        )) === "true",
        "the Sleep brush chosen",
      );
      await press('.place-hours-cell[data-hour="2"]', "02:00, painted asleep");
      await settle("02:00 asleep", async () =>
        /Asleep 02:00–03:00/.test(await text(".place-insp-hours-words")),
      );
      check(
        /Asleep 02:00–03:00/.test(await text(".place-insp-hours-words")),
        `a tap paints an hour: "${await text(".place-insp-hours-words")}"`,
      );
      const from = await box('.place-hours-cell[data-hour="3"]'),
        to = await box('.place-hours-cell[data-hour="6"]');
      if (from && to) {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 12 });
        await page.mouse.up();
      }
      await settle("02:00 to 07:00 asleep", async () =>
        /Asleep 02:00–07:00/.test(await text(".place-insp-hours-words")),
      );
      check(
        /Asleep 02:00–07:00/.test(await text(".place-insp-hours-words")),
        `a finger drawn across paints the hours it passes: "${await text(".place-insp-hours-words")}"`,
      );
      check(
        await k<boolean>(
          `[2, 3, 4, 5, 6].every((h) => document.querySelectorAll(".place-insp-day span")[h]?.className === "pday-home")`,
        ),
        "their day shows the hours set asleep at home",
      );
      check(
        (await ledger()).some((x) => /^Set .+'s hours: asleep 02:00–07:00/.test(x)),
        "their hours in the ledger, in words",
      );
      await look("32-person-hours", "a person's hours painted, on their Work tab");
      await press(".place-insp-hours-clear", "Clear their hours");
      await settle("their hours let go", async () =>
        /None set/.test(await text(".place-insp-hours-words")),
      );
      check(
        /None set/.test(await text(".place-insp-hours-words")),
        "Clear their hours lets them go",
      );
      await press(".place-insp-shut", "the inspector's close, after their hours");
    } else say("the Work sheet has no priorities grid");
    // (On a phone the sheet gave way to their page at half the screen: closed only where it is still out.)
    if ((await shown(".place-sheet-shut")) > 0)
      await press(".place-sheet-shut", "the sheet's close");
    // For many: Pick many, all on the page, 🕘 Hours ▾, Free painted at 12:00 and given to all.
    await press('.place-tab[data-tab="people"]', "the People tab, for hours given to many");
    await settle("the People sheet's rows", async () => (await shown(".place-person")) > 0);
    await press(".place-pick-key", "Pick many, for hours");
    await press(".place-pick-all", "Pick all on this page, for hours");
    await press('.place-pick-order[data-order="hours"]', "🕘 Hours ▾, for all picked");
    await settle(
      "the painter for many",
      async () => (await shown(".place-pick-hours-box .place-hours-cell")) === 24,
    );
    await big(
      ".place-pick-hours-box .place-hours-cell, .place-pick-hours-box .place-hours-brush, .place-pick-hours-give, .place-pick-hours-clear, .place-pick-order",
      "hours for many",
    );
    await press(".place-pick-hours-box .place-hours-brush.hours-f", "the Free brush, for many");
    await press(
      '.place-pick-hours-box .place-hours-cell[data-hour="12"]',
      "12:00, painted free for many",
    );
    check(
      (
        await k<string>(
          `document.querySelector('.place-pick-hours-box .place-hours-cell[data-hour="12"]')?.className ?? ""`,
        )
      ).includes("hours-f"),
      "the hour painted for many shows it",
    );
    await look("33-many-hours", "hours painted for many");
    await press(".place-pick-hours-give", "Give these hours to all");
    await settle("the hours given to many", async () =>
      /^Set the hours of \d+ of \d+/.test(await text(".place-pick-said")),
    );
    check(
      /^Set the hours of \d+ of \d+/.test(await text(".place-pick-said")),
      `hours given to many, and said: "${await text(".place-pick-said")}"`,
    );
    check(
      (await ledger()).some((x) => /^Set the hours of \d+ people$/.test(x)),
      "hours given to many in the ledger, one line",
    );
    await look("34-many-hours-given", "hours given to many");
    // (Let go again, so the town goes on as it would.)
    await press('.place-pick-order[data-order="hours"]', "🕘 Hours ▾ again, to clear them");
    await press(".place-pick-hours-clear", "Clear the hours of all");
    await settle("the hours of many let go", async () =>
      /keep the town's day again/.test(await text(".place-pick-said")),
    );
    await press(".place-pick-clear", "Clear, after hours");
    await press(".place-pick-key", "Done picking, after hours");
    await press(".place-sheet-shut", "the sheet's close, after hours");
  }

  // The night: its people still to be told apart.
  await toHour(22, 24, "the town's night");
  await page.waitForTimeout(1500);
  await look("08-night", "the town at night");
  await toHour(10, 12, "the town's morning");

  // Run by its head, then watched, then by hand again.
  await press(".place-mode", "how it is run");
  await look("09-choosing", "the ways shown from the bar");
  check((await shown(".place-welcome")) === 0, "no welcome again: it is shown once");
  await press('.place-mode-choice[data-mode="steward"]', "🏛 Its head runs it");
  await page.waitForTimeout(2500);
  await welcomed("steward", "run by its head");
  await look("10-steward", "the town run by its head");
  // (Its track's lesson of the Log, ticked by opening it; What now? as its head is about to do, and what to take over: U6.)
  {
    await press('.place-tab[data-tab="log"]', "the Log, run by its head");
    await page.waitForTimeout(600);
    check(
      (await lessonsDone()).includes("headlog"),
      "the lesson of what the head did ticked off by the Log",
    );
    await press(".place-sheet-shut", "the sheet's close");
    await press(".place-menu-key", "the menu, for What now?, run by its head");
    await press(".place-menu-now", "💡 What now?, run by its head");
    await until(
      "what now, run by its head",
      async () =>
        (await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""')) ===
        "whatnow",
      8000,
    );
    await page.waitForTimeout(600);
    const said = await text(".place-insp");
    say(`what now, run by its head: ${said.slice(0, 300)}`);
    check(/head/i.test(said), "What now?, run by its head, tells what its head will do");
    await look("10w-steward-whatnow", "what now, run by its head");
    // (A row of the head's opens their desk, U7; Back comes to What now? again.)
    const marked = await k<boolean>(
      `(() => { const t = [...document.querySelectorAll(".place-tip")].find((e) => /^(🏛|✋)/.test(e.querySelector(".place-tip-words")?.textContent ?? "") && e.querySelector(".place-tip-open")); const b = t?.querySelector(".place-tip-open"); if (b) b.classList.add("look-desk-open"); return !!b; })()`,
    );
    if (marked) {
      await press(".look-desk-open", "Open ▸ on a row of the head's in What now?");
      await until(
        "the desk from What now?",
        async () =>
          /^(desk|gate)$/.test(
            await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
          ),
        8000,
      );
      check(
        /^(desk|gate)$/.test(
          await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""'),
        ),
        "a row of the head's in What now? opens their desk (or the gate's page, where it is of the gate)",
      );
      await press(".place-insp-back", "‹ Back to What now?");
      await until(
        "What now? again",
        async () =>
          (await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""')) ===
          "whatnow",
        8000,
      );
      check(
        (await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""')) ===
          "whatnow",
        "Back from the desk comes to What now? again",
      );
    } else say("What now? has no row of the head's with a page to open now");
    await k("globalThis.causalis.place.inspect(null)");
    await page.waitForTimeout(300);
  }
  // The head's desk (U7): among the ways while its head runs the town; its rows each with their number; the head's page
  // from it and their desk from that page, Back each way; a matter taken over listed with Give back, and given back.
  {
    const deskKind = () => k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""');
    await press(".place-mode", "how it is run, for the head's desk");
    check(
      (await shown(".place-mode-desk")) === 1,
      "the head's desk among the ways while its head runs the town",
    );
    await look("10c-steward-ways-desk", "the ways, with the head's desk among them");
    await press(".place-mode-desk", "🏛 The head's desk");
    await until("the head's desk", async () => (await deskKind()) === "desk", 8000);
    await page.waitForTimeout(600);
    const values = await k<string[]>(
      `[...document.querySelectorAll(".place-desk-weigh-value")].map((e) => e.textContent ?? "")`,
    );
    say(`the desk's weights: ${values.join(" | ")}`);
    check(
      values.length >= 7 && values.filter((v) => /\d/.test(v)).length >= 5,
      `the desk's rows show their numbers (${values.length} rows, ${values.filter((v) => /\d/.test(v)).length} with a number)`,
    );
    check(/\d\d:00/.test(await text(".place-desk-when")), "the desk says when their next look is");
    check((await shown(".place-desk-head")) === 1, "the desk says who runs the town, and why them");
    await look("10d-steward-desk", "the head's desk");
    if (phone) {
      await press(".place-insp-handle", "the desk taller");
      await look("10d-steward-desk-taller", "the head's desk, taller");
    }
    await press(".place-desk-head", "the head's name on their desk");
    await until("the head's page", async () => (await deskKind()) === "person", 8000);
    check((await shown(".place-insp-deskkey")) === 1, "the head's page has a key to their desk");
    await look("10e-steward-headpage", "the head's page, with their desk's key");
    await press(".place-insp-deskkey", "Their desk ▸ on the head's page");
    await until("the desk from their page", async () => (await deskKind()) === "desk", 8000);
    check((await deskKind()) === "desk", "the head's page opens their desk");
    await press(".place-insp-back", "‹ Back to the head's page");
    await until("their page again", async () => (await deskKind()) === "person", 8000);
    check((await deskKind()) === "person", "Back from the desk comes to the head's page");
    await press(".place-insp-back", "‹ Back to the desk");
    await until("the desk again", async () => (await deskKind()) === "desk", 8000);
    check((await deskKind()) === "desk", "Back again comes to the desk");
    // (A matter the head set, overruled by an order of yours: the latest of their decisions a single order undoes. At
    // their next look, an hour of the town's clock, they leave it to you, and the desk lists it with Give back.)
    // (The head's decisions given first: one decided and not yet given stands in none of the town's orders, and given
    // after yours it sets again what yours undid, so they leave nothing to you. U7's look: a building opened to the
    // roofless, still waiting to be given while the clock stood.)
    const deskWaiting = () =>
      k<number>(
        `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${JSON.stringify(town.ref)}, of: ${JSON.stringify(`plck:${town.ref}`)} } }).then((x) => (x && x.next ? x.next.waiting.length : -1))`,
      );
    // (The clock run till they are: an order is taken only as the town's clock comes to it, and the head sees it standing
    // only at their next look, an hour on.)
    if ((await deskWaiting()) > 0) {
      await k(`globalThis.causalis.client.setSpeed(3600)`);
      await until("the head's orders given", async () => (await deskWaiting()) === 0, 30000);
      await press('.place-pace[data-pace="0"]', "the pause");
    }
    say(`the head's orders waiting to be given: ${await deskWaiting()}`);
    const last = await k<string[]>(
      `globalThis.causalis.client.query({ type: "place.inspect", args: { ref: ${JSON.stringify(town.ref)}, of: ${JSON.stringify(`plck:${town.ref}`)} } }).then((x) => (x && x.last ? x.last.map((l) => l.words) : []))`,
    );
    const ANSWER: Record<string, string> = {
      "a fire watch": "firebreaks",
      "the sick kept apart": "quarantine",
      "grain put by": "granaries",
    };
    let over: Record<string, unknown> | null = null,
      overType = "";
    for (const w of last) {
      const kept = /^Ordered (a fire watch|the sick kept apart|grain put by) kept/.exec(w),
        gone = /^Let the order for (a fire watch|the sick kept apart|grain put by) go/.exec(w);
      if (kept) [overType, over] = ["place.respond", { what: ANSWER[kept[1]!], on: false }];
      else if (gone) [overType, over] = ["place.respond", { what: ANSWER[gone[1]!], on: true }];
      else if (/^Opened .* to those without a home/.test(w))
        [overType, over] = ["place.shelter", { lot: null }];
      else if (/^Called the town to arms/.test(w))
        [overType, over] = ["place.respond", { what: "muster", on: false }];
      if (over) break;
    }
    if (!over)
      say("the head has set nothing yet that one order of yours undoes: Give back not pressed");
    else {
      const before = await shown(".place-desk-giveback");
      say(`taken over: ${overType} ${JSON.stringify(over)} (${before} given back keys before)`);
      await k(
        `globalThis.causalis.client.command(${JSON.stringify(overType)}, ${JSON.stringify({ town: town.ref, ...over })})`,
      );
      await k(`globalThis.causalis.client.setSpeed(3600)`);
      await until(
        "the head leaves it to you, on their desk",
        async () => (await shown(".place-desk-giveback")) > before,
        30000,
      );
      await press('.place-pace[data-pace="0"]', "the pause");
      const listed = await shown(".place-desk-giveback");
      check(
        listed > before,
        `a matter taken over is listed on the desk with Give back (${listed})`,
      );
      await look("10f-steward-desk-yours", "the desk, with a matter taken over");
      await press(".place-desk-giveback", "Give back");
      await until("given back", async () => (await shown(".place-desk-giveback")) < listed, 8000);
      check((await shown(".place-desk-giveback")) < listed, "Give back returns it to the head");
      check(
        /takes up .* again/i.test(await text(".place-insp")),
        "and their desk tells that they take it up again",
      );
      await look("10g-steward-desk-givenback", "the desk, the matter given back");
    }
    await k("globalThis.causalis.place.inspect(null)");
    await page.waitForTimeout(300);
  }
  await press(".place-mode", "how it is run");
  await press('.place-mode-choice[data-mode="watch"]', "👁 Watch it");
  await page.waitForTimeout(3000);
  await welcomed("watch", "watched");
  await look("11-watch", "the town watched");
  // (What now?, watched: only what is worth seeing, each with a Go to or a page, and no sheet where orders are given: U6.)
  {
    await press(".place-menu-key", "the menu, for What now?, watched");
    await press(".place-menu-now", "💡 What now?, watched");
    await until(
      "what now, watched",
      async () =>
        (await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""')) ===
        "whatnow",
      8000,
    );
    await page.waitForTimeout(600);
    const tips = await shown(".place-tip");
    say(`what now, watched: ${(await text(".place-insp")).slice(0, 300)}`);
    check(
      tips >= 1 && (await shown(".place-tip-sheet")) === 0,
      "What now?, watched, gives no orders",
    );
    check(
      (await shown(".place-tip-go")) + (await shown(".place-tip-open")) >= tips,
      "What now?, watched, each a thing to go and look at",
    );
    check(
      /no orders/.test(await text(".place-insp")),
      "What now?, watched, says it gives no orders",
    );
    await look("11w-watch-whatnow", "what now, watched");
    await k("globalThis.causalis.place.inspect(null)");
    await page.waitForTimeout(300);
  }
  // (Watched: one of its people tapped, the eye goes with them; Back lets it go and closes.)
  {
    const one = await k<{ x: number; y: number } | null>(
      `(() => { const c = globalThis.causalis, n = c.planNow().people.length, W = innerWidth, H = innerHeight; for (let i = 0; i < n; i++) { const p = c.personOnScreen(i); if (p && p.x > 8 && p.x < W - 8 && p.y > H * 0.15 && p.y < H * 0.6 && (() => { const e = document.elementFromPoint(p.x, p.y); return e?.tagName === "CANVAS" && !e.closest(".place-insp, .place-sheet, .place-hud"); })()) return { x: p.x, y: p.y }; } return null; })()`,
    );
    if (one) {
      await k("globalThis.causalis.place.inspect(null)");
      await tap(one.x, one.y);
      await until(
        "one watched inspected",
        async () => /^plc/.test((await inspected()).ref ?? ""),
        8000,
      );
      await page.waitForTimeout(800);
      check(
        (await k<{ following: boolean }>("globalThis.causalis.place.state()")).following,
        "watched: the eye goes with the one tapped",
      );
      check(
        (await lessonsDone()).includes("watchwith"),
        "the lesson of going with someone ticked off by tapping them, watched",
      );
      await look("11b-watch-with", "the town watched, the eye with one of its people");
      await press(".place-insp-back", "‹ Back, watched");
      await page.waitForTimeout(800);
      const s = await k<{ following: boolean; inspected: { ref: string | null } }>(
        "globalThis.causalis.place.state()",
      );
      check(!s.following, "watched: Back lets the eye go");
      check(s.inspected.ref === null, `watched: Back from the first closes (${s.inspected.ref})`);
    } else say("watched: no one on the screen to tap");
  }
  // Watch with a story (U8).
  {
    const watchingNow = () =>
        k<{ kind: string | null; why: string | null; id: number | null } | null>(
          "globalThis.causalis.place.state().watching",
        ),
      line = () =>
        k<{ title: string; words: string } | null>("globalThis.causalis.place.state().captioned");
    // (The follow keys: each sends the eye to the one of its kind's most telling story now, the line saying why; Next
    // goes on within the kind; tapped again, let go.)
    check((await shown(".place-follow-chip")) === 4, "the four follow keys on the watch bar");
    let followed = 0;
    for (const kind of ["drama", "love", "family", "work"]) {
      await press(`.place-follow-chip[data-kind="${kind}"]`, `the follow key for ${kind}`);
      let got = false;
      for (let n = 0; n < 50 && !got; n++) {
        await page.waitForTimeout(100);
        const w = await watchingNow(),
          c = await line();
        got = !!w?.why && w.kind === kind && /^Following /.test(c?.title ?? "");
      }
      check(
        (await shown(`.place-follow-chip.on[data-kind="${kind}"]`)) === 1,
        `the follow key for ${kind} lit while it is followed`,
      );
      const c = await line();
      say(`followed for ${kind}: ${c ? `${c.title}: ${c.words}` : "nothing"}`);
      if (got) {
        followed++;
        check(
          (c?.words ?? "").length > 10,
          `${kind}: the line says why the eye is with them (${c?.words})`,
        );
        check((await state()).ran === "watch", `${kind}: still watched, no order given`);
        check(
          (await k<{ following: boolean }>("globalThis.causalis.place.state()")).following,
          `${kind}: the eye goes with them`,
        );
        if (followed === 1) {
          await look(`11f-follow-${kind}`, `a follow key, ${kind}`);
          check(
            (await lessonsDone()).includes("watchfollow"),
            "the lesson of the follow keys ticked off by pressing one",
          );
          await press(".place-watch-next", `⏭ Next, following ${kind}`);
          await page.waitForTimeout(1200);
          const w = await watchingNow();
          check(w?.kind === kind, `Next goes on within ${kind} (${w?.kind})`);
        }
      } else
        check(
          /^No story of /.test((await line())?.words ?? ""),
          `${kind}: none of it now, and the line says so`,
        );
      await press(`.place-follow-chip[data-kind="${kind}"]`, `the follow key for ${kind}, again`);
      await page.waitForTimeout(300);
      check((await shown(".place-follow-chip.on")) === 0, `${kind} let go`);
    }
    check(followed >= 1, `at least one kind of story to follow in the town (${followed} of 4)`);
    // (The quiet nights hurried, chosen in the menu: off unless chosen; at night, nothing out of the way happening, the
    // clock says "Night, hurried".)
    await toHour(22, 23, "the town's night, watched");
    await press(".place-menu-key", "the menu, for the quiet nights");
    check(
      /off/.test(await text(".place-menu-hurry")),
      "the quiet nights are not hurried unless chosen",
    );
    await press(".place-menu-hurry", "🌙 Hurry quiet nights");
    check(/on/.test(await text(".place-menu-hurry")), "the quiet nights to be hurried, chosen");
    await press(".place-menu-key", "the menu put away");
    await press('.place-pace[data-pace="600"]', "ten minutes a second, at night");
    if (
      await until(
        "the quiet night hurried",
        async () => (await shown(".place-air.hurried")) === 1,
        60000,
      )
    ) {
      check(
        /Night, hurried/.test(await text(".place-air")),
        `the clock says it is hurried (${await text(".place-air")})`,
      );
      await look("11h-hurried", "a quiet night hurried");
    }
    await press(".place-menu-key", "the menu, to let the quiet nights be");
    await press(".place-menu-hurry", "🌙 Hurry quiet nights, off");
    await press(".place-menu-key", "the menu put away again");
    await page.waitForTimeout(800);
    check(
      (await shown(".place-air.hurried")) === 0,
      "the clock no longer hurried once it is let be",
    );
    // (At the day's turn, the chronicle's card: yesterday's most telling, each with Go to and the person's page.)
    await press('.place-pace[data-pace="3600"]', "an hour a second, to midnight");
    if (
      await until(
        "the chronicle's card at the day's turn",
        async () => (await shown(".place-chron")) === 1,
        60000,
      )
    ) {
      await press('.place-pace[data-pace="0"]', "the pause, at the chronicle");
      const title = await text(".place-chron-title");
      say(`the chronicle's card: ${(await text(".place-chron")).slice(0, 300)}`);
      check(/^📰 Yesterday in /.test(title), `the card is yesterday's (${title})`);
      check(
        (await shown(".place-chron-beat")) <= 5 &&
          ((await shown(".place-chron-beat")) > 0 || /quiet day/.test(await text(".place-chron"))),
        "three to five of the day told, or that it was quiet",
      );
      await look("11c-chronicle-card", "the chronicle's card at a day's turn");
      if ((await shown(".place-chron-go")) > 0) {
        // (A beat of one gone from the town, dead or left, goes to where it befell: their household's home.)
        const goes = await k<string>('document.querySelector(".place-chron-go")?.dataset.go ?? ""'),
          eyeBefore = await eye();
        await press(".place-chron-go", "🎯 Go to, on the chronicle's card");
        await page.waitForTimeout(800);
        if (goes === "where") {
          const now = await eye();
          check(
            !!now && !!eyeBefore && Math.hypot(now[0] - eyeBefore[0], now[1] - eyeBefore[1]) > 0.05,
            "the card's Go to sends the eye where it befell, of one gone from the town",
          );
        } else
          check(
            (await k<{ following: boolean }>("globalThis.causalis.place.state()")).following,
            "the card's Go to sends the eye with whom it befell",
          );
      }
      await press(".place-chron-all", "📜 All days, on the card");
      await until(
        "the chronicle's page",
        async () =>
          (await k<string>('document.querySelector(".place-insp")?.dataset.kind ?? ""')) ===
          "chronicle",
        8000,
      );
      await page.waitForTimeout(600);
      if (phone)
        check((await shown(".place-chron")) === 0, "the card away under the page, on a phone");
      const first = (await inspected()).ref;
      await look("11j-chronicle-page", "the chronicle's page");
      if ((await shown(".place-chron-before:not([disabled])")) > 0) {
        await press(".place-chron-before", "‹ Day before");
        await until(
          "the day before",
          async () =>
            /\|\d+$/.test((await inspected()).ref ?? "") && (await inspected()).ref !== first,
          8000,
        );
        await press(".place-insp-back", "‹ Back, from the day before");
        await until("back to the day", async () => (await inspected()).ref === first, 8000);
        check((await inspected()).ref === first, "Back comes to the day the page was opened at");
      } else say("no day before kept");
      await k("globalThis.causalis.place.inspect(null)");
      await page.waitForTimeout(400);
      check((await shown(".place-chron")) === 1, "the card again, the page closed");
      await press(".place-chron-shut", "× Put away, the chronicle's card");
      check((await shown(".place-chron")) === 0, "the chronicle's card put away");
      await look("11k-chronicle-away", "the chronicle put away");
    }
  }
  await press(".place-mode", "how it is run");
  await press('.place-mode-choice[data-mode="hand"]', "✋ Run it");
  await page.waitForTimeout(800);
  check((await shown(".place-guide-welcome")) === 0, "by hand again: its welcome is shown once");
  await press(".place-menu-key", "≡, for the guide again");
  await press(".place-menu-again", "🧭 Show the guide again");
  await page.waitForTimeout(400);
  check(
    (await shown('.place-guide-welcome[data-way="hand"]')) === 1,
    "Show the guide again brings the welcome back",
  );
  await look("11g-guide-again", "the guide shown again");
  await press(".place-guide-welcome-ok", "Got it, the guide shown again");

  // Left: the god game's chrome back.
  await press(".place-leave", "◂ Leave");
  await until("the town left", async () => !(await state()).on);
  await page.waitForTimeout(800);
  check((await shown(".place-bar")) === 0, "the mode's bar is away");
  // What befell it while it was run, told as the god game's chrome comes back (O1).
  {
    const told = await page
      .waitForSelector(".ran-note:not([hidden])", { timeout: 4000 })
      .then(() => true)
      .catch(() => false);
    say(`the note on leaving: ${told ? (await text(".ran-note")).slice(0, 200) : "none"}`);
    if (told) await look("12-left-note", "what befell it, told on leaving");
  }
  check(
    errors.length === 0,
    `no errors on the page (${errors.slice(0, 2).join(" | ").slice(0, 300)})`,
  );
  await context.close();
}
await browser.close();
await server.close();
console.log(
  problems.length
    ? `FAILED: ${problems.length}\n${problems.map((p) => `  - ${p}`).join("\n")}`
    : "all as it should be",
);
process.exit(problems.length ? 1 : 0);
