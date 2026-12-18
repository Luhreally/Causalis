// The wild about a town entered, looked at (town mode): on a save given, at a phone's size, the town gone to and entered,
// its wild beasts found on the screen, one tapped and its card read, the Wild list opened and gone Back from. Stills into
// --shots. Served from the sources (vite's own server, a port of its own), so no build is needed.
//   node tools/place-wild-look.ts --save file.save [--webkit] [--shots dir] [--town ref] [--people 400] [--port 5273]
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { createServer } from "vite";
import { chromium, webkit, type Page } from "playwright";
import { loadWorld, rulesetId, seedFromText, type Ref } from "../src/kernel/index.ts";
import { EARTH } from "../src/host/planet.ts";
import { populationContext, wildsOf } from "../src/sim/index.ts";
import { herdPass } from "../src/host/inspect/herds.ts";
import { herdPassAt } from "../src/view/index.ts";
import { livingIn } from "../src/gen/index.ts";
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
  port = Number(arg("--port") ?? 5273);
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
  town = townRef
    ? ctx.settlements.get(townRef as Ref)!
    : ctx.settlements
        .all()
        .filter((s) => ctx.settlements.held(s.ref))
        // (A town whose land has both what hunts and what is hunted.)
        .filter((s) => {
          const w = wildsOf(ctx, s.cell),
            live = livingIn(ctx.generated.life, s.cell).filter(
              (x) => !w.lost.includes(x.index) && x.body !== null,
            );
          return (
            herdPassAt(herdPass(world, s.cell), ((world.now / 86400) % 365) / 365) !== null &&
            w.hunters > 0.3 &&
            live.some((x) => x.niche === "hunter") &&
            live.some((x) => x.niche === "grazer")
          );
        })
        .reduce((a, b) =>
          Math.abs(b.population - people) < Math.abs(a.population - people) ? b : a,
        );
if (!town) throw new Error(`no town ${townRef} in this save`);
console.log(
  `a town entered: ${town.name} (${town.ref}), ${town.population} people, year ${Math.floor(world.now / 31_536_000)}`,
);

const root = fileURLToPath(new URL("..", import.meta.url)),
  server = await createServer({ root, logLevel: "silent", server: { port, strictPort: true, hmr: false, watch: null } });
await server.listen();
const base = `http://localhost:${port}/`,
  browser = argv.includes("--webkit") ? await webkit.launch() : await chromium.launch({
    args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"],
  });
const context = await browser.newContext({
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  }),
  page: Page = await context.newPage(),
  errors: string[] = [];
page.setDefaultTimeout(120000);
page.on("pageerror", (e) => errors.push(`${e.message}\n${e.stack ?? ""}`));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const k = <T>(code: string): Promise<T> => page.evaluate(code) as Promise<T>,
  until = async (what: string, ok: () => Promise<boolean>, ms = 60000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ok().catch(() => false)) return true;
      await page.waitForTimeout(150);
    }
    problems.push(`${what} did not come`);
    say(`NOT ${what}`);
    return false;
  },
  shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
  },
  box = (selector: string) =>
    k<{ x: number; y: number; w: number; h: number } | null>(
      `(() => { for (const e of document.querySelectorAll(${JSON.stringify(selector)})) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; } return null; })()`,
    ),
  press = async (selector: string, what: string): Promise<boolean> => {
    const at = await box(selector);
    check(!!at, `${what} is there to press`);
    if (!at) return false;
    const met = await k<string | null>(
      `(() => { for (const e of document.querySelectorAll(${JSON.stringify(selector)})) { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) continue; const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t && (t === e || e.contains(t)) ? null : (t ? t.tagName + "." + t.className : "nothing"); } return null; })()`,
    );
    check(met === null, `${what} is what a finger there meets (${met ?? ""})`);
    await page.touchscreen.tap(at.x, at.y);
    await page.waitForTimeout(450);
    return true;
  },
  READ = hudRead([], 1),
  flyTo = (to: { x: number; z: number }, distance: number, pitch = -42) =>
    k(
      `globalThis.causalis.rig.flyTo({ target: { x: ${to.x * 0.1}, y: 0.3, z: ${to.z * 0.1} }, distance: ${distance}, pitch: ${pitch} }, 0.01)`,
    ),
  shown = (selector: string) =>
    k<number>(
      `[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length`,
    );

