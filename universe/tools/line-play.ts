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

const argv = process.argv.slice(2),
  arg = (name: string) => {
    const at = argv.indexOf(name);
    return at >= 0 ? argv[at + 1] : undefined;
  },
  shots = arg("--shots"),
  seed = arg("--seed") ?? "first light",
  universe = arg("--universe") ?? "earth",
  only = arg("--only"),
  minutes = Number(arg("--minutes") ?? 6),
  // (--simple: the nearest speck always, as a player who does not watch the crowd; else the nearest drawn bright, one no
  // eater will reach first, as a player who does.)
  simple = argv.includes("--simple"),
  start = arg("--start") ?? "cell",
  ashore = argv.includes("--ashore"),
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
  browser = await chromium.launch({
    args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"],
  });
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
    state = () => k<St>("globalThis.causalis.lineMode.state()"),
    food = () => k<Food>("globalThis.causalis.lineMode.food()"),
    tap = (x: number, y: number) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)),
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

  await page.goto(`${base}?universe=${universe}&seed=${encodeURIComponent(seed)}&hold=1`);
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
  if (start === "body") {
    say("(the cells skipped by the look tools' ripen: --start body)");
    await k("globalThis.causalis.lineMode.close()");
    await k("globalThis.causalis.lineMode.ripen()");
    await page.waitForTimeout(600);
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
    hold = async (want: string[]) => {
      for (const c of [...keys]) if (!want.includes(c)) (await page.keyboard.up(c), keys.delete(c));
      for (const c of want) if (!keys.has(c)) (await page.keyboard.down(c), keys.add(c));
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
    bodyReached = 0,
    aimed: { x: number; z: number; d: number } | null = null,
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
    realmAt = -1;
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
      if (aimed && aimed.d > 3) {
        const moved = Math.hypot(fx - aimed.x, fz - aimed.z);
        if (e.food.d < 3) bodyReached++;
        else if (moved > 6 && e.food.d > aimed.d - 1) bodyLost++;
      }
      aimed = { x: fx, z: fz, d: e.food.d };
    }
    // (Every half minute: how fed, the food about it and the water's.)
    if (secs() - winAt >= 30) {
      say(
        `${secs().toFixed(0)} s: body ${e.feed}, ${Math.round(e.fed * 100)}% fed${e.grown ? "" : ", young"}; food ${e.food ? `${e.food.d.toFixed(0)} m off, ${e.food.rich.toFixed(2)}, ${e.food.rivals} others at it` : "none seen"}${e.pond !== null ? `; the water's food ${e.pond.toFixed(2)}` : ""}; threat ${e.threat ? `${e.threat.d.toFixed(0)} m` : "none"}; reached ${bodyReached}, gone first ${bodyLost}; court: ${court ? `${court.can ? "can" : court.words}` : "none"}; pressed ${JSON.stringify(pressed)}; step ${g?.step} tally ${JSON.stringify(g?.tally ?? {}, (_, v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))}`,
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
    if (after && e.threat) {
      // (Bolted once as it closes, then walked away: a bolt lasts its while, pressing it again only spends.)
      if (bolt?.can && e.threat.d < 6 && secs() - boltAt > 3) {
        boltAt = secs();
        await pressAct(bolt);
      }
      want = steerTo(e.yaw, -e.threat.dx, -e.threat.dz);
    } else if (
      e.prey &&
      (open("kill") || dare === "kill" || (e.fed < 0.6 && !e.food)) &&
      (e.feed === "hunt" || e.feed === "small")
    ) {
      if (spring?.can) await pressAct(spring);
      want = steerTo(e.yaw, e.prey.dx, e.prey.dz);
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
    } else if ((open("call") || dare === "call") && call?.can) {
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
  let ruled = 0,
    ageWait = 0;
  /** A year of the realm ruled: its council's word (the first that can be done), then an age let pass on it, timed. */
  const ruleTick = async () => {
    await k(`globalThis.causalis.lineMode.story("story:year")`);
    await page.waitForTimeout(900);
    const word = await tapText(".line-page .line-council:not(.cannot) button", /Do it/);
    await page.waitForTimeout(1500);
    say(
      `${secs().toFixed(0)} s: RULE word ${word ? "given" : "none to give"}: ${await shownText()}`,
    );
    await k(`globalThis.causalis.lineMode.story("story:year")`);
    await page.waitForTimeout(900);
    const t0 = secs(),
      went =
        (await tapText(".line-page .line-link-go:not([disabled])", /next age/)) ??
        (await tapText(".line-page .line-link-go:not([disabled])", /Let a year pass/));
    for (let i = 0; i < 1200; i++) {
      await page.waitForTimeout(500);
      const t = await shownText();
      if (!/passes…/.test(t)) break;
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
    await k("globalThis.causalis.lineMode.close()");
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
      for (const at of ["story:realm", "story:year", "story:stars"]) {
        await k(`globalThis.causalis.lineMode.story(${JSON.stringify(at)})`);
        await page.waitForTimeout(700);
        say(
          `${secs().toFixed(0)} s: ${at}: ${(await k<string>(`document.querySelector(".line-page")?.textContent ?? ""`)).replace(/\s+/g, " ").slice(0, 300)}`,
        );
      }
      await k("globalThis.causalis.lineMode.close()");
    }
    if (b.rising && !b.realm) {
      const hallKey = act(/Hall/),
        rise = act(/Rise/);
      for (const [o, what] of [
        [rise, "rise"],
        [hallKey, "hall"],
      ] as const)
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
      // (Its goals: kills brought home, and children, which a full store three days running brings.)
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
      pk = JSON.stringify([g?.stage, g?.step, g?.tally, s.gen]);
    if (pk !== progressKey) [progressKey, progressAt] = [pk, secs()];
    if (!s.layer && !offered && secs() - progressAt > 45 && secs() - askedAt > 45) {
      askedAt = secs();
      await tapText(".line-now");
      await page.waitForTimeout(300);
      const w = await k<string>(`document.querySelector(".line-now-said")?.textContent ?? ""`);
      asked.push(`${secs().toFixed(0)} s (${g?.stage} ${g?.step}): ${w}`);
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
      say(
        `${secs().toFixed(0)} s: the card says: ${(await k<string>(`document.querySelector(".line-card")?.textContent ?? ""`)).replace(/\s+/g, " ").slice(0, 260)}`,
      );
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
        (await k("globalThis.causalis.lineMode.close()"), "closed by the hook");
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
          const frames = page.evaluate(
            `new Promise((res) => { const out = []; const t0 = performance.now(); const tick = () => { const s = globalThis.causalis.lineMode.beastShown(); if (s) out.push(s); if (performance.now() - t0 < 5000) requestAnimationFrame(tick); else res(out); }; requestAnimationFrame(tick); })`,
          ) as Promise<{ beasts: number; drawn: number; through: number }[]>;
          let closest = Infinity;
          for (let i = 0; i < 22; i++) {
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
            }
            if (i === 8) await shot("land-04-dolly");
            await page.waitForTimeout(200);
          }
          await hold([]);
          const fr = await frames,
            gone = fr.filter((x) => x.drawn < x.beasts).length;
          say(
            `${secs().toFixed(0)} s: ON LAND dolly: ${fr.length} frames, within ${closest.toFixed(1)} m of another, ${gone} frames with a creature not drawn, ${fr.filter((x) => x.through > 0).length} with one seen through`,
          );
          say(
            `ON LAND: lights marked ${landSpots}; arrow ${landArrow || "never seen"}; first meal ${(landBite - landAt).toFixed(1)} s`,
          );
          landDone = true;
        }
      }
    }
    if (stage === "body") {
      const bs = (s as unknown as { beast: { ate: number } | null }).beast;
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
      await bandTick(g);
      continue;
    }
    if (s.ate > lastAte && firstMeal === null) firstMeal = secs();
    lastAte = s.ate;
    // Full: divide.
    if (s.energy !== null && s.worth !== null && s.energy >= 2 * s.worth) {
      await hold([]);
      if (await tapText(".line-act", /Divide/)) divides++;
      await page.waitForTimeout(300);
      continue;
    }
    const f = await food();
    if (!f) {
      await page.waitForTimeout(150);
      continue;
    }
    // (Every half minute: what it ate, what it lost to others, and the crowd about the food.)
    if (secs() - winAt >= 30) {
      say(
        `${secs().toFixed(0)} s: ${got - winGot} specks eaten, ${lost - winLost} lost to another (${got - winGot + lost - winLost ? Math.round((100 * (lost - winLost)) / (got - winGot + lost - winLost)) : 0}%); ${f.eaters} eaters, ${f.motes} specks in the drop`,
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
    if (f.prey && (open("engulf") || dare === "engulf")) {
      toward(f.prey.dx, f.prey.dy);
      if (Math.hypot(f.prey.dx, f.prey.dy) < 8) await tapText(".line-act", /Take in/);
      await hold(want);
      await page.waitForTimeout(120);
      continue;
    }
    if ((open("bask") || dare === "bask") && f.light > 0.3 && fed) {
      await hold([]);
      await tapText(".line-act", /^\s*\S*\s*Bask/);
      await page.waitForTimeout(1500);
      continue;
    }
    if ((open("mate") || dare === "mate") && fed) await tapText(".line-act", /Mate/);
    if ((open("rise") || open("lit")) && (fed || !f.near) && f.y > 25) {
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
  say(`stage reached: ${stage}`);
  say(
    `body food aimed at: ${bodyReached} reached, ${bodyLost} gone to another first (${bodyReached + bodyLost ? Math.round((100 * bodyLost) / (bodyReached + bodyLost)) : 0}% lost)`,
  );
  say(
    `deaths: ${(await k<string[]>("globalThis.causalis.lineMode.deaths()")).join(" | ") || "none"}`,
  );
  say(`What now? when stuck: ${asked.join(" | ") || "never stuck 45 s"}`);
  if (errors.length) {
    bad++;
    say(`NOT no errors: ${errors.slice(0, 3).join(" | ").slice(0, 600)}`);
  } else say("ok no errors on the page");
  await context.close();
}
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
