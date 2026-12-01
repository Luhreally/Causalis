// Live a Line played, not shortcut (asked 2026-11-29: "playtest and fix Live a Line"): on a fresh world held still, at a
// phone's size or a desk's, the mode entered by the planet bar's 🦠 Begin as a cell, and its cell stage played as a player
// would, by the keys and taps alone: it swims toward the nearest speck it sees, divides when it is full, chooses the
// daughter whose card says it is toward the next step, presses on through each card a step brings, and slips a hunter by
// darting. It says how long each step took to earn and what its goals and the generation's dares were, how much it ate a
// minute, and how many of the specks it swam for a rival took first; every card is kept as a still (--shots). No
// look-tool shortcut is used (no feed, no earn, no ripen). Past the cells it chooses a body as a reader would (one whose card
// says it suits its way very well), plays it (to food when hungry, eats, bolts from what hunts it, calls its own, courts when
// fed, goes out for a goal to range, springs on prey), chooses a young one, and on the stage's end leads a band (the hunters
// sent after a beast it looks at, the gatherers to the seed, walked on and back to an old camp, its land taught to sow).
// It says each step's time, goals and dares, what of its food others took first, each death and its cause, and What now?'s
// words wherever it was stuck a while. (npm run build first.)
//   node tools/line-play.ts [--shots dir] [--only phone|desk] [--minutes 6] [--universe earth] [--seed "first light"]
//     [--start cell|body|band]: body skips the cells by the look tools' ripen (their stage played and measured on its own),
//     band enters by a camp's Lead this band (the mode's band entry).
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { chromium, type Page } from "playwright";
import { hudRead, type HudRead } from "./hud-read.ts";

const argv = process.argv.slice(2),
  arg = (name: string) => {
    const at = argv.indexOf(name);
    return at >= 0 ? argv[at + 1] : undefined;
  },
  shots = arg("--shots"),
  seed = arg("--seed") ?? "first light",
  universe = arg("--universe") ?? "earth",
  // (--until stage: the run ends once the line stands there, its line kept and its world saved (with --profile);
  // --resume: the world so saved taken up, as the title's Continue does, and the kept line gone on with.)
  until = arg("--until"),
  resume = argv.includes("--resume"),
  // (--looks: at the body ashore, the band and settling, the eye drawn near, middling and far on the nearest beast, a
  // shot at each: whether figures read against the grass, seen, not counted.)
  looks = argv.includes("--looks"),
  // (--force: the paths no run reached set up by the look tools' settings and seen on the screen: a hunter near its home
  // while young are there; a band whose line came home to rest raided back in the night, its watchers halving it.)
  force = argv.includes("--force"),
  only = arg("--only"),
  minutes = Number(arg("--minutes") ?? 6),
  // (--simple: the nearest speck always, as a player who does not watch the crowd; else the nearest drawn bright, one no
  // eater will reach first, as a player who does.)
  simple = argv.includes("--simple"),
  start = arg("--start") ?? "cell",
  // (--skip: each stage played a minute, then the god's hand moves the line on, by its key on the goals' page; --at stage:
  // a line begun at that stage by the entry's Begin at a stage.)
  skip = argv.includes("--skip"),
  skipEvery = Number(arg("--skip-every") ?? 60),
  at = arg("--at"),
  ashore = argv.includes("--ashore"),
  // (--full: a whole line played, no god's hand: every wait of 20 s with nothing counted asked of What now?, and what
  // the screen said; a What now? that says nothing is a defect.)
  full = argv.includes("--full"),
  // (--diet leaves|meat|grass: a young one that eats it preferred, where any is offered.)
  dietWant = argv.includes("--diet") ? argv[argv.indexOf("--diet") + 1] : null,
  // (--as way:diet:kg: the first body ashore remade as one of that way, by the play hook: a way no line reaches in play.)
  // (--grow meat|leaves|size: played toward that way: its side meals sought, and the young that take to it chosen.)
  grow = argv.includes("--grow") ? argv[argv.indexOf("--grow") + 1] : null,
  asWay = argv.includes("--as") ? argv[argv.indexOf("--as") + 1]!.split(":") : null;
if (shots) mkdirSync(shots, { recursive: true });
const say = (s: string) => console.log(`  ${s}`);

type Goal = { id: string; need: number; words: string };
type St = {
  on: boolean;
  my: number;
  gen: number;
  energy: number | null;
  worth: number | null;
  ate: number;
  choosing: number;
  ended: unknown;
  done: boolean;
  layer: string | null;
  goal: {
    stage: string;
    step: number;
    goals: Goal[];
    tally: Record<string, number>;
    gen: {
      n: number;
      words: string;
      hap: string;
      met: boolean;
      dare: { id: string; words: string };
    } | null;
  } | null;
};
type Touch = "touchStart" | "touchMove" | "touchEnd" | "touchCancel";
type Act = { i: number; label: string; words: string; can: boolean };
type Spot = { dx: number; dz: number; d: number };
type Eyes = {
  yaw: number;
  feed: string;
  fed: number;
  grown: boolean;
  pond: number | null;
  food: (Spot & { rich: number; rivals: number }) | null;
  threat: (Spot & { chasing?: boolean }) | null;
  mate: Spot | null;
  prey: Spot | null;
} | null;
type BandNow = {
  people: number;
  food: number;
  day: number;
  hour: number;
  camp: { x: number; z: number };
  going: boolean;
  born: number;
  grass: boolean;
  seed: { x: number; z: number; n: number; day: number }[];
  sprouted: { x: number; z: number } | null;
  grain: boolean;
  look: { x: number; z: number };
  quarry: number | null;
  takeable: { x: number; z: number; d: number }[];
  taught: boolean;
  settling?: boolean;
  settledAt?: boolean;
  homes?: { done: number; of: number };
  ripeIn?: number | null;
  reaped?: boolean;
  village?: string | null;
  rising?: boolean;
  hall?: number;
  realm?: string | null;
} | null;
type Food = {
  near: { d: number; dx: number; dy: number } | null;
  free: { d: number; dx: number; dy: number } | null;
  x: number;
  y: number;
  motes: number;
  eaters: number;
  threat: number | null;
  prey: { dx: number; dy: number } | null;
  light: number;
} | null;

const root = fileURLToPath(new URL("..", import.meta.url));
const server = await preview({
    root,
    logLevel: "silent",
    preview: { port: 4448, strictPort: false },
  }),
  base = server.resolvedUrls!.local[0]!,
  GPU = ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"],
  browser = await chromium.launch({ args: GPU }),
  // (--profile dir: each view's browser kept in a folder of its own, so a line kept by one run is there for the next,
  // which goes on with it as a player coming back does: Begin as a cell, and the kept line's card.)
  profile = arg("--profile");
let bad = 0;

