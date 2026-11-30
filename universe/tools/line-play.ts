// Live a Line played, not shortcut (asked 2026-11-29: "playtest and fix Live a Line"): on a fresh world held still, at a
// phone's size or a desk's, the mode entered by the planet bar's 🦠 Begin as a cell, and its cell stage played as a player
// would, by the keys and taps alone: it swims toward the nearest speck it sees, divides when it is full, chooses the
// daughter whose card says it is toward the next step, presses on through each card a step brings, and slips a hunter by
// darting. It says how long each step took to earn and what its goals and the generation's dares were, how much it ate a
// minute, and how many of the specks it swam for a rival took first; every card is kept as a still (--shots). No
// look-tool shortcut is used (no feed, no earn, no ripen). (npm run build first.)
//   node tools/line-play.ts [--shots dir] [--only phone|desk] [--minutes 6] [--universe earth] [--seed "first light"]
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
  simple = argv.includes("--simple");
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
    winLost = 0;
  const steps: { at: number; what: string }[] = [],
    dares: string[] = [];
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
      if (g.stage !== stage) stage = g.stage;
      if (g.stage !== "cell") {
        say(`${secs().toFixed(0)} s: the cell stage passed (now ${g.stage})`);
        await shot(`play-${String(++cards).padStart(2, "0")}-stage-${g.stage}`);
        break;
      }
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
      const t =
        (await tapText(".line-card-go")) ??
        (await tapText(".line-page-close")) ??
        (await k("globalThis.causalis.lineMode.close()"), "closed by the hook");
      say(
        `${secs().toFixed(0)} s: a card (${s.layer}): pressed ${String(t).replace(/\s+/g, " ").slice(0, 60)}`,
      );
      await page.waitForTimeout(400);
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
  if (errors.length) {
    bad++;
    say(`NOT no errors: ${errors.slice(0, 3).join(" | ").slice(0, 600)}`);
  } else say("ok no errors on the page");
  await context.close();
}
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