try {
  const name = "earth:wild-look",
    q = `universe=earth&seed=${encodeURIComponent(doc.seed)}`;
  await page.goto(`${base}?${q}&hold=1`);
  await page.waitForFunction(
    () => !!(globalThis as { causalis?: { client?: unknown } }).causalis?.client,
    undefined,
    { timeout: 240000 },
  );
  await page.waitForFunction(
    () => ((globalThis as { causalis?: { drawn?: () => number } }).causalis?.drawn?.() ?? 0) > 0,
    undefined,
    { timeout: 240000 },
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
    { timeout: 240000 },
  );
  await page.waitForTimeout(800);
  await k(`globalThis.causalis.goTo(${JSON.stringify(town.ref)})`);
  await until(
    "the town drawn",
    async () =>
      (await k<string>("globalThis.causalis.scale()")) === "village" &&
      (await k<string | undefined>("globalThis.causalis.planNow()?.ref")) === town.ref,
  );
  await page.waitForTimeout(2500);
  await shot("0-town-before");
  say(
    `fauna before: ${JSON.stringify(await k("globalThis.causalis.planNow().fauna")).slice(0, 1500)}`,
  );
  if (!(await press(".town-place", "the town mode key on the town's bar")))
    throw new Error("no key");
  await until("the town entered", async () => {
    const s = await k<{ on: boolean; told: unknown }>("globalThis.causalis.place.state()");
    return s.on && !!s.told;
  });
  await page.waitForTimeout(2000);
  if ((await shown(".place-mode-choice")) > 0) {
    await press('.place-mode-choice[data-mode="hand"]', "Run it");
    await page.waitForTimeout(800);
  }
  // (The welcome put away, as a player does.)
  if ((await shown(".place-guide-welcome-ok")) > 0) {
    await press(".place-guide-welcome-ok", "Got it on the welcome");
    await page.waitForTimeout(500);
  }
  if ((await shown(".place-guide-shut")) > 0) {
    await press(".place-guide-shut", "the lessons put away");
    await page.waitForTimeout(400);
  }
  type Seen = { id: number; ref: string; name: string; role: string; x: number; y: number; now: string };
  type Wild = {
    live: {
      told: { now: string; why: string } | null;
      seen: number;
      runs: { when: string; words: string; kill: boolean }[];
      kinds: Record<string, { seen: number; now: string }>;
    } | null;
    seen: Seen[];
    bands: {
      name: string;
      band: string;
      pack: number;
      prey: string;
      members: number;
      at: { x: number; z: number } | null;
    }[];
    next: { at: number; kill: boolean; pack: number } | null;
  };
  const wild = () => k<Wild>("globalThis.causalis.place.wild()"),
    placeT = () => k<number>("globalThis.causalis.place.state().told?.t ?? 0"),
    hourNow = async () => ((((await placeT()) % 86400) + 86400) % 86400) / 3600,
    inspected = () =>
      k<{ ref: string | null; height: string; name: string }>(
        "globalThis.causalis.place.state().inspected",
      ),
    words = (selector: string) =>
      k<string>(
        `[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent).join(" | ")`,
      ),
    pace = async (seconds: number) => {
      await press(`.place-pace[data-pace="${seconds}"]`, `the pace of ${seconds} s a second`);
    },
    // (A key in a page that scrolls: brought into sight first, as a finger would scroll to it.)
    reach = async (selector: string) => {
      await k(
        `document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: "center" })`,
      );
      await page.waitForTimeout(250);
    },
    read = async (name: string) => {
      const r = await k<HudRead>(READ),
        small = r.small.filter((x) => /place-wild|place-insp-go/.test(x));
      check(r.overlaps.length === 0, `${name}: nothing of the HUD lies over anything (${r.overlaps.slice(0, 3).join("; ")})`);
      check(r.covered.length === 0, `${name}: every control can be reached (${r.covered.slice(0, 3).join("; ")})`);
      check(
        r.off.length === 0 && r.gone.length === 0,
        `${name}: nothing off the screen (${[...r.off, ...r.gone].slice(0, 3).join("; ")})`,
      );
      check(small.length === 0, `${name}: none of the wild's keys smaller than a fingertip (${small.slice(0, 4).join("; ")})`);
      // (No line of the page cut off at its side.)
      const clipped = await k<string[]>(
        `[...document.querySelectorAll(".place-insp-body *")].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").map((e) => e.className + ": " + (e.textContent ?? "").slice(0, 40)).slice(0, 4)`,
      );
      check(clipped.length === 0, `${name}: no words cut off (${clipped.join("; ")})`);
    };
  await shot("1-entered");
  say(`bands drawn: ${JSON.stringify((await wild()).bands)}`);
  check((await wild()).bands.some((b) => b.at !== null), "a band of the land's hunters is drawn about the town");

  // The day brought to mid-morning, to see by, then slowed.
  await pace(3600);
  await until("mid-morning", async () => {
    const h = await hourNow();
    return h > 9 && h < 15;
  });
  await pace(60);

  // Two taps to the list: Town at the foot, then The wild about it.
  await press('.place-tab[data-tab="town"]', "Town at the foot");
  await until("the town's own pages", async () => !!(await inspected()).ref?.startsWith("plct:"));
  await reach('.place-town-row[data-ref^="plcwl:"]');
  await shot("2-town-pages");
  await press('.place-town-row[data-ref^="plcwl:"]', "The wild about it, among the town's pages");
  await until("the wild's list", async () => !!(await inspected()).ref?.startsWith("plcwl:"));
  await until("the list told what is seen", async () => !!(await wild()).live);
  await page.waitForTimeout(700);
  await shot("3-wild-list");
  const listed = await words(".place-wild-kind");
  say(`the list: ${listed.slice(0, 700)}`);
  check(/Hunts/.test(listed) && /Hunted/.test(listed), "the list marks what hunts from what is hunted");
  check(/seen about the town now/.test(listed), "the list says how many of a kind are seen now");
  await read("the wild's list");

  // Gone to the nearest hunter by its key; the marks seen on the ground.
  await reach(".place-wild-row.hunter .place-wild-go");
  await press(".place-wild-row.hunter .place-wild-go", "Go to on a hunter's row");
  await page.waitForTimeout(1800);
  check((await inspected()).height === "peek", "Go to uncovers the animal on a phone");
  await page.waitForTimeout(600);
  await shot("4-gone-to-hunter");
  // A beast tapped on the ground: the nearest hunter in the open part of the screen.
  const open = async () => {
    const top = (await box(".place-speed, .place-paces"))?.y ?? 0,
      insp = await box(".place-insp"),
      foot = insp ? insp.y - insp.h / 2 : 800;
    return { top: Math.max(250, top + 60), foot: foot - 30 };
  };
  const tapBeast = async (role: string, what: string): Promise<Seen | null> => {
    const o = await open(),
      all = (await wild()).seen.filter(
        (b) => b.role === role && b.x > 30 && b.x < 400 && b.y > o.top && b.y < o.foot,
      ),
      b = all.sort((p, q) => Math.abs(p.x - 215) - Math.abs(q.x - 215))[0];
    check(!!b, `${what} is on the open ground of the screen to tap (${all.length} of them)`);
    if (!b) return null;
    await page.touchscreen.tap(b.x, b.y);
    await page.waitForTimeout(900);
    return b;
  };
  const hunter = await tapBeast("hunter", "a hunter");
  if (hunter) {
    await until("the hunter's card", async () => !!(await inspected()).ref?.startsWith("plcwb:"));
    await until("its hour told", async () => !!(await wild()).live?.told);
    await page.waitForTimeout(500);
    await shot("5-hunter-card");
    const card = await words(".place-insp-body");
    say(`the hunter's card: ${card.slice(0, 900)}`);
    const live = (await wild()).live;
    say(`its hour: ${JSON.stringify(live?.told)}; runs: ${JSON.stringify(live?.runs.slice(0, 3))}`);
    check(/Now/.test(card) && /Why/.test(card), "the card says what it is at now, and why");
    check(/Eats/.test(card) && /Hunted by/.test(card), "the card says what it eats and what hunts it");
    check(/Hungry|fed|ran|goes out/.test(live?.told?.why ?? ""), `its why is its band's own days (${live?.told?.why})`);
    await read("the hunter's card");
    await k('globalThis.causalis.place.inspectHeight("full")');
    await page.waitForTimeout(500);
    await shot("6-hunter-card-full");
    await read("the hunter's card, full");
    // What it hunts, by its link: the prey's card; then Back and Forward.
    await reach(".place-wild-link");
    await press(".place-wild-link", "what it hunts, on its card");
    await until("the prey's card", async () => {
      const r = (await inspected()).ref ?? "";
      return r.startsWith("plcwb:") && !r.includes(hunter.ref);
    });
    await page.waitForTimeout(700);
    await shot("7-prey-card");
    const prey = await words(".place-insp-body");
    say(`the prey's card: ${prey.slice(0, 700)}`);
    check(/It is hunted by|Nothing hunts it/.test(prey), "the prey's card says what hunts it, as its land's page does");
    await read("the prey's card");
    await press(".place-insp-back", "‹ Back");
    await until("back on the hunter's card", async () => !!(await inspected()).ref?.includes(hunter.ref));
    await press(".place-insp-back", "‹ Back again");
    await until("back on the list", async () => !!(await inspected()).ref?.startsWith("plcwl:"));
    await shot("8-back-on-list");
    await press(".place-insp-ahead", "Forward ›");
    await until("forward to the hunter's card", async () => !!(await inspected()).ref?.includes(hunter.ref));
    // Its help page, by the page's own ?.
    await press(".place-insp-helpkey", "? on the card");
    await until("the card's help", async () => !!(await inspected()).ref?.startsWith("plch:"));
    await page.waitForTimeout(400);
    await shot("9-help");
    check(/A wild beast/.test(await words(".place-insp-title, .place-insp-name, .place-insp header")), "? on the card opens what a wild beast's card is");
    await press(".place-insp-back", "‹ Back from the help");
  }

  // A herd gone to and one of it tapped.
  await press(".place-insp-shut", "the card closed");
  await page.waitForTimeout(400);
  const herd = await k<{ x: number; z: number } | null>(
    `(() => { const all = globalThis.causalis.faunaNow().filter((b) => (b.niche === "grazer" || b.niche === "browser") && !/pasture|flock/.test(b.doing)); return all.length ? { x: all[0].x, z: all[0].z } : null; })()`,
  );
  check(!!herd, "a herd is present");
  if (herd) {
    await flyTo(herd, 7);
    await page.waitForTimeout(1500);
    await shot("10-herd");
    const one = await tapBeast("prey", "one of a herd");
    if (one) {
      await until("the herd beast's card", async () => !!(await inspected()).ref?.includes(one.ref));
      await until("its hour told", async () => !!(await wild()).live?.told);
      await page.waitForTimeout(500);
      await shot("11-herd-card");
      say(`a herd beast's hour: ${JSON.stringify((await wild()).live?.told)}`);
      await read("a herd beast's card");
    }
  }

  // A run seen: the clock on to a band's next run, slowed as it creeps up; the run, its end, and the log.
  await press(".place-insp-shut", "the card closed");
  const next = (await wild()).next,
    bandAt = async () =>
      (await wild()).bands.find((x) => x.pack === next?.pack)?.at ?? null;
  say(`the next run: ${JSON.stringify(next)}`);
  check(!!next, "a hunt is scheduled");
  if (next) {
    await pace(3600);
    await until("the hour before the run", async () => (await placeT()) > next.at - 4500, 240000);
    await pace(600);
    await until("the band creeping up", async () => (await placeT()) > next.at - 900, 120000);
    await pace(60);
    const at = await bandAt();
    if (at) await flyTo(at, 9);
    await page.waitForTimeout(1200);
    await shot("12-stalk");
    const stalker = (await wild()).seen.find((b) => b.role === "hunter");
    say(`a hunter as the run nears: ${stalker?.now}`);
    await until("the run", async () => (await placeT()) > next.at + 200, 60000);
    const at2 = await bandAt();
    if (at2) await flyTo(at2, 11);
    await page.waitForTimeout(700);
    await shot("13-run");
    say(`in the run: ${JSON.stringify((await wild()).seen.filter((b) => /Running/.test(b.now)).map((b) => b.name + ": " + b.now).slice(0, 4))}`);
    await until("the run done", async () => (await placeT()) > next.at + 800, 60000);
    const at3 = await bandAt();
    if (at3) await flyTo(at3, 6);
    await page.waitForTimeout(1500);
    await shot(next.kill ? "14-kill" : "14-missed");
    await press('.place-tab[data-tab="log"]', "Log at the foot");
    await page.waitForTimeout(1800);
    await shot("15-log");
    const log = await words(".place-log-entry");
    say(`the log: ${log.slice(0, 600)}`);
    check(/band/.test(log) && /ran at/.test(log), "the run is told in the town's log, with why the band went out");
    check(
      next.kill ? /brought one down/.test(log) : /got away|drove it off/.test(log),
      `the log tells how the run ended (${next.kill ? "a kill" : "it failed"})`,
    );
    await read("the log with a run of the wild in it");
  }
} catch (e) {
  problems.push((e as Error).stack ?? String(e));
  say(`stopped: ${(e as Error).message}`);
} finally {
  if (errors.length) problems.push("browser reported errors");
  if (errors.length) console.log(`page errors:\n${[...new Set(errors)].slice(0, 8).join("\n")}`);
  await browser.close();
  await server.close();
}
console.log(problems.length ? `NOT: ${problems.length}\n${problems.join("\n")}` : "all seen");
process.exit(problems.length ? 1 : 0);