for (const view of [
  {
    name: "phone",
    options: {
      viewport: { width: 430, height: 932 },
      deviceScaleFactor: 3,
      hasTouch: true,
      isMobile: true,
    },
  },
  { name: "desk", options: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
] as const) {
  if (only && only !== view.name) continue;
  console.log(`${view.name} (${view.options.viewport.width}x${view.options.viewport.height})`);
  const context = profile
      ? await chromium.launchPersistentContext(`${profile}-${view.name}`, {
          ...view.options,
          args: GPU,
        })
      : await browser.newContext(view.options),
    page: Page = await context.newPage(),
    errors: string[] = [];
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => errors.push(`${e.message}\n${e.stack ?? ""}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  let thumb: { x: number; y: number } | null = null;
  const phone = view.name === "phone",
    k = <T>(code: string): Promise<T> => page.evaluate(code) as Promise<T>,
    state = () => k<St>("globalThis.causalis.lineMode.state()"),
    food = () => k<Food>("globalThis.causalis.lineMode.food()"),
    // (On a phone the thumb on the stick, by touches as a finger makes them: put down in the stick's zone, dragged as far as
    // the want asks (past the ring to run), lifted when nothing is wanted or before another tap.)
    cdp = phone ? await context.newCDPSession(page) : null,
    touch = (type: Touch, pts: { x: number; y: number }[]) =>
      cdp!.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: 1, radiusX: 8, radiusY: 8, force: 1 })),
      }),
    lift = async () => {
      if (thumb) {
        thumb = null;
        await touch("touchEnd", []);
      }
    },
    tap = async (x: number, y: number) => {
      if (phone) {
        await lift();
        await page.touchscreen.tap(x, y);
      } else await page.mouse.click(x, y);
    },
    shot = async (name: string) => {
      if (shots) await page.screenshot({ path: join(shots, `${view.name}-${name}.png`) });
    },
    /** Tap the first shown element of `selector` whose words match (scrolled into view first); false: none. */
    tapText = async (selector: string, words: RegExp = /./): Promise<string | null> => {
      const at = await k<{ x: number; y: number; t: string } | null>(
        `(() => { for (const e of document.querySelectorAll(${JSON.stringify(selector)})) { if (!${words}.test(e.textContent ?? "")) continue; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: (e.textContent ?? "").slice(0, 90) }; } return null; })()`,
      );
      if (!at) return null;
      await tap(at.x, at.y);
      await page.waitForTimeout(250);
      return at.t;
    };

  await page.goto(
    `${base}?universe=${universe}&seed=${encodeURIComponent(seed)}${resume ? `&load=${encodeURIComponent(`${universe}:${seed}:auto`)}` : ""}&hold=1`,
  );
  await page.waitForFunction(
    () => !!(globalThis as { causalis?: { client?: unknown } }).causalis?.client,
    undefined,
    { timeout: 180000 },
  );
  await page.waitForFunction(
    () => ((globalThis as { causalis?: { drawn?: () => number } }).causalis?.drawn?.() ?? 0) > 0,
    undefined,
    { timeout: 240000 },
  );
  if (!profile)
    await k(`(() => { try { localStorage.removeItem("causalis-line-guide"); } catch {} })()`);
  await page.waitForTimeout(1500);
  if (!(await tapText('button[title="Begin as a cell"]'))) {
    await tapText(".bar-fold");
    await page.waitForTimeout(400);
    if (!(await tapText('button[title="Begin as a cell"]'))) {
      say("(the bar's key not to be had: entered by the hook)");
      await k("globalThis.causalis.line.open(null)");
    }
  }
  for (let i = 0; i < 600 && !(await k<boolean>("!!globalThis.causalis.lineMode?.state().on")); i++)
    await page.waitForTimeout(100);
  await page.waitForTimeout(800);
  if (resume && start === "cell") {
    // (The kept line's card: Go on with it, as a player coming back takes it.)
    let t: string | null = null;
    for (let i = 0; i < 40 && !t; i++) {
      t = await tapText(".line-layer button", /Go on with it/);
      if (!t) await page.waitForTimeout(250);
    }
    // (Its realm or stars come back to in a moment: its page opened as the world kept it.)
    await page.waitForTimeout(3000);
    const st = await k<{
      standing: string | null;
      gen: number;
      starsWay: number | null;
      band: unknown;
      goal: { step: number; tally: unknown } | null;
    }>("globalThis.causalis.lineMode.state()");
    say(
      `(come back to: ${st.standing}; ${await k<string>(`document.querySelector(".line-when")?.textContent ?? ""`)}; way to a ship ${st.starsWay ?? "not read"}; band ${JSON.stringify(st.band)}; goal step ${st.goal?.step ?? "-"} tally ${JSON.stringify(st.goal?.tally ?? null)})`,
    );
    await shot(`resumed-${st.standing}`);
    say(
      t
        ? `(the kept line gone on with: it stands at ${st.standing}, generation ${st.gen + 1})`
        : "NOT the kept line's Go on with it to be had: a new line",
    );
  } else if (start === "body") {
    say("(the cells skipped by the look tools' ripen: --start body)");
    await k("globalThis.causalis.lineMode.close()");
    await k("globalThis.causalis.lineMode.ripen()");
    await page.waitForTimeout(600);
  } else if (at) {
    let t: string | null = null;
    for (let i = 0; i < 40 && !t; i++) {
      t = await tapText(".line-layer button", /Begin at a stage/);
      if (!t) await page.waitForTimeout(250);
    }
    if (!t) say("NOT Begin at a stage to be had on entering");
    await page.waitForTimeout(400);
    await shot("at-00-picker");
    {
      const r = await k<HudRead>(hudRead([], 1)),
        small = phone ? r.small.filter((x) => /line-/.test(x)) : [];
      say(
        `UI the stage picker: ${r.overlaps.length} overlaps (${r.overlaps.slice(0, 2).join("; ")}), ${r.covered.length} covered, ${small.length} under 44 px (${small.slice(0, 3).join("; ")})`,
      );
    }
    const row = await tapText(`.line-start[data-start="${at}"]`);
    const t0 = Date.now();
    say(`(begun at a stage: ${row?.replace(/\s+/g, " ") ?? `NOT ${at} to be had`})`);
    for (let i = 0; i < 1200; i++) {
      const st = await k<{ standing: string | null } | null>(
        "globalThis.causalis.lineMode.state()",
      );
      const busy = await k<boolean>(
        `/carries your line on|Years pass|The god's hand…/.test(document.querySelector(".line-layer .line-card h3")?.textContent ?? "")`,
      );
      if (!busy && st?.standing && (st.standing === at || i > 20)) break;
      await page.waitForTimeout(250);
    }
    const st = await k<{ standing: string | null; hand: unknown[] }>(
      "globalThis.causalis.lineMode.state()",
    );
    say(
      `AT ${at}: came to ${st.standing} in ${((Date.now() - t0) / 1000).toFixed(1)} s, by ${st.hand.length} moves of the hand; the card: ${(await k<string>(`document.querySelector(".line-layer")?.textContent ?? ""`)).replace(/\s+/g, " ").slice(0, 200)}`,
    );
    if (st.standing !== at) say(`DEFECT ${view.name} begun at ${at}: came to ${st.standing}`);
    await shot(`at-01-${at}`);
  } else if (start === "kept-band") {
    // (A line kept by a run before (--profile): its card's Lead a band, as a player coming back takes it.)
    let t: string | null = null;
    for (let i = 0; i < 40 && !t; i++) {
      t = await tapText(".line-layer button", /Lead a band/);
      if (!t) await page.waitForTimeout(250);
    }
    say(
      t
        ? "(the kept line's card: Lead a band pressed)"
        : "NOT the kept line's Lead a band to be had",
    );
    for (let i = 0; i < 400 && !(await k<boolean>("!!globalThis.causalis.lineMode?.band()")); i++)
      await page.waitForTimeout(100);
  } else if (start === "band") {
    say("(entered at a band, as a camp's Lead this band does: --start band)");
    await k("globalThis.causalis.lineMode.wake()");
    await page.waitForTimeout(2500);
    await k("globalThis.causalis.line.open('band')");
    for (let i = 0; i < 400 && !(await k<boolean>("!!globalThis.causalis.lineMode?.band()")); i++)
      await page.waitForTimeout(100);
  }

  const t0 = Date.now(),
    secs = () => (Date.now() - t0) / 1000,
    keys = new Set<string>(),
    /** The way wanted held: on a desk its keys (Shift to run), on a phone the thumb on the stick (far past its ring to run). */
    hold = async (want: string[]) => {
      if (!phone) {
        // (Shift first, so the keys that move find it down.)
        want = [...want].sort((a, b) => Number(b === "ShiftLeft") - Number(a === "ShiftLeft"));
        for (const c of [...keys])
          if (!want.includes(c)) (await page.keyboard.up(c), keys.delete(c));
        for (const c of want) if (!keys.has(c)) (await page.keyboard.down(c), keys.add(c));
        return;
      }
      let x = 0,
        y = 0;
      for (const c of want) {
        if (c === "KeyW") y -= 1;
        if (c === "KeyS") y += 1;
        if (c === "KeyA") x -= 1;
        if (c === "KeyD") x += 1;
      }
      if (!x && !y) return lift();
      if (!thumb) {
        const z = await k<{ x: number; y: number; w: number; h: number } | null>(
          `(() => { const e = document.querySelector(".line-stick-zone"); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; })()`,
        );
        if (!z) return;
        thumb = { x: z.x + z.w * 0.5, y: z.y + z.h * 0.55 };
        await touch("touchStart", [thumb]);
      }
      const l = Math.hypot(x, y),
        r = want.includes("ShiftLeft") ? 52 * 2.1 : 52 * 0.95;
      await touch("touchMove", [{ x: thumb.x + (x / l) * r, y: thumb.y + (y / l) * r }]);
    };
  let stepKey = "",
    dareKey = "",
    cards = 0,
    target: { x: number; y: number; ate: number } | null = null,
    got = 0,
    lost = 0,
    firstMeal: number | null = null,
    roam = 0,
    divides = 0,
    taken = 0,
    lastAte = 0,
    stage = "",
    winAt = 0,
    winGot = 0,
    winLost = 0,
    // (The body's and the band's: food gone to another before it got there, reached; the last food aimed at; the way it
    // ranges this generation; when What now? was last asked and progress last made.)
    bodyLost = 0,
    bodyTurned = 0,
    bodyReached = 0,
    aimed: { x: number; z: number; d: number; ax: number; az: number } | null = null,
    range = Math.random() * Math.PI * 2,
    lastGen = "",
    progressAt = 0,
    progressKey = "",
    askedAt = 0,
    deathsSeen = 0,
    walkedOnAt = -1,
    bodyAt = -1,
    firstBite = -1,
    // (On land, the first body there: when it began, its first meal, whether its food was marked and the arrow seen.)
    landAt = -1,
    landBite = -1,
    landSpots = 0,
    landArrow = "",
    landDone = false,
    boltAt = -10,
    pressed: Record<string, number> = {},
    asDone = false,
    genKey = "",
    genAt = 0,
    fedSum = 0,
    fedN = 0,
    youngHad = 0,
    landOn = false,
    bandLog = 0,
    settleFrom = -1,
    settledAt = -1,
    villageAt = -1,
    risenAt = -1,
    realmAt = -1,
    stageAt = 0,
    bodyKey = "",
    bodyFrom = 0,
    bodyMeal = -1,
    bodiesPlayed = 0,
    noCellAt = -1,
    fullSaid = -99,
    metTried = -99,
    othersTried = false,
    // (At the stars: when its way to a ship was last read, and whether its stars' page was read for what each lack waits on.)
    wayAt = -1e9,
    // (When its first ship sailed, by the play tool's clock: -1, none yet.)
    shipAt = -1,
    waySeen = false,
    mealWatch = false,
    homeRests = 0,
    homeSeen = false,
    homeWarned = "",
    stageTimes: string[] = [],
    homeForced = false,
    homeForcedTry = -99,
    raidSeen = false,
    tallyAt = "",
    builds = 0,
    noKeyHead = "",
    noKeyAt = 0,
    stepWatch = false,
    friendSaid = false,
    lastStanding: string | null = null,
    standingAt = 0,
    standingDeaths = 0,
    noCellSaid = false;
  const meals: string[] = [];
  const steps: { at: number; what: string }[] = [],
    dares: string[] = [],
    asked: string[] = [],
    acts = () =>
      k<Act[]>(
        `[...document.querySelectorAll(".line-acts .line-act")].filter((b) => b.offsetParent).map((b, i) => ({ i, label: (b.lastElementChild?.textContent ?? "").trim(), words: b.title, can: !b.classList.contains("cannot") }))`,
      ),
    pressAct = async (a: Act | undefined) => {
      if (a) pressed[a.label] = (pressed[a.label] ?? 0) + 1;
      return a ? !!(await tapText(`.line-act-${a.i}`)) : false;
    },
    /** The keys that push the beast toward a spot, by the eye's yaw: its ahead is where the eye looks. */
    steerTo = (yaw: number, dx: number, dz: number): string[] => {
      const want: string[] = [],
        r = Math.atan2(dx, dz) - yaw,
        ahead = Math.cos(r),
        right = -Math.sin(r);
      if (ahead > 0.38) want.push("KeyW");
      if (ahead < -0.38) want.push("KeyS");
      if (right > 0.38) want.push("KeyD");
      if (right < -0.38) want.push("KeyA");
      return want;
    };
  /** The keys toward its food as the screen shows it: the nearest light marked on it, else the edge's arrow ([]: none). */
  const byScreen = async (): Promise<string[]> => {
    const f = await k<{ pointer: { sx: number; sy: number; on: boolean } | null } | null>(
        "globalThis.causalis.lineMode.beastFood()",
      ),
      arrow = await k<string | null>(
        `(() => { const e = document.querySelector(".line-toward"); return e && !e.hidden && e.offsetParent ? e.className : null; })()`,
      ),
      vw = view.options.viewport.width,
      want: string[] = [];
    if (f?.pointer?.on) {
      const dx = f.pointer.sx - vw / 2;
      want.push("KeyW");
      if (dx < -vw * 0.12) want.push("KeyA");
      if (dx > vw * 0.12) want.push("KeyD");
    } else if (arrow) {
      if (/left/.test(arrow)) want.push("KeyA");
      else if (/right/.test(arrow)) want.push("KeyD");
      else if (/down/.test(arrow)) want.push("KeyS");
      else want.push("KeyW");
    }
    return want;
  };
  /** A step of the body played: away from what hunts it, to food when hungry, then its goals, then young. */
  const bodyTick = async (g: St["goal"]) => {
    const e = await k<Eyes>("globalThis.causalis.lineMode.beastEyes()");
    if (!e) {
      await hold([]);
      await page.waitForTimeout(300);
      return;
    }
    // (--looks: a hunter near, its mark seen, near, middling and far: once on land, once in the sea's shallows.)
    if (looks && e.threat && e.threat.d < 30) {
      const chip = await k<string>(
          `[...document.querySelectorAll("button")].find((b) => / · gen [0-9]/.test(b.textContent ?? ""))?.textContent ?? ""`,
        ),
        sea = e.feed === "swim" || /sea|shallows/i.test(chip);
      await looksAt(sea ? "body hunter in the shallows" : "body hunter on land");
    }
    // (--looks, on land, any body (one ashore, or a body of now): where no hunter of it came by in twenty-five seconds
    // of its play there, one of its meadow's brought near by the play tools, so its mark is seen; else told why not.)
    if (looks && e.feed !== "swim" && !looked.has("body hunter on land")) {
      if (landLookFrom < 0) landLookFrom = secs();
      else if (!landHuntTried && secs() - landLookFrom > 25) {
        landHuntTried = true;
        const set = await k<string>("globalThis.causalis.lineMode.huntNear?.() ?? 'no hook'");
        say(`${secs().toFixed(0)} s: FORCE a hunter near it on land: ${set}`);
        if (set === "set" || set === "stand-in") {
          await page.waitForTimeout(600);
          await looksAt("body hunter on land");
        }
      }
    }
    const a = await acts(),
      act = (re: RegExp) => a.find((x) => re.test(x.label)),
      open = (id: string) =>
        !!g && g.goals.some((x) => x.id === id && (g.tally[x.id] ?? 0) < x.need - 1e-9),
      dare = g?.gen && !g.gen.met ? g.gen.dare.id : "",
      eat = act(/Eat|Graze|Browse|Peck|Feed/),
      court = act(/Court/),
      call = act(/Call/),
      bolt = act(/Bolt|Fly/),
      spring = act(/Spring/);
    // (Young had: how long after this body began (a new generation, or the last young had), and how fed it was meanwhile.)
    const gk = `${g?.step} ${g?.gen ? JSON.stringify(g.gen.dare) : ""}`;
    const yt = (await k<number | null>("globalThis.causalis.lineMode.beastYoung?.() ?? null")) ?? 0;
    if (yt > youngHad)
      say(
        `${secs().toFixed(0)} s: YOUNG had, ${(secs() - genAt).toFixed(0)} s after this body began or last had young (fed ${Math.round((100 * fedSum) / Math.max(1, fedN))}% on average meanwhile, ${e.feed})`,
      );
    if (yt > youngHad || gk !== genKey) {
      genKey = gk;
      genAt = secs();
      fedSum = 0;
      fedN = 0;
    }
    youngHad = yt;
    fedSum += e.fed;
    fedN++;
    // (Its food aimed at: reached, or gone to another before it got there.)
    if (e.food && e.feed !== "swim") {
      const fx = e.food.dx,
        fz = e.food.dz;
      // (Where it lies on the ground, not from the body: the body moves between looks, and a mark that stood still
      // seemed to move with it. Before, 24 in 42 marks were counted moved that had not.)
      const at = ((await state()) as unknown as { beast: { x: number; z: number } | null }).beast,
        ax = (at?.x ?? 0) + fx,
        az = (at?.z ?? 0) + fz;
      if (aimed && aimed.d > 3) {
        const moved = Math.hypot(ax - aimed.ax, az - aimed.az),
          // (On the patch it went for: its 5 m of grass under it, though the marks have gone on to the next.)
          onIt = Math.hypot((at?.x ?? 0) - aimed.ax, (at?.z ?? 0) - aimed.az) < 3.5;
        if (e.food.d < 3 || (moved > 6 && onIt)) bodyReached++;
        else if (moved > 6 && e.food.d > aimed.d - 1) {
          // (Gone to another: the patch it went for eaten down (as its eat needs, 0.08 of grass), not only another marked.
          // A patch it turned from while it still stood is counted apart: the marks moved off where others came.)
          const was = await k<number | null>(
            `globalThis.causalis.lineMode.beastGrass?.(${aimed.ax}, ${aimed.az}) ?? null`,
          );
          if (was !== null && was < 0.08) bodyLost++;
          else {
            bodyTurned++;
            say(
              `${secs().toFixed(0)} s: TURNED from a patch ${aimed.d.toFixed(0)} m off (its grass ${was?.toFixed(2)}) to one ${e.food.d.toFixed(0)} m off; fed ${Math.round(e.fed * 100)}%`,
            );
          }
        }
      }
      aimed = { x: fx, z: fz, d: e.food.d, ax, az };
    }
    // (Every half minute: how fed, the food about it and the water's.)
    if (secs() - winAt >= 30) {
      const st0 = await state();
      say(
        `${secs().toFixed(0)} s: body ${e.feed}, ${Math.round(e.fed * 100)}% fed${e.grown ? "" : ", young"}; food ${e.food ? `${e.food.d.toFixed(0)} m off, ${e.food.rich.toFixed(2)}, ${e.food.rivals} others at it` : "none seen"}${e.pond !== null ? `; the water's food ${e.pond.toFixed(2)}` : ""}; threat ${e.threat ? `${e.threat.d.toFixed(0)} m` : "none"}; reached ${bodyReached}, gone first ${bodyLost}; pack ${(st0 as unknown as { beast: { pack: number; friends: number } | null }).beast?.pack ?? 0}, friends ${(st0 as unknown as { beast: { pack: number; friends: number } | null }).beast?.friends ?? 0}; court: ${court ? `${court.can ? "can" : court.words}` : "none"}; pressed ${JSON.stringify(pressed)}; step ${g?.step} tally ${JSON.stringify(g?.tally ?? {}, (_, v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))}`,
      );
      winAt = secs();
    }
    let want: string[] = [];
    // (Courting: kept still, as What now? says, till the nest is made; only a hunter close moves it.)
    const wooing = await k<string | null>("globalThis.causalis.lineMode.nest()?.courting ?? null");
    if ((wooing === "coming" || wooing === "courting") && !(e.threat && e.threat.d < 6)) {
      await hold([]);
      await page.waitForTimeout(300);
      return;
    }
    // (--grow: the side meal its young would take to sought first, a meal's worth and a half of it each body.)
    const side =
        grow === "meat" || grow === "leaves"
          ? await k<{
              kill: { dx: number; dz: number; d: number } | null;
              bush: { dx: number; dz: number; d: number } | null;
              deeds: { fed: number; flesh: number; reach: number };
              at: "kill" | "leaf" | null;
            } | null>("globalThis.causalis.lineMode.beastSide()")
          : null,
      sought = side ? (grow === "meat" ? side.kill : side.bush) : null,
      // (Its way already taken: a hunter's gut, a browser's neck: nothing more to seek.)
      taken = grow === "meat" ? /small|hunt|scavenge/.test(e.feed) : e.feed === "browse",
      done = taken ? 99 : side ? (grow === "meat" ? side.deeds.flesh : side.deeds.reach) : 0;
    // (Fled from a hunter after it, or one near: as a player warned by the screen would.)
    const after = !!e.threat && (e.threat.d < 8 || (!!e.threat.chasing && e.threat.d < 12));
    if (!after && sought && sought.d < 45 && done < 6) {
      if (side!.at === (grow === "meat" ? "kill" : "leaf") && eat) {
        await hold([]);
        await pressAct(eat);
        await page.waitForTimeout(1200);
        return;
      }
      await hold(steerTo(e.yaw, sought.dx, sought.dz));
      await page.waitForTimeout(150);
      return;
    }
    // (Its home, where it has one and its goal is open, or it is low and the hunter near: back there, and still.)
    const home = await k<{ dx: number; dz: number; d: number; rests: number } | null>(
      "globalThis.causalis.lineMode.beastHome?.() ?? null",
    );
    if (home && home.rests !== homeRests) {
      if (home.rests > homeRests)
        say(
          `${secs().toFixed(0)} s: HOME rested at (${home.rests} this body); told: ${await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`)}`,
        );
      homeRests = home.rests;
    }
    if (home && !homeSeen) {
      homeSeen = true;
      say(
        `${secs().toFixed(0)} s: HOME made, ${home.d.toFixed(0)} m off; the strip: ${await k<string>(`document.querySelector(".line-strip")?.textContent ?? ""`)}`,
      );
    }
    const toldNow = await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`);
    if (/nears your home/.test(toldNow) && toldNow !== homeWarned) {
      homeWarned = toldNow;
      say(`${secs().toFixed(0)} s: HOME threatened: ${toldNow}`);
      await shot(`home-threatened-${Math.round(secs())}`);
    }
    // (Forced once its home is made: a hunter brought by it, a young one there, the body away.)
    if (force && home && !homeForced && secs() - homeForcedTry > 15) {
      homeForcedTry = secs();
      const why = await k<string>("globalThis.causalis.lineMode.threatenHome()");
      homeForced = why === "set";
      say(
        `${secs().toFixed(0)} s: FORCE a hunter by its home: ${homeForced ? "set" : `NOT set (${why})`}`,
      );
      if (homeForced) {
        for (let i = 0; i < 20; i++) {
          await page.waitForTimeout(250);
          const t = await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`);
          if (/nears your home/.test(t)) {
            homeWarned = t;
            say(`${secs().toFixed(0)} s: HOME threatened (forced): ${t}`);
            await shot("home-threatened-forced");
            await looksAt("body home threatened");
            break;
          }
          if (i === 19)
            say(`${secs().toFixed(0)} s: NOT told of the hunter by its home; told: ${t}`);
        }
      }
    }
    if (!after && home && (open("home") || /nears your home/.test(toldNow)) && e.fed > 0.35) {
      if (home.d < 3) {
        await hold([]);
        await page.waitForTimeout(800);
        return;
      }
      await hold(steerTo(e.yaw, home.dx, home.dz));
      await page.waitForTimeout(150);
      return;
    }
    if (after && e.threat) {
      // (Bolted once as it closes, then walked away: a bolt lasts its while, pressing it again only spends.)
      if (bolt?.can && e.threat.d < 6 && secs() - boltAt > 3) {
        boltAt = secs();
        await pressAct(bolt);
      }
      // (Run from one close, as the card says: run to chase or flee.)
      want = [
        ...steerTo(e.yaw, -e.threat.dx, -e.threat.dz),
        ...(e.threat.d < 8 ? ["ShiftLeft"] : []),
      ];
    } else if (
      e.prey &&
      (open("kill") || dare === "kill" || (e.fed < 0.6 && !e.food)) &&
      (e.feed === "hunt" || e.feed === "small")
    ) {
      if (spring?.can) await pressAct(spring);
      want = [
        ...steerTo(e.yaw, e.prey.dx, e.prey.dz),
        ...(Math.hypot(e.prey.dx, e.prey.dz) < 12 ? ["ShiftLeft"] : []),
      ];
    } else if (
      firstBite < 0 ||
      e.fed < 0.75 ||
      ((open("meals") || dare === "meals") && e.fed < 0.97)
    ) {
      if (eat?.can) {
        await hold([]);
        await pressAct(eat);
        await page.waitForTimeout(1200);
        return;
      }
      // (By the screen alone, as a player: the light marking its food where it is on the screen, else the arrow at the
      // screen's edge; up the screen is ahead.)
      want = await byScreen();
      if (!want.length) want = steerTo(e.yaw, Math.sin(range), Math.cos(range));
    } else if (
      (open("young") ||
        !g ||
        // (--grow: young as often as it can have them, each generation a step toward the way chosen.)
        (grow && e.feed !== "swim" && (done >= 6 || grow === "size")) ||
        g.goals.every((x) => (g.tally[x.id] ?? 0) >= x.need - 1e-9)) &&
      court?.can
    ) {
      await hold([]);
      await pressAct(court);
      await page.waitForTimeout(1500);
      return;
    } else if ((open("call") || open("pack") || dare === "call") && call?.can) {
      await pressAct(call);
    } else if (
      (open("young") ||
        (grow && e.feed !== "swim" && (done >= 6 || grow === "size")) ||
        (!!g && g.goals.every((x) => (g.tally[x.id] ?? 0) >= x.need - 1e-9))) &&
      court &&
      /None of its kind/.test(court.words)
    ) {
      if (call?.can) await pressAct(call);
      if (e.mate) want = steerTo(e.yaw, e.mate.dx, e.mate.dz);
      else want = steerTo(e.yaw, Math.sin(range), Math.cos(range));
    } else if (open("range") || dare === "range" || open("escape") || dare === "escape") {
      want = steerTo(e.yaw, Math.sin(range), Math.cos(range));
    } else if (e.food && e.food.d > 3) want = steerTo(e.yaw, e.food.dx, e.food.dz);
    else if (eat?.can && e.fed < 0.97) {
      await hold([]);
      await pressAct(eat);
      await page.waitForTimeout(1200);
      return;
    }
    await hold(want);
    await page.waitForTimeout(150);
  };
  /** The text of what is shown now: the card or page on top. */
  const shownText = async () =>
    (
      await k<string>(
        `(document.querySelector(".line-layer .line-card") ?? document.querySelector(".line-page"))?.textContent ?? ""`,
      )
    )
      .replace(/\s+/g, " ")
      .slice(0, 400);
  /** What is open on top closed as a player would: the page's ✕ Close, else a card's key that stays (false: none to press). */
  const closeTop = async (): Promise<boolean> =>
    !!(
      (await tapText(".line-page-close")) ??
      (await tapText(".line-layer button", /Stay|Go on|Close|Not now|Its council/))
    );
  /**
   * A story page reached as a player reaches one (`name` its title in the pages' links, "Its year"): a key on the card shown
   * that opens it, else the name in the bar (which opens the line's story), then the pages' links walked to it.
   */
  const toStory = async (name: string): Promise<boolean> => {
    const keyWords: Record<string, RegExp> = {
      "Its year": /Its council|Rule its year/,
      "Its stars": /Its stars/,
    };
    const titled = () =>
      k<string>(
        `(() => { const e = document.querySelector(".line-page-title"); return e && e.offsetParent ? e.textContent : ""; })()`,
      );
    if (!(await titled()) && keyWords[name]) await tapText(".line-layer button", keyWords[name]);
    if (!(await titled())) await tapText(".line-name");
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(300);
      const on = await k<string>(`globalThis.causalis.lineMode.state().page ?? ""`);
      const want = `story:${name.replace(/^Its /, "").toLowerCase()}`;
      if (on === want) return true;
      const order = ["cell", "body", "band", "village", "town", "realm", "year", "stars"],
        at = order.indexOf(on.replace("story:", "")),
        to = order.indexOf(want.replace("story:", ""));
      if (
        !(await tapText(".line-page .line-link", new RegExp(name))) &&
        !(await tapText(".line-page .line-link", at >= 0 && at < to ? /›\s*$/ : /^\s*‹/))
      )
        return false;
    }
    return false;
  };
  let ruled = 0,
    turns = 0,
    ageWait = 0,
    shipWords = 0,
    spentBetter = 0;
  /** A year of the realm ruled: its council's word (the first that can be done), then an age let pass on it, timed. */
  const ruleTick = async () => {
    // (At the stars, first its ruler's words toward a ship, on its stars' page: each that can be given, the topmost first,
    // a few an age, each read back with what it did to its way.)
    // (Its sparks spent on what its realm gets better at, from its goals' page, as a player finds them there.)
    if (await tapText(".line-clock")) {
      await page.waitForTimeout(600);
      if (await tapText(".line-page .line-spend-sparks:not([disabled])")) {
        await page.waitForTimeout(600);
        const t = await k<string>(
          `(() => { const b = [...document.querySelectorAll(".line-layer button")].find((b) => /✨1/.test(b.textContent ?? "") && !b.disabled); if (!b) return ""; b.click(); return b.textContent ?? ""; })()`,
        );
        await page.waitForTimeout(500);
        await shot(`better-realm-${Math.round(secs())}`);
        say(`${secs().toFixed(0)} s: BETTER its realm: ${t.trim() || "nothing could be spent"}`);
        await tapText(".line-layer button", /Not now/);
      }
      await closeTop();
    }
    const at = ((await state()) as unknown as { standing: string | null }).standing;
    if (at === "stars" && (await toStory("Its stars"))) {
      await page.waitForTimeout(900);
      for (let i = 0; i < 8; i++) {
        // (As a player reads them: a craft or a flight first, as listed; of the ways to machines, the one that brings most.)
        const what = await k<string>(
          `(() => { document.querySelectorAll("[data-ship-pick]").forEach((e) => e.removeAttribute("data-ship-pick")); const bs = [...document.querySelectorAll(".line-page .line-ship-word:not(.cannot)")].filter((b) => !b.querySelector("button")?.disabled); const many = (b) => { const m = /Does: ([0-9,]+) machines/.exec(b.textContent ?? ""); return m ? Number(m[1].replace(/,/g, "")) : -1; }; const b = bs.find((x) => many(x) < 0) ?? bs.sort((x, y) => many(y) - many(x))[0]; if (!b) return ""; b.querySelector("button").setAttribute("data-ship-pick", "1"); return b.querySelector(".line-council-what")?.textContent ?? ""; })()`,
        );
        if (!what) {
          if (i === 0)
            say(
              `${secs().toFixed(0)} s: SHIPWORD none can be given: ${await k<string>(`[...document.querySelectorAll(".line-page .line-ship-word")].map((b) => b.textContent).join(" | ").slice(0, 600)`)}`,
            );
          break;
        }
        await tapText('.line-page button[data-ship-pick="1"]');
        for (let j = 0; j < 20; j++) {
          await page.waitForTimeout(300);
          if (
            /Done:|turned back/.test(
              await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`),
            )
          )
            break;
        }
        shipWords++;
        say(
          `${secs().toFixed(0)} s: SHIPWORD ${shipWords} ${what}; told: ${await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`)}; way ${((await state()) as unknown as { starsWay: number | null }).starsWay}`,
        );
        if (shipWords === 1) await shot(`stars-shipword-${Math.round(secs())}`);
        // (Its ship sent on its ruler's word: seen under way on its stars' page, timed from the stars' start.)
        if (/Send your realm's ship/.test(what) && shipAt < 0) {
          await toStory("Its stars");
          await page.waitForTimeout(900);
          // (The whole page: its ships are told below its lacks and words, past what shownText keeps.)
          const text = (
            await k<string>(
              `(document.querySelector(".line-layer .line-card") ?? document.querySelector(".line-page"))?.textContent ?? ""`,
            )
          ).replace(/\s+/g, " ");
          if (/Under way|Come down/.test(text)) {
            shipAt = secs();
            await shot(`stars-ship-${Math.round(secs())}`);
            say(
              `${secs().toFixed(0)} s: SHIP sails, ${(shipAt - standingAt).toFixed(0)} s into its stars (by its ruler's word): ${/(Under way|Come down)[^.]*/.exec(text)?.[0] ?? ""}`,
            );
          } else say(`${secs().toFixed(0)} s: NOT under way after the word: ${text.slice(0, 300)}`);
          break;
        }
        await page.waitForTimeout(600);
      }
    }
    if (!(await toStory("Its year")))
      say(`${secs().toFixed(0)} s: NOT the year's page reached by taps`);
    await page.waitForTimeout(900);
    // (What the band did with its neighbours marks the council's like word: read as shown.)
    if (ruled === 0)
      say(
        `${secs().toFixed(0)} s: COUNCIL the people's way shown: ${await k<string>(`[...document.querySelectorAll(".line-council-way")].map((e) => e.closest(".line-council")?.querySelector(".line-council-what")?.textContent + " / " + e.textContent).join(" | ") || "none"`)}`,
      );
    // (A different word each year, as a player rules: the council's choices that can be done, taken in turn, so that its
    // words come in more than one way. Before, the first was always taken, and the realm's goal of three ways never met.)
    const pick = await k<number>(
      `(() => { const bs = [...document.querySelectorAll(".line-page .line-council:not(.cannot) button")].filter((b) => /Do it/.test(b.textContent ?? "") && !b.disabled); document.querySelectorAll("[data-pick]").forEach((b) => b.removeAttribute("data-pick")); if (!bs.length) return -1; bs[${ruled} % bs.length].setAttribute("data-pick", "1"); return bs.length; })()`,
    );
    const word = pick > 0 ? await tapText('.line-page button[data-pick="1"]') : null;
    await page.waitForTimeout(1500);
    say(
      `${secs().toFixed(0)} s: RULE word ${word ? "given" : "none to give"}: ${await shownText()}`,
    );
    // (Its counsel: a word more this year, where the page lets one be given.)
    if (word && (await toStory("Its year"))) {
      await page.waitForTimeout(700);
      const more = await tapText(
        ".line-page .line-council:not(.cannot) button:not([disabled])",
        /Do it/,
      );
      if (more) {
        await page.waitForTimeout(1500);
        say(
          `${secs().toFixed(0)} s: COUNSEL a word more this year given: ${(await shownText()).slice(0, 300)}`,
        );
      }
    }
    if (!(await toStory("Its year")))
      say(`${secs().toFixed(0)} s: NOT the year's page reached again by taps`);
    await page.waitForTimeout(900);
    const t0 = secs(),
      went =
        (await tapText(".line-page .line-link-go:not([disabled])", /next age/)) ??
        (await tapText(".line-page .line-link-go:not([disabled])", /Let a year pass/)) ??
        // (Its realm fallen: the years let pass until a realm holds its land, as the page offers.)
        (await tapText(".line-page .line-link-go:not([disabled])", /until a realm holds/));
    if (went && /until a realm holds/.test(went)) say(`${secs().toFixed(0)} s: REGAIN pressed`);
    for (let i = 0; i < 1200; i++) {
      await page.waitForTimeout(500);
      const t = await shownText();
      if (!/passes…|Years pass…/.test(t)) break;
      // (What the player watches meanwhile, now and then.)
      if (i % 40 === 39) say(`${secs().toFixed(0)} s: AGE watching: ${t}`);
    }
    const took = secs() - t0;
    ageWait += took;
    ruled++;
    const ages = await k<unknown[]>("globalThis.causalis.lineMode.ages?.() ?? []");
    say(
      `${secs().toFixed(0)} s: RULE ${ruled}: ${went ? String(went).trim() : "nothing pressed"}, ${took.toFixed(1)} s waited (all ${ageWait.toFixed(0)} s); ${await shownText()}; ages ${JSON.stringify(ages.at(-1) ?? null)}`,
    );
    await shot(`play-${String(++cards).padStart(2, "0")}-rule-${ruled}`);
    // (An age stopped at a turn among the realms about: answered on their page, a word that suits the people's way (✨)
    // where one can be given, else the first that can.)
    if (/A turn among the realms/.test(await shownText())) {
      turns++;
      say(`${secs().toFixed(0)} s: TURN ${turns}: ${(await shownText()).slice(0, 400)}`);
      if (await tapText(".line-card button", /The realms about yours/)) {
        await page.waitForTimeout(2500);
        const said =
          (await tapText(".line-page .line-others button:not([disabled])", /Ally/)) ??
          (await tapText(".line-page .line-others button:not([disabled])", /✨/)) ??
          (await tapText(".line-page .line-others button:not([disabled])"));
        await page.waitForTimeout(1500);
        say(
          `${secs().toFixed(0)} s: TURN answered: ${said ? String(said).trim() : "no word could be given"}; told: ${await k<string>(`document.querySelector(".line-said, .line-told")?.textContent ?? ""`)}; aim: ${await k<string>(`[...document.querySelectorAll(".line-page .line-fact-label")].find((e) => /Your aim/.test(e.textContent ?? ""))?.nextElementSibling?.textContent ?? "not shown"`)}`,
        );
      } else say(`${secs().toFixed(0)} s: NOT the realms' page reached from the turn`);
    }
    if (!(await closeTop())) say(`${secs().toFixed(0)} s: NOT closed by a tap after the age`);
  };
  /** A step of the band led: by night sleep; by day the hunters after a beast looked at, the seed, walked on and back. */
  const bandTick = async (g: St["goal"]) => {
    const b = await k<BandNow>("globalThis.causalis.lineMode.band()");
    if (!b) {
      await page.waitForTimeout(300);
      return;
    }
    const a = await acts(),
      act = (re: RegExp) => a.find((x) => re.test(x.label)),
      open = (id: string) =>
        !!g && g.goals.some((x) => x.id === id && (g.tally[x.id] ?? 0) < x.need - 1e-9);
    // (A raid back in the night, as told: its watchers' half where its line came home to rest.)
    const toldBand = await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`);
    if (/raided your camp/.test(toldBand) && !raidSeen) {
      raidSeen = true;
      say(`${secs().toFixed(0)} s: RAIDED back: ${toldBand}`);
      await shot("band-raided");
    }
    if (secs() - bandLog >= 30) {
      bandLog = secs();
      say(
        `${secs().toFixed(0)} s: band of ${b.people}, ${b.food.toFixed(1)} days of food, day ${b.day + 1} ${b.hour.toFixed(1)} h, born ${b.born}; ${b.takeable.length} beasts to take near; seed ${b.seed.length}; sprouted ${!!b.sprouted}; tally ${JSON.stringify(g?.tally ?? {})}`,
      );
    }
    const sleep = act(/Sleep/),
      hunt = act(/Hunt/),
      walk = act(/Walk on/),
      seed = act(/Seed/),
      sow = act(/Sow/),
      raise = act(/Raise/),
      reap = act(/Reap/),
      settleKey = act(/Settle/);
    // (The look moved by the keys: right is the meadow's +x, up its +z.)
    const lookTo = (x: number, z: number) => {
      const want: string[] = [],
        dx = x - b.look.x,
        dz = z - b.look.z;
      if (dx > 2) want.push("KeyD");
      if (dx < -2) want.push("KeyA");
      if (dz > 2) want.push("KeyW");
      if (dz < -2) want.push("KeyS");
      return want;
    };
    // (A neighbouring band to meet: the goals bar tapped, its link to the bands about, a feast where the food allows it,
    // else a raid; what came of it read off the screen.)
    if ((open("met") || open("bind")) && secs() - metTried > 40) {
      metTried = secs();
      await hold([]);
      await tapText(".line-clock");
      await page.waitForTimeout(500);
      const link = await tapText(".line-page .line-link", /bands about yours/);
      await page.waitForTimeout(500);
      // (Forced: its line came home to rest, and a neighbour raided, so that it raids back by night.)
      if (force) await k("globalThis.causalis.lineMode.setWay({ home: 3 })");
      const did = force
        ? ((await tapText(".line-page .line-raid:not([disabled])")) ??
          (await tapText(".line-page .line-feast:not([disabled])")))
        : ((await tapText(".line-page .line-feast:not([disabled])")) ??
          (await tapText(".line-page .line-raid")));
      await page.waitForTimeout(600);
      say(
        `${secs().toFixed(0)} s: NEIGHBOURS ${link ? "page reached" : "NOT reached by its link"}; pressed ${did?.trim() ?? "nothing"}; told: ${await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`)}; the page: ${await shownText()}`,
      );
      await uiCheck("the neighbours page");
      await shot(`band-neighbours-${Math.round(secs())}`);
      await tapText(".line-page-close");
      return;
    }
    // (Its store full and only a child to wait on: the day rested through, as a player with nothing to do would.)
    const restKey = act(/Rest/);
    if (
      restKey?.can &&
      (open("born") || open("grew") || b.settling) &&
      !open("hunt") &&
      !open("seed") &&
      !open("sprout")
    ) {
      await hold([]);
      await pressAct(restKey);
      say(
        `${secs().toFixed(0)} s: REST the day through, ${b.food.toFixed(1)} days of food, day ${b.day + 1}; tally ${JSON.stringify(g?.tally ?? {})}`,
      );
      await page.waitForTimeout(600);
      return;
    }
    if (sow?.can) {
      await hold([]);
      await pressAct(sow);
      await page.waitForTimeout(800);
      return;
    }
    // (Settling: to its grain, its homes raised, its harvest reaped, settled; the wait for its village timed.)
    if (b.village && villageAt < 0) {
      villageAt = secs();
      say(
        `${secs().toFixed(0)} s: VILLAGE ${b.village}, ${(villageAt - (settleFrom < 0 ? 0 : settleFrom)).toFixed(0)} s after the band was taught to sow (settled at ${settledAt.toFixed(0)} s; the years' run took ${(villageAt - settledAt).toFixed(1)} s)`,
      );
    }
    if (b.realm && realmAt < 0) {
      realmAt = secs();
      say(
        `${secs().toFixed(0)} s: REALM ${b.realm}, ${(realmAt - villageAt).toFixed(0)} s after its village (risen at ${risenAt.toFixed(0)} s; the years' run took ${(realmAt - risenAt).toFixed(1)} s)`,
      );
      // (What the story says comes next, page by page: the town, the realm, its year, its stars.)
      for (const at of ["Its realm", "Its year", "Its stars"]) {
        if (!(await toStory(at))) say(`${secs().toFixed(0)} s: NOT ${at} reached by taps`);
        await page.waitForTimeout(700);
        say(
          `${secs().toFixed(0)} s: ${at}: ${(await k<string>(`document.querySelector(".line-page")?.textContent ?? ""`)).replace(/\s+/g, " ").slice(0, 300)}`,
        );
      }
      await closeTop();
    }
    if (b.rising && !b.realm) {
      const buildKey = act(/Build/),
        rise = act(/Rise/);
      // (Its village grown by a choice on the Build card: its hall first, then a field by day, else a home.)
      if (buildKey?.can && !(rise?.can && !open("grow"))) {
        await hold([]);
        await pressAct(buildKey);
        await page.waitForTimeout(600);
        const card = await shownText();
        const chose =
          (await tapText(".line-layer .line-card-go:not([disabled])", /Its hall/)) ??
          (await tapText(".line-layer .line-card-go:not([disabled])", /A field/)) ??
          (await tapText(".line-layer .line-card-go:not([disabled])", /A home/)) ??
          (await tapText(".line-layer button", /Not now/));
        await page.waitForTimeout(400);
        // (Its village seen as it grows: its new homes and fields drawn, not only counted.)
        if (chose && !/Not now/.test(chose) && ++builds <= 8) {
          await page.waitForTimeout(builds > 6 ? 30000 : 0);
          // (Looked at from its camp, its village about it.)
          await k(
            `(() => { const m = globalThis.causalis.lineMode, s = m.band(); if (s?.sprouted) m.bandLook(s.sprouted.x, s.sprouted.z); })()`,
          );
          await page.waitForTimeout(1200);
          await shot(`rising-build-${builds}`);
        }
        say(
          `${secs().toFixed(0)} s: BUILD chose ${String(chose).trim()}; told: ${await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`)}; the card: ${card.slice(0, 260)}; tally ${JSON.stringify(g?.tally ?? {})}`,
        );
        return;
      }
      for (const [o, what] of [[rise, "rise"]] as const)
        if (o?.can) {
          await hold([]);
          await pressAct(o);
          say(
            `${secs().toFixed(0)} s: ${what} (hall ${b.hall}, born ${b.born}, day ${b.day + 1}; tally ${JSON.stringify(g?.tally ?? {})})`,
          );
          if (what === "rise") risenAt = secs();
          await page.waitForTimeout(what === "rise" ? 1500 : 600);
          return;
        }
      // (Its goals: kills brought home, and children, which a full store three days running brings. A beast the hunters
      // could take looked at first, as by the band's camp.)
      if (!hunt?.can && open("hunt") && b.takeable.length && !b.going) {
        const want = lookTo(b.takeable[0]!.x, b.takeable[0]!.z);
        if (want.length) {
          await hold(want);
          await page.waitForTimeout(250);
          return;
        }
      }
      if (hunt?.can && (open("hunt") || b.food < 6)) {
        await hold([]);
        await pressAct(hunt);
        await page.waitForTimeout(600);
        return;
      }
    }
    if (b.settling && !b.village) {
      if (settleFrom < 0) {
        settleFrom = secs();
        say(`${secs().toFixed(0)} s: SETTLING begun`);
      }
      for (const [o, what] of [
        [settleKey, "settle"],
        [reap, "reap"],
        [raise, "raise"],
      ] as const)
        if (o?.can) {
          await hold([]);
          await pressAct(o);
          say(
            `${secs().toFixed(0)} s: ${what} (homes ${b.homes?.done}/${b.homes?.of}, ripe in ${b.ripeIn}, day ${b.day + 1})`,
          );
          if (what === "settle") settledAt = secs();
          await page.waitForTimeout(what === "settle" ? 1500 : 600);
          return;
        }
      if (sleep?.can && !b.settledAt) {
        await hold([]);
        await pressAct(sleep);
        await page.waitForTimeout(1500);
        return;
      }
      if (!b.settledAt && !b.going && b.sprouted) {
        const want = lookTo(b.sprouted.x, b.sprouted.z);
        if (!want.length && walk?.can) {
          await hold([]);
          await pressAct(walk);
          say(`${secs().toFixed(0)} s: walked to its grain`);
          return;
        }
        if (want.length) {
          await hold(want);
          await page.waitForTimeout(150);
          return;
        }
      }
    }
    if (sleep?.can) {
      await hold([]);
      await pressAct(sleep);
      await page.waitForTimeout(1500);
      return;
    }
    if (b.grain && open("seed") && !b.grass && seed) {
      await pressAct(seed);
      return;
    }
    // (Seed dropped by the fire some days: walked on, then back to the old camp a few days on.)
    const old = b.seed.find((x) => x.n >= 3 && Math.hypot(x.x - b.camp.x, x.z - b.camp.z) >= 10);
    if (b.grain && open("sprout") && !b.going) {
      const here = b.seed.find((x) => x.n >= 3 && Math.hypot(x.x - b.camp.x, x.z - b.camp.z) < 10);
      if (here && walkedOnAt < 0) {
        const to = { x: b.camp.x + 50, z: b.camp.z };
        const want = lookTo(to.x, to.z);
        if (!want.length && walk?.can) {
          await hold([]);
          await pressAct(walk);
          walkedOnAt = b.day;
          say(`${secs().toFixed(0)} s: walked on from the camp where seed was dropped`);
          return;
        }
        if (want.length) {
          await hold(want);
          await page.waitForTimeout(150);
          return;
        }
      } else if (old && walkedOnAt >= 0 && b.day - walkedOnAt >= 3) {
        const want = lookTo(old.x, old.z + 6);
        if (!want.length && walk?.can) {
          await hold([]);
          await pressAct(walk);
          walkedOnAt = 1e9;
          say(`${secs().toFixed(0)} s: walked back to the old camp`);
          return;
        }
        if (want.length) {
          await hold(want);
          await page.waitForTimeout(150);
          return;
        }
      }
    }
    if ((open("hunt") || b.food < 3) && hunt) {
      if (hunt.can) {
        await hold([]);
        await pressAct(hunt);
        await page.waitForTimeout(600);
        return;
      }
      const q = b.takeable[0];
      if (q && !/being cut up|walking on/.test(hunt.words)) {
        await hold(lookTo(q.x, q.z));
        await page.waitForTimeout(150);
        return;
      }
    }
    await hold([]);
    await page.waitForTimeout(300);
  };
  // —— What a player sees, read as the play goes: the HUD's overlaps and small targets, the creatures in view drawn, and
  // whether the screen says what to eat and where it is.
  const READ = hudRead(
      [
        {
          a: ".line-flash",
          b: "*",
          why: "the hurt's red at the screen's edges, the whole screen's, taking no touch: the scene's own",
        },
      ],
      1,
    ),
    uiSeen = new Set<string>(),
    defects: string[] = [],
    defect = (what: string) => {
      if (defects.includes(what)) return;
      defects.push(what);
      say(`DEFECT ${what}`);
    };
  /** The HUD read where the player is now: what lies over what, what a finger cannot reach, what is under a fingertip. */
  const uiCheck = async (where: string) => {
    if (uiSeen.has(where)) return;
    uiSeen.add(where);
    await page.waitForTimeout(350);
    const r = await k<HudRead>(READ),
      small = phone ? r.small.filter((x) => /line-/.test(x)) : [];
    say(
      `UI ${where}: ${r.overlaps.length} overlaps, ${r.covered.length} covered, ${r.off.length + r.gone.length} off the screen, ${small.length} under 44 px${phone ? "" : " (not read on a desk)"}`,
    );
    for (const o of r.overlaps.slice(0, 4)) defect(`${view.name} ${where}: overlap ${o}`);
    for (const o of r.covered.slice(0, 4)) defect(`${view.name} ${where}: covered ${o}`);
    for (const o of [...r.off, ...r.gone].slice(0, 4))
      defect(`${view.name} ${where}: off the screen ${o}`);
    for (const o of small.slice(0, 6)) defect(`${view.name} ${where}: under 44 px ${o}`);
    if (r.overlaps.length || r.covered.length || small.length)
      await shot(`ui-${where.replace(/[^a-z0-9]+/gi, "-")}`);
  };
  type Shown = {
    stage: string;
    beasts?: number;
    inView?: number;
    gone?: number;
    buried?: number;
    buriedTall?: number;
    cap?: number;
    through?: number;
    folk?: number;
    cells?: number;
    drawn?: number;
    motes?: number;
    motesDrawn?: number;
  };
  /** Draw the eye near (in < 0) or stand it off, as a player does: the wheel on a desk, two fingers on a phone. */
  const zoomBy = async (way: number) => {
    const vw = view.options.viewport.width,
      vh = view.options.viewport.height;
    if (!phone) {
      await page.mouse.move(vw * 0.6, vh * 0.45);
      for (let i = 0; i < 7; i++) {
        await page.mouse.wheel(0, 120 * way);
        await page.waitForTimeout(60);
      }
      return;
    }
    await lift();
    const cx = vw * 0.62,
      cy = vh * 0.45,
      from = way < 0 ? 30 : 150,
      to = way < 0 ? 150 : 30,
      pts = (r: number) => [
        { x: cx - r / 2, y: cy - r / 3, id: 1 },
        { x: cx + r / 2, y: cy + r / 3, id: 2 },
      ],
      send = (type: Touch, r: number | null) =>
        cdp!.send("Input.dispatchTouchEvent", {
          type,
          touchPoints:
            r === null ? [] : pts(r).map((p) => ({ ...p, radiusX: 8, radiusY: 8, force: 1 })),
        });
    await send("touchStart", from);
    for (let i = 1; i <= 8; i++) {
      await send("touchMove", from + ((to - from) * i) / 8);
      await page.waitForTimeout(40);
    }
    await send("touchEnd", null);
  };
  const looked = new Set<string>();
  let landLookFrom = -1,
    landHuntTried = false;
  /** Shots near, middling and far on the nearest beast (or the band's look on one), the eye let settle at each. */
  const looksAt = async (label: string) => {
    if (!looks || looked.has(label)) return;
    looked.add(label);
    const aim = async () => {
      for (let i = 0; i < 8; i++) {
        if (label.startsWith("body")) {
          const ee = await k<(Eyes & { near: Spot | null }) | null>(
              "globalThis.causalis.lineMode.beastEyes()",
            ),
            // (At a threatened home, toward the hunter there, to see what marks it; else the nearest beast.)
            to = (/threatened|hunter/.test(label) ? ee?.threat : null) ?? ee?.near,
            stop = /threatened|hunter/.test(label) ? 9 : 4;
          await hold(
            ee && to && to.d > stop ? [...new Set(["KeyW", ...steerTo(ee.yaw, to.dx, to.dz)])] : [],
          );
        } else {
          const b = await k<BandNow>("globalThis.causalis.lineMode.band()"),
            q = b?.takeable[0];
          if (b && q) {
            const dx = q.x - b.look.x,
              dz = q.z - b.look.z,
              want: string[] = [];
            if (dx > 1) want.push("KeyD");
            if (dx < -1) want.push("KeyA");
            if (dz > 1) want.push("KeyW");
            if (dz < -1) want.push("KeyS");
            await hold(want);
          }
        }
        await page.waitForTimeout(200);
      }
      await hold([]);
      await page.waitForTimeout(600);
    };
    const tag = label.replace(/[^a-z0-9]+/gi, "-");
    await zoomBy(-1);
    await aim();
    await shot(`looks-${tag}-near`);
    await zoomBy(1);
    await aim();
    await shot(`looks-${tag}-mid`);
    await zoomBy(1);
    await aim();
    await shot(`looks-${tag}-far`);
    await zoomBy(-1);
    say(`${secs().toFixed(0)} s: LOOKS ${label}: near, middling and far shot`);
  };
  const dollied = new Set<string>();
  /**
   * The eye brought past the figures near, every frame read: drawn near (wheel or two fingers), the body walked or swum to
   * the nearest other and past it (the cell swum along, the band's look moved over a beast), and stood off again. A figure
   * in the eye's sight with nothing of it drawn, in any frame, fails it.
   */
  const dolly = async (label: string) => {
    if (dollied.has(label)) return;
    dollied.add(label);
    const zoomNow = async () =>
      (await k<{ zoom?: number }>("globalThis.causalis.lineMode.state()")).zoom ?? 1;
    // (Stood off first where a look before left the eye as near as it goes: else there is no nearer to draw it.)
    if ((await zoomNow()) < 0.6) await zoomBy(1);
    const z0 = await zoomNow();
    const frames = page.evaluate(
      `new Promise((res) => { const out = []; const t0 = performance.now(); const tick = () => { const s = globalThis.causalis.lineMode.shown?.(); if (s) out.push(s); if (performance.now() - t0 < 7000) requestAnimationFrame(tick); else res(out); }; requestAnimationFrame(tick); })`,
    ) as Promise<Shown[]>;
    await zoomBy(-1);
    const z1 = await zoomNow();
    let closest = Infinity;
    for (let i = 0; i < 24; i++) {
      if (label.startsWith("body")) {
        const ee = await k<(Eyes & { near: Spot | null }) | null>(
          "globalThis.causalis.lineMode.beastEyes()",
        );
        if (ee?.near) {
          closest = Math.min(closest, ee.near.d);
          await hold(
            ee.near.d > 1.5
              ? [...new Set(["KeyW", ...steerTo(ee.yaw, ee.near.dx, ee.near.dz)])]
              : ["KeyW"],
          );
        } else await hold(["KeyW"]);
      } else if (label.startsWith("band")) {
        const b = await k<BandNow>("globalThis.causalis.lineMode.band()"),
          q = b?.takeable[0];
        if (b && q) {
          const dx = q.x - b.look.x,
            dz = q.z - b.look.z;
          closest = Math.min(closest, Math.hypot(dx, dz));
          const want: string[] = [];
          if (dx > 1) want.push("KeyD");
          if (dx < -1) want.push("KeyA");
          if (dz > 1) want.push("KeyW");
          if (dz < -1) want.push("KeyS");
          await hold(want.length ? want : ["KeyD"]);
        } else await hold(["KeyD"]);
      } else await hold([["KeyW", "KeyD", "KeyS", "KeyA"][Math.floor(i / 6) % 4]!]);
      if (i === 10) await shot(`dolly-${label.replace(/[^a-z0-9]+/gi, "-")}`);
      await page.waitForTimeout(200);
    }
    await hold([]);
    await zoomBy(1);
    const fr = await frames,
      gone = fr.filter((x) =>
        x.stage === "cell"
          ? (x.drawn ?? 0) < (x.cells ?? 0) || (x.motesDrawn ?? 0) < (x.motes ?? 0)
          : (x.gone ?? 0) > 0,
      ).length,
      inView = fr.map((x) => x.inView ?? x.cells ?? 0),
      buried = fr.filter((x) => (x.buried ?? 0) > 0).length;
    say(
      `DOLLY ${label}: ${fr.length} frames (${[...new Set(fr.map((x) => x.stage))].join("/")}), eye drawn near ${z0.toFixed(2)} -> ${z1.toFixed(2)}, within ${closest === Infinity ? "?" : closest.toFixed(1)} m of the nearest, ${Math.min(...inView)}-${Math.max(...inView)} figures in view, ${gone} frames with a figure in view not drawn, ${buried} with one sunk in the grass (most ${Math.max(0, ...fr.map((x) => x.buried ?? 0))}; the sward drawn ${(Math.min(...fr.map((x) => x.cap ?? 0.058)) * 1000).toFixed(0)}-${(Math.max(...fr.map((x) => x.cap ?? 0.058)) * 1000).toFixed(0)} mu tall; at the old 58 mu sward ${fr.filter((x) => (x.buriedTall ?? 0) > 0).length} frames would have one sunk), ${fr.filter((x) => (x.through ?? 0) > 0).length} with one seen through`,
    );
    if (gone)
      defect(
        `${view.name} dolly ${label}: ${gone} of ${fr.length} frames with a figure in view not drawn`,
      );
    if (buried)
      defect(
        `${view.name} dolly ${label}: ${buried} of ${fr.length} frames with a figure sunk in the grass`,
      );
    if (!fr.length) defect(`${view.name} dolly ${label}: no frames read`);
    if (z1 > z0 - 0.05)
      defect(
        `${view.name} dolly ${label}: the eye could not be drawn near (${phone ? "two fingers" : "the wheel"})`,
      );
  };
  /** What the screen says the body eats, and whether its food is marked on the screen or pointed to (each body's start). */
  const foodTold = new Map<string, { at: number; marked: number; words: string; late: boolean }>();
  const readFoodTold = async (key: string, since: number) => {
    let r = foodTold.get(key);
    if (r && r.marked >= 0) return;
    const f = await k<{ pointer: { on: boolean } | null; spots: number } | null>(
        "globalThis.causalis.lineMode.beastFood()",
      ),
      arrow = await k<boolean>(
        `(() => { const e = document.querySelector(".line-toward"); return !!(e && !e.hidden && e.offsetParent); })()`,
      ),
      words = (
        await k<string>(
          `[".line-strip", ".line-told", ".line-coach", ".line-now-said"].map((q) => { const e = document.querySelector(q); return e && e.offsetParent ? e.textContent : ""; }).join(" | ")`,
        )
      )
        .replace(/\s+/g, " ")
        .slice(0, 240);
    if (!r) {
      r = { at: since, marked: -1, words, late: false };
      foodTold.set(key, r);
      say(`${secs().toFixed(0)} s: FOOD TOLD (${key}) at its start: ${words}`);
    }
    // (A swimmer's food is the water's, drawn drifting all about it where there is any: marked by being there.)
    const e = await k<Eyes>("globalThis.causalis.lineMode.beastEyes()"),
      drift = e?.feed === "swim" && (e.pond ?? 0) > 0.05;
    // (Food lit where it lies on the screen counts as marked, as the coming-ashore check counts it.)
    if (f?.pointer?.on || (f?.spots ?? 0) > 0 || arrow || drift) {
      r.marked = secs() - since;
      say(
        `${secs().toFixed(0)} s: FOOD MARKED (${key}) ${r.marked.toFixed(1)} s in: ${f?.pointer?.on ? "a light on the screen" : (f?.spots ?? 0) > 0 ? "food lit where it lies" : arrow ? "the edge arrow" : `the water's specks drawn about it (${e!.pond!.toFixed(2)})`} (${f?.spots ?? 0} spots)`,
      );
    } else if (secs() - since > 15 && !r.late) {
      r.late = true;
      defect(`${view.name} ${key}: no food marked on the screen nor pointed to in its first 15 s`);
    }
  };
  while (secs() < minutes * 60) {
    const s = await state();
    if (!s.on) {
      say(`${secs().toFixed(0)} s: the mode is off`);
      break;
    }
    if (s.ended) {
      taken++;
      await page.waitForTimeout(500);
      continue;
    }
    // (--skip: a minute of each stage played, then the god's hand by its key on the goals' page; where it came to, timed.)
    const standingNow = (s as unknown as { standing: string | null }).standing;
    if (until && standingNow === until) {
      say(`${secs().toFixed(0)} s: UNTIL ${until} reached: the line kept, its world saved`);
      stageTimes.push(`${lastStanding} ${(secs() - standingAt).toFixed(0)} s`);
      lastStanding = until;
      standingAt = secs();
      await k("globalThis.causalis.lineMode.keep()");
      break;
    }
    if (standingNow !== lastStanding) {
      if (lastStanding) say(`${secs().toFixed(0)} s: STANDING ${lastStanding} -> ${standingNow}`);
      if (lastStanding) stageTimes.push(`${lastStanding} ${(secs() - standingAt).toFixed(0)} s`);
      // (Each step's moment: the line's road on its card, as each was shown, read in the page as it comes.)
      if (!stepWatch) {
        stepWatch = true;
        await k(`(() => {
          const g = globalThis;
          g.__steps = [];
          new MutationObserver(() => {
            for (const e of document.querySelectorAll(".line-steps")) {
              if (e.dataset.seen) continue;
              e.dataset.seen = "1";
              const box = e.closest(".line-card");
              g.__steps.push({
                at: e.getAttribute("aria-label"),
                title: box?.querySelector("h2, .line-card-head")?.textContent ?? "",
                became: [...(box?.querySelectorAll("dt") ?? [])].find((d) => /You became/.test(d.textContent ?? ""))?.nextElementSibling?.textContent ?? "",
                carried: [...(box?.querySelectorAll("dt") ?? [])].filter((d) => /Carried|way/.test(d.textContent ?? "")).map((d) => d.textContent + ": " + d.nextElementSibling?.textContent).join(" | "),
              });
            }
          }).observe(document.body, { childList: true, subtree: true });
          return true;
        })()`);
      }
      if (await k<boolean>(`!!document.querySelector(".line-layer:not([hidden]) .line-steps")`))
        await uiCheck(`step into ${standingNow}`);
      lastStanding = standingNow;
      standingAt = secs();
      standingDeaths = (await k<string[]>("globalThis.causalis.lineMode.deaths()")).length;
    }
    // (At the stars: the peoples among them met by taps, the first word that can be given, a year let pass, and what
    // came of it read off the screen.)
    if (standingNow === "stars" && !othersTried && secs() - standingAt > 5) {
      othersTried = true;
      await hold([]);
      if (await k<boolean>(`!!document.querySelector(".line-layer:not([hidden]) .line-page")`))
        await closeTop();
      await page.waitForTimeout(400);
      await tapText(".line-clock");
      await page.waitForTimeout(600);
      const link = await tapText(".line-page .line-link", /peoples among your stars/);
      await page.waitForTimeout(1500);
      say(
        `${secs().toFixed(0)} s: OTHERS page ${link ? "reached" : "NOT reached by its link"}: ${await shownText()}`,
      );
      await uiCheck("the peoples among the stars");
      await shot(`stars-others-${Math.round(secs())}`);
      const word =
        (await tapText(".line-page .line-other-greet:not([disabled])")) ??
        (await tapText(".line-page .line-other-gift:not([disabled])")) ??
        (await tapText(".line-page .line-other-ally:not([disabled])")) ??
        (await tapText(".line-page .line-other-fight:not([disabled])"));
      await page.waitForTimeout(1500);
      say(
        `${secs().toFixed(0)} s: OTHERS word ${word?.trim() ?? "none could be given"}; told: ${await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`)}`,
      );
      if (await tapText(".line-page .line-others-year:not([disabled])")) {
        for (let i = 0; i < 60; i++) {
          await page.waitForTimeout(500);
          if (await k<boolean>(`!!document.querySelector(".line-others-year:not([disabled])")`))
            break;
        }
        say(
          `${secs().toFixed(0)} s: OTHERS a year on; told: ${await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`)}; goals ${JSON.stringify((await state()).goal ?? null).slice(0, 200)}`,
        );
      }
      await closeTop();
      continue;
    }
    // (Its way to a ship, read as the years go: the goal's count, and once the stars' page for what each lack waits on.)
    if (standingNow === "stars" && secs() - wayAt > 45) {
      wayAt = secs();
      const way = (await state()) as unknown as { starsWay: number | null };
      say(`${secs().toFixed(0)} s: WAY to a ship ${way.starsWay ?? "not read yet"} of 100`);
      // (Its way made: a star chosen for its next ship on its stars' page, as the goal asks, and the years let pass
      // until it sails; when it did, told.)
      if (way.starsWay === 100 && shipAt < 0) {
        await hold([]);
        if (await toStory("Its stars")) {
          await page.waitForTimeout(700);
          const asked = await tapText(".line-page .line-link", /Send our next ship here/);
          await page.waitForTimeout(1200);
          // (Its ship sent now on its ruler's word where it can be; else the years let pass until it sails.)
          await page.waitForTimeout(800);
          const sent = await tapText(
            ".line-page .line-ship-word:not(.cannot) button:not([disabled])",
          );
          if (sent) {
            await page.waitForTimeout(2500);
            say(
              `${secs().toFixed(0)} s: SAIL word given: ${await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`)}`,
            );
          } else
            say(
              `${secs().toFixed(0)} s: SAIL word not to be given: ${await k<string>(`[...document.querySelectorAll(".line-page .line-ship-word")].map((b) => b.textContent).join(" | ").slice(0, 400)`)}`,
            );
          const ran = sent
            ? null
            : await tapText(".line-page button:not([disabled])", /until it sails/);
          say(
            `${secs().toFixed(0)} s: ASK ${asked ? "a star chosen" : "NO star to choose"}${ran ? "; the years let pass until it sails" : ""}`,
          );
          if (!asked) {
            await shot(`stars-no-ask-${Math.round(secs())}`);
            say(
              `${secs().toFixed(0)} s: STARS PAGE (no ask): ${(await k<string>(`document.querySelector(".line-page")?.textContent ?? ""`)).replace(/\s+/g, " ").slice(0, 1500)}`,
            );
          }
          for (let i = 0; ran && i < 600; i++) {
            await page.waitForTimeout(500);
            if (!/passes…|Years pass…|under way…/i.test(await shownText())) break;
          }
          await toStory("Its stars");
          await page.waitForTimeout(800);
          const text = await shownText();
          if (/Under way|Come down/.test(text)) {
            shipAt = secs();
            await shot(`stars-ship-${Math.round(secs())}`);
            say(
              `${secs().toFixed(0)} s: SHIP sails, ${(shipAt - standingAt).toFixed(0)} s into its stars: ${text.slice(0, 300)}`,
            );
          }
          await closeTop();
        }
        continue;
      }
      if (!waySeen && !s.layer) {
        waySeen = true;
        await hold([]);
        if (await toStory("Its stars")) {
          await page.waitForTimeout(700);
          await shot(`stars-way-${Math.round(secs())}`);
          await uiCheck("the stars' way to a ship");
          say(`${secs().toFixed(0)} s: STARS PAGE: ${(await shownText()).slice(0, 900)}`);
          await closeTop();
        } else say(`${secs().toFixed(0)} s: NOT its stars' page reached by taps`);
        continue;
      }
    }
    if (skip && standingNow === "stars" && secs() - standingAt > 20) {
      say(`${secs().toFixed(0)} s: SKIP at the stars, the last stage: the run is done`);
      await uiCheck("the stars by the hand");
      break;
    }
    // (In its realm a page of its story stays open between years: put away, as a player would, to reach the goals bar.)
    if (skip && s.layer && standingNow === "realm" && secs() - standingAt > skipEvery) {
      // (An age's card has no close of its own: its stars' page, which has, is opened from it.)
      if (!(await closeTop())) await tapText(".line-layer button", /Its stars/);
      continue;
    }
    if (skip && !s.layer && standingNow && secs() - standingAt > skipEvery) {
      await hold([]);
      const dn =
        (await k<string[]>("globalThis.causalis.lineMode.deaths()")).length - standingDeaths;
      say(
        `${secs().toFixed(0)} s: SKIP from ${standingNow} after ${(secs() - standingAt).toFixed(0)} s played there (${dn} deaths there)`,
      );
      if (!(await tapText(".line-clock"))) say("NOT the checklist to be tapped");
      await page.waitForTimeout(500);
      await uiCheck(`goals page at ${standingNow}`);
      const hk = await tapText(".line-hand");
      if (!hk) {
        say(`DEFECT ${view.name} no god's-hand key on the goals page at ${standingNow}`);
        defect(`${view.name} no god's-hand key on the goals page at ${standingNow}`);
        standingAt = secs();
        await tapText(".line-page-close");
        continue;
      }
      const h0 = secs(),
        moves0 = (await k<{ hand: unknown[] }>("globalThis.causalis.lineMode.state()")).hand.length;
      // (Done when the hand's move is kept: a body's age to the next stands in the same stage.)
      for (let i = 0; i < 1200; i++) {
        await page.waitForTimeout(250);
        const st = await k<{ standing: string | null; hand: unknown[] }>(
          "globalThis.causalis.lineMode.state()",
        );
        const busy = await k<boolean>(
          `/carries your line on|Years pass|The god's hand…/.test(document.querySelector(".line-layer .line-card h3")?.textContent ?? "")`,
        );
        if ((st.standing !== standingNow || st.hand.length > moves0) && !busy) break;
        if (i > 120 && !busy && st.hand.length === moves0) {
          say(`${secs().toFixed(0)} s: HAND came to nothing in 30 s (standing ${st.standing})`);
          defect(`${view.name} the god's hand from ${standingNow} came to nothing`);
          break;
        }
      }
      // (A move within a stage starts its minute again.)
      standingAt = secs();
      const told = await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`);
      say(
        `${secs().toFixed(0)} s: HAND pressed (${hk.trim()}), ${(secs() - h0).toFixed(1)} s; told: ${told}`,
      );
      await shot(`hand-${String(++cards).padStart(2, "0")}-from-${standingNow}`);
      continue;
    }
    // (Its realm come: its years ruled, a word a year, and an age let pass on each word, timed.)
    if (realmAt >= 0) {
      await ruleTick();
      continue;
    }
    const g = s.goal;
    if (g) {
      const key = `${g.stage} ${g.step}`;
      if (key !== stepKey) {
        stepKey = key;
        steps.push({ at: secs(), what: `${key}: ${g.goals.map((x) => x.words).join(" · ")}` });
        say(
          `${secs().toFixed(0)} s, gen ${s.gen + 1}: step ${key}: ${g.goals.map((x) => x.words).join(" · ")}`,
        );
      }
      const d = g.gen ? `${g.gen.n}: ${g.gen.dare.words} (${g.gen.hap})` : "";
      if (d && d !== dareKey) {
        dareKey = d;
        dares.push(`${g.gen!.dare.words} (${g.gen!.hap})`);
      }
      if (g.stage !== stage) {
        if (stage) say(`${secs().toFixed(0)} s: the ${stage} stage passed (now ${g.stage})`);
        stage = g.stage;
        await shot(`play-${String(++cards).padStart(2, "0")}-stage-${g.stage}`);
        stageAt = secs();
        await uiCheck(`stage ${g.stage}`);
      }
      // (Each generation's goals and dare, to see whether they vary.)
      const gk = g.gen ? `${g.stage} ${g.step} ${g.gen.n}` : "";
      if (gk && gk !== lastGen) {
        lastGen = gk;
        say(
          `${secs().toFixed(0)} s: ${g.stage} step ${g.step} generation ${g.gen!.n + 1}: goals ${g.goals.map((x) => x.words).join(" · ")}; dare ${g.gen!.dare.words}${g.gen!.hap !== "calm" ? ` (${g.gen!.hap})` : ""}`,
        );
      }
    }
    // (Its deaths as they come, and their cause.)
    const deaths = await k<string[]>("globalThis.causalis.lineMode.deaths()");
    while (deathsSeen < deaths.length) say(`${secs().toFixed(0)} s: DEATH ${deaths[deathsSeen++]}`);
    // (Stuck a while — no goal counted, no step — What now? asked, as a player would, and its words kept.)
    const offered = (s as unknown as { offered: number }).offered,
      // (Progress: a step, a goal met, a generation: eating on toward nothing met is not progress.)
      pk = JSON.stringify([
        g?.stage,
        g?.step,
        g ? g.goals.filter((x) => (g.tally[x.id] ?? 0) >= x.need - 1e-9).length : 0,
        s.gen,
      ]);
    if (pk !== progressKey) {
      [progressKey, progressAt] = [pk, secs()];
      tallyAt = JSON.stringify(g?.tally ?? {});
    }
    const stuckAfter = full ? 20 : 45;
    if (!s.layer && !offered && secs() - progressAt > stuckAfter && secs() - askedAt > stuckAfter) {
      askedAt = secs();
      await tapText(".line-now");
      await page.waitForTimeout(300);
      const w = await k<string>(`document.querySelector(".line-now-said")?.textContent ?? ""`);
      asked.push(`${secs().toFixed(0)} s (${g?.stage} ${g?.step}): ${w}`);
      // (Whether anything could be pressed meanwhile: a wait with nothing to do, or one where the player could act.)
      const canPress = (await acts()).filter((x) => x.can).map((x) => x.label);
      if (full)
        say(
          `${secs().toFixed(0)} s: WAIT ${(secs() - progressAt).toFixed(0)} s with no goal met (${g?.stage} ${g?.step}), ${JSON.stringify(g?.tally ?? {}) === tallyAt ? "IDLE: no goal's count moved since" : "its goals' counts moving"}; could press: ${canPress.join(", ") || "nothing"}`,
        );
      if (!w.trim()) defect(`What now? said nothing at ${g?.stage} ${g?.step}`);
      // (Moved since the last asked, or not: idle these 20 s.)
      tallyAt = JSON.stringify(g?.tally ?? {});
      say(
        `${secs().toFixed(0)} s: stuck ${(secs() - progressAt).toFixed(0)} s; What now? says: ${w}`,
      );
    }
    // (A body to found, or a young one to go on in: the one whose card says it suits its way very well, else the first.)
    if (
      offered > 0 ||
      (await k<boolean>(`[...document.querySelectorAll(".line-body")].some((e) => e.offsetParent)`))
    ) {
      await hold([]);
      await shot(`play-${String(++cards).padStart(2, "0")}-bodies`);
      say(
        `${secs().toFixed(0)} s: offered ${(
          await k<string[]>(
            `[...document.querySelectorAll(".line-body")].map((e) => (e.querySelector("strong")?.textContent ?? "") + " · " + (e.querySelector(".line-daughter-nums")?.textContent ?? ""))`,
          )
        ).join(" | ")}`,
      );
      // (--diet: one that eats that first; --ashore: one that walks on land, where any is offered.)
      // (What its cells carried into the bodies offered, as each card says it.)
      for (const said of await k<string[]>(
        `[...document.querySelectorAll(".line-body")].map((e) => (e.textContent ?? "").match(/(from its cells[^.]*|✨ the way its cells lived[^.]*)/g)?.join(" / ") ?? "").filter(Boolean)`,
      ))
        say(`${secs().toFixed(0)} s: CELLS CARRIED: ${said.slice(0, 300)}`);
      // (--ashore: while it lives in the water, the young that comes onto the land first.)
      const wet =
        (await k<{ feed: string } | null>("globalThis.causalis.lineMode.beastEyes()"))?.feed ===
        "swim";
      const t =
        (ashore && wet
          ? await tapText(
              ".line-body",
              /crept out onto the land|crawler of the land|walker|grazer|small hunter/i,
            )
          : null) ??
        (grow === "meat"
          ? ((await tapText(".line-body", /gut came to take flesh|eats meat/)) ??
            (await tapText(".line-body", /grew larger/)))
          : grow === "leaves"
            ? ((await tapText(".line-body", /reached up|eats leaves/)) ??
              (await tapText(".line-body", /grew larger/)))
            : grow === "size"
              ? await tapText(".line-body", /grew larger/)
              : null) ??
        (dietWant ? await tapText(".line-body", new RegExp(`eats [^·]*${dietWant}`)) : null) ??
        (ashore
          ? await tapText(
              ".line-body",
              /walker|crawler of the land|land crawler|grazer|small hunter|on land|ashore/i,
            )
          : null) ??
        (await tapText(".line-body", /very well/)) ??
        (await tapText('.line-body[data-body="0"]'));
      say(`${secs().toFixed(0)} s: chose ${t?.replace(/\s+/g, " ").slice(0, 80)}`);
      // (--as: each new body remade again till its land checks are done.)
      if (!landDone) asDone = false;
      aimed = null;
      range = Math.random() * Math.PI * 2;
      await page.waitForTimeout(1500);
      continue;
    }
    if (s.layer) {
      await hold([]);
      if (s.choosing > 0) {
        // (The daughter whose card says she is toward the next step; else the first.)
        await shot(`play-${String(++cards).padStart(2, "0")}-daughters`);
        const t =
          (await tapText(".line-daughter", /Toward your next step/)) ??
          (await tapText('.line-daughter[data-daughter="0"]'));
        say(`${secs().toFixed(0)} s: chose ${t?.replace(/\s+/g, " ").slice(0, 70)}`);
        continue;
      }
      await shot(
        `play-${String(++cards).padStart(2, "0")}-${(s.layer.split(" ")[0] ?? "card").replace(/[^a-z-]/g, "")}`,
      );
      await uiCheck(`card ${s.layer.split(" ").slice(1).join(" ") || s.layer}`);
      say(
        `${secs().toFixed(0)} s: the card says: ${(await k<string>(`document.querySelector(".line-card")?.textContent ?? ""`)).replace(/\s+/g, " ").slice(0, 260)}`,
      );
      // (Its young shaped by its sparks: keener, then swifter, then larger, while sparks and the physics allow; then on.)
      if (
        /Shape your young/.test(
          await k<string>(`document.querySelector(".line-card h3")?.textContent ?? ""`),
        )
      ) {
        const spent: string[] = [];
        for (let n = 0; n < 6; n++) {
          const t =
            (await tapText(".line-layer .line-card-go:not([disabled])", /Keener/)) ??
            (await tapText(".line-layer .line-card-go:not([disabled])", /Swifter/)) ??
            (await tapText(".line-layer .line-card-go:not([disabled])", /Larger/));
          if (!t) break;
          spent.push(t.replace(/\s+/g, " ").trim());
          await page.waitForTimeout(500);
        }
        const now = (await shownText()).slice(0, 200);
        await shot(`shape-${Math.round(secs())}`);
        await tapText(".line-layer button", /Go on in it/);
        say(
          `${secs().toFixed(0)} s: SHAPED its young: ${spent.join(", ") || "nothing spent"}; the card: ${now}`,
        );
        continue;
      }
      // (What its people get better at: its sparks spent, each on the next thing it can be, in turn, and the card put by.)
      if (
        /What do your people get better at/.test(
          await k<string>(`document.querySelector(".line-card h3")?.textContent ?? ""`),
        )
      ) {
        const spent: string[] = [];
        for (let n = 0; n < 8; n++) {
          const t = await k<string>(
            `(() => { const bs = [...document.querySelectorAll(".line-layer button")].filter((b) => /✨1/.test(b.textContent ?? "") && !b.disabled); const b = bs[${spentBetter} % Math.max(1, bs.length)]; if (!b) return ""; b.click(); return b.textContent ?? ""; })()`,
          );
          if (!t) break;
          spentBetter++;
          spent.push(t.replace(/\s+/g, " ").trim());
          await page.waitForTimeout(500);
          if (!/What do your people get better at/.test(await shownText())) break;
        }
        await shot(`better-${Math.round(secs())}`);
        await tapText(".line-layer button", /Not now/);
        say(
          `${secs().toFixed(0)} s: BETTER its people: ${spent.join(", ") || "nothing spent"}; food ${JSON.stringify(((await state()) as unknown as { band: unknown }).band)}`,
        );
        continue;
      }
      // (A picker that came up as the card was read: chosen from on the next round, never closed.)
      if (
        await k<boolean>(`[...document.querySelectorAll(".line-body")].some((e) => e.offsetParent)`)
      )
        continue;
      // (The key on that goes on playing: never Make it so or Wake, which end the line's play.)
      const t =
        (await tapText(
          ".line-card-go, .line-card-other, .line-layer button",
          /Lead a band|Lead them|Found a body|Teach it|Settle them|Lead its rise|Go on|Choose/,
        )) ??
        (await tapText(".line-card-go", /^(?![\s\S]*(Make it so|Wake))/)) ??
        (await tapText(".line-page-close")) ??
        (say(`${secs().toFixed(0)} s: NOT a key to go on with on this card (${s.layer})`), null);
      // (A card no key goes on from is a dead end for a player too; one that says it is under way ("Years pass…") is
      // waited on, a dead end only past half a minute.)
      if (t === null) {
        const head = await k<string>(
          `document.querySelector(".line-layer:not([hidden]) .line-card-head")?.textContent ?? ""`,
        );
        if (head !== noKeyHead) {
          noKeyHead = head;
          noKeyAt = secs();
        }
        if (!/…/.test(head) || secs() - noKeyAt > 30)
          defect(`a card with no key to go on with: ${head.slice(0, 80)}`);
      } else noKeyHead = "";
      say(
        `${secs().toFixed(0)} s: a card (${s.layer}): pressed ${String(t).replace(/\s+/g, " ").slice(0, 60)}`,
      );
      await page.waitForTimeout(400);
      continue;
    }
    // (--as: the body remade once its line's ages reach the land (Life comes ashore, the body's third step), swimmer or not.)
    if (stage === "body" && asWay && !asDone && (g?.step ?? 0) >= 2 && !s.layer) {
      asDone = true;
      await k(
        `globalThis.causalis.lineMode.bodyAs(${JSON.stringify(asWay[0])}, ${JSON.stringify(asWay[1])}, ${Number(asWay[2])})`,
      );
      say(`${secs().toFixed(0)} s: the body remade as a ${asWay.join(" ")} (the play hook)`);
      await page.waitForTimeout(500);
      continue;
    }
    if (stage === "body" && (!landDone || !landOn || !landArrow)) {
      const e = await k<Eyes>("globalThis.causalis.lineMode.beastEyes()");
      if (e && e.feed !== "swim" && !s.layer) {
        const bs = (s as unknown as { beast: { ate: number } | null }).beast;
        if (landAt < 0 && asWay && !asDone) {
          asDone = true;
          await k(
            `globalThis.causalis.lineMode.bodyAs(${JSON.stringify(asWay[0])}, ${JSON.stringify(asWay[1])}, ${Number(asWay[2])})`,
          );
          say(
            `${secs().toFixed(0)} s: the body ashore remade as a ${asWay.join(" ")} (the play hook)`,
          );
          await page.waitForTimeout(500);
          continue;
        }
        if (landAt < 0) {
          landAt = secs();
          say(`${secs().toFixed(0)} s: ON LAND: a body that eats by ${e.feed}`);
          await shot("land-00-first");
        }
        const f = await k<{
            spots: number;
            pointer: { sx: number; sy: number; on: boolean; d: number } | null;
          } | null>("globalThis.causalis.lineMode.beastFood()"),
          arrow = await k<string | null>(
            `(() => { const e = document.querySelector(".line-toward"); return e && !e.hidden && e.offsetParent ? e.className + " | " + e.textContent : null; })()`,
          );
        if (f?.pointer?.on && !landOn) {
          landOn = true;
          say(
            `${secs().toFixed(0)} s: ON LAND a light on the screen at ${Math.round(f.pointer.sx)},${Math.round(f.pointer.sy)}, ${f.pointer.d.toFixed(1)} m off`,
          );
          await shot("land-01b-light-on-screen");
        }
        if (f && f.spots > landSpots) {
          if (!landSpots) await shot("land-01-lights");
          landSpots = f.spots;
        }
        if (arrow && !landArrow) {
          landArrow = arrow;
          say(`${secs().toFixed(0)} s: ON LAND the edge arrow: ${arrow}`);
          await shot("land-02-arrow");
        }
        if (landBite < 0 && bs && bs.ate > 0) {
          landBite = secs();
          say(
            `${secs().toFixed(0)} s: ON LAND first meal, ${(landBite - landAt).toFixed(1)} s after it came ashore`,
          );
          await shot("land-03-meal");
          // (Turned from its food a while, as a player wandering off would: the arrow should point back to it.)
          if (!landArrow)
            for (let i = 0; i < 25 && !landArrow; i++) {
              const ee = await k<Eyes>("globalThis.causalis.lineMode.beastEyes()");
              if (ee?.food) await hold(steerTo(ee.yaw, -ee.food.dx, -ee.food.dz));
              await page.waitForTimeout(200);
              const a = await k<string | null>(
                `(() => { const e = document.querySelector(".line-toward"); return e && !e.hidden && e.offsetParent ? e.className + " | " + e.textContent : null; })()`,
              );
              if (a) {
                landArrow = a;
                say(`${secs().toFixed(0)} s: ON LAND the edge arrow, turned from its food: ${a}`);
                await shot("land-02-arrow");
              }
            }
          // (The dolly on land: toward the nearest creature and past it, every frame read.)
          await dolly("body on land");
          await looksAt("body on land");
          say(
            `ON LAND: lights marked ${landSpots}; arrow ${landArrow || "never seen"}; first meal ${(landBite - landAt).toFixed(1)} s`,
          );
          landDone = true;
        }
      }
    }
    if (stage === "body") {
      const bs = (s as unknown as { beast: { ate: number } | null }).beast,
        sb = (s as unknown as { body: { name: string; way: string } | null }).body,
        bk = sb ? `gen ${s.gen + 1} ${sb.name}` : "";
      if (bk && bk !== bodyKey) {
        bodyKey = bk;
        bodyFrom = secs();
        bodyMeal = -1;
        bodiesPlayed++;
        say(`${secs().toFixed(0)} s: BODY ${bodiesPlayed}: ${bk} (${sb!.way})`);
      }
      if (bk && secs() - bodyFrom < 20) await readFoodTold(bk, bodyFrom);
      // (Another kind keeping with it, as the screen tells it once: the body's friends.)
      if (!friendSaid) {
        const tt = await k<string>(`document.querySelector(".line-told")?.textContent ?? ""`);
        if (/keeps with it too/.test(tt)) {
          friendSaid = true;
          say(
            `${secs().toFixed(0)} s: FRIEND told: ${tt}; the strip: ${await k<string>(`document.querySelector(".line-strip")?.textContent ?? ""`)}`,
          );
        }
      }
      // (Timed in the page, ten times a second: the tool's own loop is away for seconds at a time, at a dolly or a card.)
      if (!mealWatch) {
        mealWatch = true;
        await k(`(() => {
          const g = globalThis;
          g.__meal = null;
          let last = -1, key = "";
          setInterval(() => {
            const s = g.causalis?.lineMode?.state?.();
            const b = s?.body, ate = s?.beast?.ate ?? -1;
            if (!b || ate < 0) return;
            const kk = b.name + "|" + s.gen;
            if (kk !== key || ate < last) g.__meal = { began: performance.now(), ate: -1 };
            key = kk;
            if (g.__meal && g.__meal.ate < 0 && ate > 0) g.__meal.ate = performance.now();
            last = ate;
          }, 100);
          return true;
        })()`);
      }
      if (bk && bodyMeal < 0 && bs && bs.ate > 0) {
        const pm = await k<{ began: number; ate: number } | null>("globalThis.__meal ?? null");
        bodyMeal = pm && pm.ate >= 0 ? (pm.ate - pm.began) / 1000 : secs() - bodyFrom;
        meals.push(`${bk}: ${bodyMeal.toFixed(1)} s`);
        say(
          `${secs().toFixed(0)} s: BODY first meal (${bk}) ${bodyMeal.toFixed(1)} s after it began`,
        );
        const ee = await k<Eyes>("globalThis.causalis.lineMode.beastEyes()");
        if (ee?.feed === "swim") await dolly("body in the sea");
      }
      if (bodyAt < 0 && bs) bodyAt = secs();
      if (firstBite < 0 && bs && bs.ate > 0) {
        firstBite = secs();
        say(
          `${secs().toFixed(0)} s: FIRST MEAL of the body, ${(firstBite - bodyAt).toFixed(1)} s after it was founded`,
        );
      }
      await bodyTick(g);
      continue;
    }
    if (stage === "band") {
      if (secs() - stageAt > 20) await dolly("band");
      if (secs() - stageAt > 20) {
        const bs = await k<BandNow | null>("globalThis.causalis.lineMode.band()");
        await looksAt(bs?.settling ? "settling" : bs?.rising ? "rising" : "band");
      }
      await bandTick(g);
      continue;
    }
    if (s.ate > lastAte && firstMeal === null) firstMeal = secs();
    if (firstMeal !== null && secs() - firstMeal > 15) await dolly("cell");
    lastAte = s.ate;
    // Full: divide.
    // (Once its line has a nucleus the full cell's key is Mate: one of its kind called, and their young chosen.)
    if (s.energy !== null && s.worth !== null && s.energy >= 2 * s.worth) {
      await hold([]);
      const a = await acts(),
        full = a.find((x) => /Divide/.test(x.label)) ?? a.find((x) => /Mate/.test(x.label));
      if (full?.can && (await pressAct(full))) divides++;
      else if (secs() - fullSaid > 30) {
        fullSaid = secs();
        say(
          `${secs().toFixed(0)} s: FULL and nothing to press for it: ${JSON.stringify(a.map((x) => `${x.label}${x.can ? "" : ` (${x.words})`}`))}`,
        );
      }
      await page.waitForTimeout(full?.label.match(/Mate/) ? 1500 : 300);
      // (Its mate coming: swum on meanwhile, as the screen says.)
      if (!full?.can) {
        const f2 = await food();
        if (f2?.near) {
          const want: string[] = [];
          if (f2.near.dx > 2) want.push("KeyD");
          if (f2.near.dx < -2) want.push("KeyA");
          if (f2.near.dy > 2) want.push("KeyS");
          if (f2.near.dy < -2) want.push("KeyW");
          await hold(want);
        }
      }
      continue;
    }
    const f = await food();
    if (!f) {
      // (No cell held and no card up: what the player sees meanwhile, said once it has lasted.)
      if (noCellAt < 0) noCellAt = secs();
      else if (secs() - noCellAt > 8 && !noCellSaid) {
        noCellSaid = true;
        await shot(`no-cell-${Math.round(secs())}`);
        say(
          `${secs().toFixed(0)} s: NO CELL HELD for ${(secs() - noCellAt).toFixed(0)} s, no card; the screen: ${(await k<string>(`document.querySelector(".line-hud")?.innerText ?? ""`)).replace(/\s+/g, " ").slice(0, 300)}; state ${JSON.stringify({ ...s, goal: undefined, traits: undefined, guide: undefined })?.slice(0, 400)}`,
        );
      }
      await page.waitForTimeout(150);
      continue;
    }
    if (noCellAt >= 0 && noCellSaid)
      say(`${secs().toFixed(0)} s: a cell held again after ${(secs() - noCellAt).toFixed(0)} s`);
    noCellAt = -1;
    noCellSaid = false;
    // (Every half minute: what it ate, what it lost to others, and the crowd about the food.)
    if (secs() - winAt >= 30) {
      say(
        `${secs().toFixed(0)} s: ${got - winGot} specks eaten, ${lost - winLost} lost to another (${got - winGot + lost - winLost ? Math.round((100 * (lost - winLost)) / (got - winGot + lost - winLost)) : 0}%); ${f.eaters} eaters, ${f.motes} specks in the drop; threat ${f.threat === null ? "none" : `${f.threat.toFixed(0)} µm`}; step ${g?.step} tally ${JSON.stringify(g?.tally ?? {}, (_, v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))}; dare ${g?.gen ? `${g.gen.dare.words}${g.gen.met ? " (met)" : ""}` : "none"}`,
      );
      [winAt, winGot, winLost] = [secs(), got, lost];
    }
    const open = (id: string) =>
        !!g && g.goals.some((x) => x.id === id && (g.tally[x.id] ?? 0) < x.need - 1e-9),
      dare = g?.gen && !g.gen.met ? g.gen.dare.id : "",
      fed = s.energy !== null && s.worth !== null && s.energy > 1.15 * s.worth;
    // (The speck it swam for: eaten by it, or gone to another first.)
    if (target) {
      if (s.ate > target.ate) got++;
      else if (
        !(await k<boolean>(`globalThis.causalis.lineMode.speckAt(${target.x}, ${target.y}, 2.5)`))
      )
        lost++;
      target = null;
    }
    const aim = simple ? f.near : (f.free ?? f.near),
      want: string[] = [],
      toward = (dx: number, dy: number) => {
        const n = Math.hypot(dx, dy) || 1;
        if (dx / n > 0.38) want.push("KeyD");
        if (dx / n < -0.38) want.push("KeyA");
        if (dy / n > 0.38) want.push("KeyS");
        if (dy / n < -0.38) want.push("KeyW");
      };
    if (f.threat !== null && f.threat < 12 && dare !== "clean") await tapText(".line-act", /Dart/);
    // (What the checklist and the dare ask, as a player reading them would: up into the light, a smaller cell taken in,
    // basking, a mate; else food.)
    // (A cell grown large with a nucleus lives by taking in smaller cells, as What now? says: specks are little to it.)
    const big =
      !!(s as unknown as { traits: { nucleus?: boolean; size: number } | null }).traits?.nucleus &&
      ((s as unknown as { traits: { size: number } }).traits.size ?? 0) >= 6;
    // (Basking asked and the light there: a large cell's hunting waits, or it chases the small forever and never basks.)
    const baskNow = (open("bask") || dare === "bask") && f.light > 0.3 && fed;
    if (f.prey && (open("engulf") || dare === "engulf" || (big && !baskNow))) {
      toward(f.prey.dx, f.prey.dy);
      if (Math.hypot(f.prey.dx, f.prey.dy) < 8) await tapText(".line-act", /Take in/);
      await hold(want);
      await page.waitForTimeout(120);
      continue;
    }
    if (baskNow) {
      await hold([]);
      await tapText(".line-act", /^\s*\S*\s*Bask/);
      await page.waitForTimeout(1500);
      continue;
    }
    if ((open("mate") || dare === "mate") && fed) await tapText(".line-act", /Mate/);
    if (
      (open("rise") || open("lit") || ((open("bask") || dare === "bask") && f.light <= 0.3)) &&
      (fed || !f.near) &&
      f.y > 25
    ) {
      want.push("KeyW");
      if (f.near && f.near.d < 6) toward(f.near.dx, f.near.dy);
      await hold([...new Set(want)]);
      await page.waitForTimeout(120);
      continue;
    }
    if (aim) {
      target = { x: f.x + aim.dx, y: f.y + aim.dy, ate: s.ate };
      toward(aim.dx, aim.dy);
    } else {
      // (None in sight: range along one way, turning now and then, as a player looking for food would.)
      roam++;
      want.push(["KeyD", "KeyS", "KeyA", "KeyW"][Math.floor(roam / 40) % 4]!);
    }
    await hold(want);
    await page.waitForTimeout(120);
  }
  await hold([]);
  await shot(`play-${String(++cards).padStart(2, "0")}-end`);
  // (A line played in parts (--profile): kept, its world saved, for the next part to go on with; where it was left told.)
  if (profile) {
    const left = (await state()) as unknown as {
      standing: string | null;
      starsWay: number | null;
      band: unknown;
      goal: { step: number; tally: unknown } | null;
    };
    say(
      `LEFT at ${left.standing}; ${await k<string>(`document.querySelector(".line-when")?.textContent ?? ""`)}; way to a ship ${left.starsWay ?? "not read"}; band ${JSON.stringify(left.band)}; goal step ${left.goal?.step ?? "-"} tally ${JSON.stringify(left.goal?.tally ?? null)}`,
    );
    await shot(`left-${left.standing}`);
  }
  if (profile)
    await k("globalThis.causalis.lineMode.keep()").catch((e) =>
      say(`NOT kept: ${String(e).slice(0, 120)}`),
    );
  const s = await state(),
    played = secs();
  say(
    `played ${played.toFixed(0)} s: generation ${s.gen + 1}, ${divides} divided, ate ${s.ate} this cell; first meal at ${firstMeal?.toFixed(1) ?? "never"} s; taken by hunters ${taken} polls`,
  );
  say(
    `specks swum for: ${got} eaten by it, ${lost} taken first by another (${got + lost ? Math.round((100 * lost) / (got + lost)) : 0}% lost)`,
  );
  say(`steps: ${steps.map((x) => `${x.what.split(":")[0]} at ${x.at.toFixed(0)} s`).join("; ")}`);
  say(`dares: ${dares.join(" | ")}`);
  say(
    `STAGE TIMES (this run, ${secs().toFixed(0)} s in all): ${[...stageTimes, `${lastStanding ?? "?"} ${(secs() - standingAt).toFixed(0)} s so far`].join(", ")}`,
  );
  say(`stage reached: ${stage}`);
  for (const st of await k<{ at: string; title: string; became: string; carried: string }[]>(
    "globalThis.__steps ?? []",
  ))
    say(
      `STEP MOMENT ${st.at}: "${st.title}"; you became: ${st.became || "not said"}${st.carried ? `; ${st.carried}` : ""}`,
    );
  say(
    `body food aimed at: ${bodyReached} reached, ${bodyLost} eaten down by another first (${bodyReached + bodyLost ? Math.round((100 * bodyLost) / (bodyReached + bodyLost)) : 0}% lost), ${bodyTurned} turned from as its marks moved`,
  );
  say(
    `deaths: ${(await k<string[]>("globalThis.causalis.lineMode.deaths()")).join(" | ") || "none"}`,
  );
  say(`What now? when stuck: ${asked.join(" | ") || "never stuck 45 s"}`);
  say(`bodies played ${bodiesPlayed}; first meals: ${meals.join(" | ") || "none"}`);
  say(
    `food told: ${[...foodTold].map(([key, r]) => `${key}: marked ${r.marked >= 0 ? `${r.marked.toFixed(1)} s in` : "never in 20 s"}`).join(" | ") || "no body"}`,
  );
  say(`DEFECTS (${defects.length}): ${defects.join(" || ") || "none"}`);
  if (defects.length) bad++;
  if (errors.length) {
    bad++;
    say(`NOT no errors: ${errors.slice(0, 3).join(" | ").slice(0, 600)}`);
  } else say("ok no errors on the page");
  await context.close();
}
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
