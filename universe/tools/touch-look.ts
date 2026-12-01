// node tools/touch-look.ts [--ci] [--shots dir] [--only phone,fingers,desk] [--year n]: the built game under a thumb, read for
// what a phone's browser does by itself that a game must not let it do (owner, 2026-11-30: "double tap or like hold a finger
// down to the corner issues ... make sure those common mobile bugs arent present").
//
// Three goes at it, each a browser of its own:
//   phone    WebKit as an iPhone 15 Plus (430 by 932, by touch): the page as Safari lays it out. What may be touched is read
//            for what the browser would do with a touch there (zoom, select, call out), the stylesheets for a hover that would
//            stick and a height measured against the wrong screen; the world and a button are double tapped; the control
//            nearest each corner is pressed, with an iPhone's notch and home bar stood in and without, upright and on its
//            side; the phone is turned and turned back.
//   fingers  Chromium as the same phone, its touches the browser's own (WebKit driven from a desk can only tap): a finger
//            held at each corner, on buttons and on words; a drag in from each edge; a pull down from the top and up from the
//            foot; a pinch on the world and on the HUD; double taps. Its viewport is told what Safari tells itself, that the
//            page may be zoomed, so only the game's own guards stand in the way, as on the phone; a pane that guards nothing
//            is pinched first, and it is said whether a zoom would be seen (without a screen it is not: then a pinch's
//            zoom is judged by the reading of every place's touch-action, not by this go).
//   desk     Chromium at a desk, by mouse: the same guards cost a mouse nothing (a wheel, a drag, a hover, a right click, a
//            field typed in and selected).
// After every gesture the page must stand as it stood: not zoomed, not scrolled, nothing selected, no menu, not gone elsewhere.
// And the game must still have had the gesture: its own hold, pinch and drag are read off the eye.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, webkit, type Browser, type CDPSession, type Page } from "playwright";
import { preview } from "vite";

const argv = process.argv.slice(2),
  arg = (name: string) => {
    const at = argv.indexOf(name);
    return at >= 0 ? argv[at + 1] : undefined;
  },
  ci = argv.includes("--ci"),
  shots = arg("--shots"),
  only = arg("--only")?.split(",") ?? ["phone", "fingers", "desk"],
  year = Number(arg("--year") ?? 60);
if (shots) mkdirSync(shots, { recursive: true });
console.log("touch-look: the game under a thumb");

const W = 430,
  H = 932,
  /** An iPhone 15 Plus's own edges, as a page added to the home screen has them (upright), and on its side. */
  UPRIGHT = { top: 59, bottom: 34, left: 0, right: 0 },
  SIDEWAYS = { top: 0, bottom: 21, left: 59, right: 59 },
  UA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const root = fileURLToPath(new URL("..", import.meta.url)),
  server = await preview({ root, logLevel: "silent", preview: { port: 4311, strictPort: false } }),
  base = server.resolvedUrls!.local[0]!,
  world = `${base}?universe=earth&year=${year}`;

const problems: string[] = [];
let pass = "";
const check = (ok: boolean, what: string) => {
  if (!ok) problems.push(`${pass}: ${what}`);
  console.log(`  ${ok ? "✓" : "✗"} ${what}`);
};
const note = (what: string) => console.log(`    ${what}`);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * What the page keeps of what reaches it, from before the game's own code runs: the menus asked for and whether each was
 * refused, the touches on a scene and whether each was refused, the pointers a scene had, and the clicks (kept from the game
 * while `swallow` is up, so a button can be pressed for the pressing alone).
 */
const RECORDER = `(() => {
  const t = (globalThis.__touch = {
    menus: 0, menusOpen: 0, sceneTouches: 0, sceneTouchesLeft: 0, scenePointers: 0, clicks: [], swallow: false, selects: 0,
  });
  const scene = (e) => e.target instanceof HTMLCanvasElement && !e.target.closest("#hud");
  addEventListener("contextmenu", (e) => {
    t.menus++;
    setTimeout(() => { if (!e.defaultPrevented) t.menusOpen++; }, 0);
  }, true);
  addEventListener("touchstart", (e) => {
    if (!scene(e)) return;
    t.sceneTouches++;
    if (!e.defaultPrevented) t.sceneTouchesLeft++;
  }, { passive: true });
  addEventListener("pointerdown", (e) => { if (scene(e)) t.scenePointers++; }, true);
  addEventListener("selectstart", (e) => {
    setTimeout(() => { if (!e.defaultPrevented) t.selects++; }, 0);
  }, true);
  addEventListener("click", (e) => {
    const el = e.target instanceof Element ? e.target : null;
    t.clicks.push(el);
    if (t.swallow) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
})()`;

/** Read in the page: what of the page a finger could have moved. */
const STATE = `(() => {
  const v = globalThis.visualViewport, s = getSelection(), t = globalThis.__touch;
  return {
    zoom: v ? v.scale : 1,
    off: v ? Math.abs(v.offsetLeft) + Math.abs(v.offsetTop) : 0,
    scroll: Math.abs(scrollX) + Math.abs(scrollY) + Math.abs(document.scrollingElement?.scrollTop ?? 0) +
      Math.abs(document.body.scrollTop) + Math.abs(document.getElementById("app")?.getBoundingClientRect().top ?? 0),
    selected: s && s.type === "Range" ? s.toString() : "",
    menusOpen: t.menusOpen, selects: t.selects,
    field: !!document.activeElement?.closest?.("input, textarea, select, [contenteditable]"),
  };
})()`;

type State = {
  zoom: number;
  off: number;
  scroll: number;
  selected: string;
  menusOpen: number;
  selects: number;
  field: boolean;
};

/** The controls a finger presses, as the page has them now: where each is, and what a finger at its middle would meet. */
const PRESSABLES = `(() => {
  const out = [];
  const name = (e) => (e.getAttribute("aria-label") || e.getAttribute("title") || e.textContent || e.className || e.tagName)
    .toString().replace(/\\s+/g, " ").trim().slice(0, 40) + " <" + e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.split(" ").filter(Boolean).join(".") : "") + ">";
  for (const e of document.querySelectorAll("button, a[href], [role=button], input, select, summary")) {
    if (e.disabled) continue;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (r.width < 4 || r.height < 4 || cs.visibility === "hidden" || cs.display === "none" || cs.pointerEvents === "none" || Number(cs.opacity) < 0.05) continue;
    if (!e.checkVisibility?.({ checkOpacity: false, checkVisibilityCSS: true }) && e.checkVisibility) continue;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    // (Not one scrolled out of its window's sight, and of one part out only the part in sight: the rest is reached by
    // scrolling to it.)
    let left = r.left, top0 = r.top, right = r.right, bottom = r.bottom;
    for (let a = e.parentElement; a; a = a.parentElement) {
      if (getComputedStyle(a).overflow === "visible") continue;
      const q = a.getBoundingClientRect();
      left = Math.max(left, q.left + a.clientLeft); top0 = Math.max(top0, q.top + a.clientTop);
      right = Math.min(right, q.left + a.clientLeft + a.clientWidth); bottom = Math.min(bottom, q.top + a.clientTop + a.clientHeight);
    }
    if (x < left + 2 || x > right - 2 || y < top0 + 2 || y > bottom - 2) continue;
    const top = document.elementFromPoint(x, y);
    out.push({ name: name(e), x, y, left, top: top0, right, bottom,
      reached: !!top && (top === e || e.contains(top) || top.contains(e) && top.closest("button, a, [role=button], label") === top),
      over: top && top !== e && !e.contains(top) ? name(top) : "" });
  }
  return out;
})()`;

type Pressable = {
  name: string;
  x: number;
  y: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  reached: boolean;
  over: string;
};

/**
 * Read in the page, over a grid of places a finger may come down: what the browser would do with a touch there. A place
 * fails where a pinch or a double tap there would zoom the page (its touch-action, or an ancestor's, lets a zoom through: only
 * none and pan-x/pan-y do not), or where what is there could be selected or called out and is no field.
 */
const SURFACE = `(() => {
  const bad = new Map(), noZoom = (v) => v === "none" || /^pan-[xy]( pan-[xy])?$/.test(v);
  let places = 0;
  for (let y = 6; y < innerHeight; y += 23) for (let x = 6; x < innerWidth; x += 21) {
    const e = document.elementFromPoint(x, y);
    if (!e) continue;
    places++;
    const tag = e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.split(" ")[0] : "");
    if (e.closest("input, textarea, select, [contenteditable]")) continue;
    // (A touch may zoom if what it lands on allows it: every element says for itself, so the one touched is read.)
    const cs = getComputedStyle(e);
    if (!noZoom(cs.touchAction)) bad.set("zoomed by a touch (touch-action: " + cs.touchAction + "): " + tag, [x, y]);
    const sel = cs.webkitUserSelect || cs.userSelect;
    if (sel !== "none") bad.set("selectable (user-select: " + sel + "): " + tag, [x, y]);
    if ("webkitTouchCallout" in cs && cs.webkitTouchCallout !== "none") bad.set("called out by a held touch: " + tag, [x, y]);
    if (e.tagName === "IMG" && e.draggable && cs.webkitUserDrag !== "none") bad.set("an image dragged out by a held touch: " + tag, [x, y]);
  }
  return { places, bad: [...bad].map(([k, at]) => k + " at " + at.join(",")) };
})()`;

/** Read in the page: its stylesheets' rules that hold on :hover without a pointer that hovers, and heights of 100vh. */
const SHEETS = `(() => {
  const sticky = [], tall = [];
  let rules = 0;
  const walk = (list, hovers) => {
    for (const r of list) {
      const cond = r.conditionText ?? r.media?.mediaText ?? "";
      if (r.cssRules && r.selectorText === undefined) { walk(r.cssRules, hovers || /hover:\\s*hover/.test(cond)); continue; }
      rules++;
      if (r.selectorText?.includes(":hover") && !hovers) sticky.push(r.selectorText);
      if (/(?<![a-z])100vh/.test(r.style?.cssText ?? "") && !/100dvh/.test(r.style.cssText)) tall.push(r.selectorText);
      if (r.cssRules?.length) walk(r.cssRules, hovers);
    }
  };
  for (const s of document.styleSheets) { try { walk(s.cssRules, false); } catch {} }
  return { rules, sticky, tall, viewport: document.querySelector("meta[name=viewport]")?.getAttribute("content") ?? "" };
})()`;

class Look {
  readonly page: Page;
  readonly errors: string[] = [];
  private navigations = 0;
  private before = 0;
  constructor(page: Page) {
    this.page = page;
    page.on("pageerror", (e) => this.errors.push(e.message));
    // (A page loaded, not its address rewritten: the game writes the save it keeps into its address each minute.)
    page.on("domcontentloaded", () => this.navigations++);
  }
  k<T>(code: string): Promise<T> {
    return this.page.evaluate(code) as Promise<T>;
  }
  async open(url: string, inWorld: boolean): Promise<void> {
    await this.page.goto(url);
    if (inWorld) {
      await this.page.waitForFunction(
        () => ((globalThis as any).causalis?.drawn?.() as number) > 0,
        undefined,
        { timeout: 900000 },
      );
      await this.k("globalThis.causalis.client.setSpeed(0)");
    } else await this.page.waitForSelector("button", { timeout: 120000 });
    await this.page.waitForTimeout(ci ? 5000 : 2500);
    this.mark();
  }
  /** From here on, the page is to stay the page it is. */
  mark(): void {
    this.before = this.navigations;
  }
  /** After a gesture: the page stands as it stood. */
  async still(what: string): Promise<void> {
    await this.page.waitForTimeout(350);
    const gone = this.navigations !== this.before;
    if (gone) {
      check(false, `${what}: the page was left or loaded again (now at ${this.page.url()})`);
      this.mark();
      return;
    }
    const s = await this.k<State>(STATE),
      wrong = [
        Math.abs(s.zoom - 1) > 0.01 ? `the page zoomed to ${s.zoom.toFixed(2)}` : "",
        s.off > 0.5 ? `the page slid ${s.off.toFixed(0)}px under the screen` : "",
        s.scroll > 0.5 ? `the page scrolled ${s.scroll.toFixed(0)}px` : "",
        s.selected ? `"${s.selected.slice(0, 30)}" was selected` : "",
        s.selects ? "a selection was begun" : "",
        s.menusOpen ? "a menu opened" : "",
      ].filter(Boolean);
    check(!wrong.length, wrong.length ? `${what}: ${wrong.join("; ")}` : what);
    if (s.selects || s.menusOpen) await this.k("(__touch.selects = 0, __touch.menusOpen = 0)");
  }
  /** What a tap opened (a thing's page, a card) is put by, by its own close. */
  async putBy(): Promise<void> {
    for (let i = 0; i < 4; i++) {
      const closed = await this.k<number>(
        `(() => { let n = 0; for (const b of document.querySelectorAll("#hud .close, #hud .page-window h2 .close")) if (b.checkVisibility() && b.getBoundingClientRect().width > 2) { b.click(); n++; } return n; })()`,
      );
      await this.page.waitForTimeout(250);
      if (!closed) break;
    }
  }
  pressables(): Promise<Pressable[]> {
    return this.k<Pressable[]>(PRESSABLES);
  }
  /** Stand a phone's own edges in (or none), and let the HUD lay itself out again. */
  async edges(
    e: { top: number; bottom: number; left: number; right: number } | null,
  ): Promise<void> {
    await this.k(
      `(() => { const s = document.documentElement.style; for (const [k, v] of Object.entries(${JSON.stringify(e ?? {})})) s.setProperty("--safe-" + k, v + "px"); ${
        e
          ? ""
          : `for (const k of ["top", "bottom", "left", "right"]) s.removeProperty("--safe-" + k);`
      } dispatchEvent(new Event("resize")); })()`,
    );
    await this.page.waitForTimeout(ci ? 1500 : 700);
  }
  async shot(name: string): Promise<void> {
    if (shots) await this.page.screenshot({ path: join(shots, `${name}.png`) }).catch(() => {});
  }
  /** What is read without a touch: the surface under a finger, and (once) the stylesheets. */
  async surface(where: string): Promise<void> {
    const s = await this.k<{ places: number; bad: string[] }>(SURFACE);
    check(
      !s.bad.length,
      `${where}: of ${s.places} places a finger may come down, none is zoomed, selected or called out by a touch` +
        (s.bad.length ? `, but: ${s.bad.slice(0, 8).join("; ")}` : ""),
    );
  }
  /** The control nearest each corner, and whether a press there is its own. */
  async corners(
    where: string,
    size: { w: number; h: number },
    press: (x: number, y: number) => Promise<void>,
    edges: { top: number; bottom: number; left: number; right: number } | null,
  ): Promise<void> {
    const all = await this.pressables(),
      e = edges ?? { top: 0, bottom: 0, left: 0, right: 0 };
    // (None of them under the phone's own edges: a notch, the home bar.)
    if (edges) {
      const under = all.filter(
        (p) =>
          p.top < e.top - 1 ||
          p.bottom > size.h - e.bottom + 1 ||
          p.left < e.left - 1 ||
          p.right > size.w - e.right + 1,
      );
      check(
        !under.length,
        `${where}: none of ${all.length} controls reaches under the phone's own edges` +
          (under.length
            ? `, but: ${under
                .slice(0, 6)
                .map(
                  (p) =>
                    `${p.name} at ${p.left.toFixed(0)}..${p.right.toFixed(0)}, ${p.top.toFixed(0)}..${p.bottom.toFixed(0)}`,
                )
                .join("; ")}`
            : ""),
      );
    }
    for (const [cx, cy, corner] of [
      [0, 0, "top left"],
      [size.w, 0, "top right"],
      [0, size.h, "bottom left"],
      [size.w, size.h, "bottom right"],
    ] as const) {
      const near = all
        .map((p) => ({ p, d: Math.hypot(p.x - cx, p.y - cy) }))
        .sort((a, b) => a.d - b.d)[0];
      if (!near || near.d > 260) {
        note(`${where}, ${corner}: no control within reach of the corner`);
        continue;
      }
      const p = near.p;
      if (!p.reached) {
        check(false, `${where}, ${corner}: ${p.name} lies under ${p.over}`);
        continue;
      }
      await this.k("(__touch.clicks.length = 0, __touch.swallow = true)");
      await press(p.x, p.y);
      await this.page.waitForTimeout(ci ? 900 : 400);
      const hit = await this.k<boolean>(
        `(() => { const want = document.elementFromPoint(${p.x}, ${p.y}); __touch.swallow = false; return __touch.clicks.some((c) => c && want && (c === want || c.contains(want) || want.contains(c))); })()`,
      );
      check(
        hit,
        `${where}, ${corner}: ${p.name} takes a press (${p.x.toFixed(0)},${p.y.toFixed(0)})`,
      );
    }
  }
}

/** A land of the globe near the middle of the screen (the world's canvas reaches the whole screen). */
async function landAt(look: Look, w: number, h: number): Promise<{ x: number; y: number }> {
  for (let r = 0; r < 200; r += 12)
    for (let a = 0; a < 16; a++) {
      const x = w / 2 + r * Math.cos((a * Math.PI) / 8),
        y = h * 0.55 + r * Math.sin((a * Math.PI) / 8);
      const ref = await look.k<string | null>(`globalThis.causalis.refAt(${x}, ${y})`);
      if (ref?.startsWith("cell:0:")) {
        const free = await look.k<boolean>(
          `document.elementFromPoint(${x}, ${y}) instanceof HTMLCanvasElement`,
        );
        if (free) return { x, y };
      }
    }
  return { x: w / 2, y: h * 0.55 };
}

/** A place where the world shows with no HUD over it, nearest (x, y). */
const openWorld = (look: Look, x: number, y: number) =>
  look.k<{ x: number; y: number } | null>(`(() => {
    let best = null, d = 1e9;
    for (let py = 8; py < innerHeight; py += 12) for (let px = 8; px < innerWidth; px += 12) {
      const e = document.elementFromPoint(px, py);
      if (!(e instanceof HTMLCanvasElement) || e.closest("#hud")) continue;
      const q = Math.hypot(px - ${x}, py - ${y});
      if (q < d) { d = q; best = { x: px, y: py }; }
    }
    return best;
  })()`);

const eye = (look: Look) =>
  look.k<{ yaw: number; pitch: number; distance: number; holding: boolean; fingers: number }>(
    `(() => { const r = globalThis.causalis.rig; return { yaw: r.yaw, pitch: r.pitch, distance: r.distance, holding: r.holding, fingers: r.pointers.size }; })()`,
  );

// ---------------------------------------------------------------------------------------------------------------------
// The phone: WebKit, as Safari lays the page out.
async function phone(): Promise<void> {
  pass = "phone";
  console.log(" phone (WebKit as an iPhone 15 Plus, by touch)");
  const browser = await webkit.launch(),
    context = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: ci ? 1 : 3,
      isMobile: true,
      hasTouch: true,
      userAgent: UA,
    });
  await context.addInitScript(RECORDER);
  const page = await context.newPage(),
    look = new Look(page),
    tap = (x: number, y: number) => page.touchscreen.tap(x, y);
  try {
    // The title.
    await look.open(base, false);
    await look.surface("the title");
    const sheets = await look.k<{
      rules: number;
      sticky: string[];
      tall: string[];
      viewport: string;
    }>(SHEETS);
    check(
      sheets.rules > 500 && !sheets.sticky.length,
      `of ${sheets.rules} rules, none holds on :hover where no pointer hovers (a tapped button would stay lit)` +
        (sheets.sticky.length ? `, but: ${sheets.sticky.slice(0, 6).join("; ")}` : ""),
    );
    check(
      !sheets.tall.length,
      "no height is 100vh, the screen with Safari's bars away" +
        (sheets.tall.length ? `, but: ${sheets.tall.slice(0, 6).join("; ")}` : ""),
    );
    check(
      /viewport-fit=cover/.test(sheets.viewport) && /width=device-width/.test(sheets.viewport),
      `the viewport is the device's, to its edges (${sheets.viewport})`,
    );
    await look.corners("the title", { w: W, h: H }, tap, null);
    await look.still("the title, its corners pressed");
    await look.edges(UPRIGHT);
    await look.corners("the title, notch and home bar", { w: W, h: H }, tap, UPRIGHT);
    await look.edges(null);
    await look.shot("phone-title");

    // The world.
    await look.open(world, true);
    await look.surface("the world");
    const land = await landAt(look, W, H);
    await look.k("(__touch.sceneTouches = __touch.sceneTouchesLeft = __touch.scenePointers = 0)");
    await tap(land.x, land.y);
    await page.waitForTimeout(90);
    await tap(land.x, land.y);
    await look.still("a double tap on the world");
    const heard = await look.k<{
      sceneTouches: number;
      sceneTouchesLeft: number;
      scenePointers: number;
    }>(
      "({ sceneTouches: __touch.sceneTouches, sceneTouchesLeft: __touch.sceneTouchesLeft, scenePointers: __touch.scenePointers })",
    );
    check(
      heard.sceneTouches >= 2 && heard.sceneTouchesLeft === 0,
      `both touches on the world were kept from the browser (${heard.sceneTouches} touches, ${heard.sceneTouchesLeft} left to it)`,
    );
    check(heard.scenePointers >= 2, `and the world had both as pointers (${heard.scenePointers})`);
    await look.shot("phone-world-double-tap");
    await look.putBy();

    // A button double tapped: both taps are its own.
    const speed = await look.k<{ x: number; y: number } | null>(
      `(() => { const b = document.querySelector(".bar .speeds button, .bar button.speed"); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
    );
    check(speed !== null, "the bar has its speeds");
    if (speed) {
      await look.k(
        "(__touch.clicks.length = 0, __touch.swallow = true, __touch.scenePointers = 0)",
      );
      await tap(speed.x, speed.y);
      await page.waitForTimeout(90);
      await tap(speed.x, speed.y);
      await page.waitForTimeout(400);
      const got = await look.k<{ clicks: number; under: number }>(
        `(() => { __touch.swallow = false; return { clicks: __touch.clicks.filter((c) => c?.closest?.(".bar")).length, under: __touch.scenePointers }; })()`,
      );
      check(
        got.clicks === 2,
        `a button double tapped is pressed twice, with no wait (${got.clicks} presses)`,
      );
      check(got.under === 0, "and the world under the HUD had none of it");
      await look.still("a double tap on a button");
    }

    // The corners, as they stand and with the phone's own edges.
    await look.corners("the world", { w: W, h: H }, tap, null);
    await look.edges(UPRIGHT);
    await look.shot("phone-world-edges");
    await look.corners("the world, notch and home bar", { w: W, h: H }, tap, UPRIGHT);
    await look.edges(null);
    await look.still("the world, its corners pressed");

    // Turned on its side, and back.
    await page.setViewportSize({ width: H, height: W });
    await page.waitForTimeout(ci ? 3000 : 1500);
    const filled = () =>
      look.k<boolean>(
        `(() => { const c = document.querySelector("#app > canvas, canvas#world") ?? document.querySelector("canvas"); const r = c.getBoundingClientRect(); return Math.abs(r.width - innerWidth) < 2 && Math.abs(r.height - innerHeight) < 2 && r.left === 0 && r.top === 0; })()`,
      );
    check(await filled(), "turned on its side, the world fills the screen");
    // (With a land's page open: a sheet is what reaches the screen's sides.)
    const side = await landAt(look, H, W);
    await tap(side.x, side.y);
    await page.waitForTimeout(ci ? 3000 : 1200);
    await look.surface("the world, on its side");
    await look.corners("on its side", { w: H, h: W }, tap, null);
    await look.edges(SIDEWAYS);
    await look.shot("phone-sideways-edges");
    await look.corners("on its side, notch and home bar", { w: H, h: W }, tap, SIDEWAYS);
    await look.edges(null);
    await look.putBy();
    await page.setViewportSize({ width: W, height: H });
    await page.waitForTimeout(ci ? 3000 : 1500);
    check(await filled(), "turned back, the world fills the screen");
    check(
      (await look.k<number>("globalThis.causalis.drawn()")) > 0 &&
        (await look.k<string>("globalThis.causalis.scale()")) === "globe",
      "and is the world it was, still drawn",
    );
    await look.still("the phone turned and turned back");
  } catch (e) {
    check(false, String(e));
  }
  for (const e of look.errors) check(false, `page error: ${e}`);
  await browser.close();
}

// ---------------------------------------------------------------------------------------------------------------------
// The fingers: Chromium as the same phone, the touches the browser's own.
async function fingers(): Promise<void> {
  pass = "fingers";
  console.log(
    " fingers (Chromium as the phone, the browser's own touches, the page free to zoom as on Safari)",
  );
  const browser: Browser = await chromium.launch({
      args: ci ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [],
    }),
    context = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: ci ? 1 : 3,
      isMobile: true,
      hasTouch: true,
      userAgent: UA,
    });
  await context.addInitScript(RECORDER);
  // As Safari reads the page: its viewport's "may not be zoomed" unheeded.
  await context.route(
    (u) => u.pathname.endsWith("/") || u.pathname.endsWith(".html"),
    async (route) => {
      const got = await route.fetch();
      await route.fulfill({
        response: got,
        body: (await got.text()).replace(/,\s*maximum-scale=1,\s*user-scalable=no/, ""),
      });
    },
  );
  const page = await context.newPage(),
    look = new Look(page),
    cdp: CDPSession = await context.newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }],
    });
  const tap = async (x: number, y: number) => {
    const down = touch("touchStart", x, y);
    await wait(60);
    await Promise.all([down, touch("touchEnd", x, y)]);
  };
  const hold = async (x: number, y: number, ms = 900, during?: () => Promise<void>) => {
    await touch("touchStart", x, y);
    await wait(ms);
    await during?.();
    await touch("touchEnd", x, y);
  };
  const drag = async (x0: number, y0: number, x1: number, y1: number, steps = 14) => {
    await touch("touchStart", x0, y0);
    for (let i = 1; i <= steps; i++) {
      await touch("touchMove", x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
      await wait(16);
    }
    await touch("touchEnd", x1, y1);
  };
  const pinch = (x: number, y: number, by: number) =>
    cdp.send("Input.synthesizePinchGesture", {
      x,
      y,
      scaleFactor: by,
      relativeSpeed: 600,
      gestureSourceType: "touch",
    });
  const likeSafari = async () =>
    check(
      !/user-scalable/.test(
        await look.k<string>(
          `document.querySelector("meta[name=viewport]").getAttribute("content")`,
        ),
      ),
      "the page is read as Safari reads it, free to be zoomed",
    );
  const unzoom = () => cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  const zoom = () => look.k<number>("visualViewport.scale");
  const everyCorner = (w: number, h: number) =>
    [
      [3, 3, "top left"],
      [w - 3, 3, "top right"],
      [3, h - 3, "bottom left"],
      [w - 3, h - 3, "bottom right"],
      [16, 16, "in from the top left"],
      [w - 16, 16, "in from the top right"],
      [16, h - 16, "in from the bottom left"],
      [w - 16, h - 16, "in from the bottom right"],
    ] as const;
  try {
    // The title: held at its corners and on its words, pulled, double tapped.
    await look.open(base, false);
    await likeSafari();
    await page.waitForTimeout(300);
    // (First, that a zoom would be seen at all: a pane that guards nothing, pinched and double tapped.)
    await look.k(
      `(() => { const d = document.createElement("div"); d.id = "unguarded"; d.textContent = "unguarded words ".repeat(40); d.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#fff;color:#000;touch-action:auto;font-size:12px"; document.body.append(d); document.documentElement.style.touchAction = document.body.style.touchAction = "auto"; })()`,
    );
    await pinch(W / 2, H / 2, 2);
    await page.waitForTimeout(400);
    const seen = await zoom();
    // (A browser with no screen has not zoomed it on this machine: said, not failed. Then "not zoomed" below proves
    // nothing by itself of a pinch, and what stands against one is the reading of every place's touch-action.)
    note(
      seen > 1.2
        ? `a pane that guards nothing is zoomed by a pinch (to ${seen.toFixed(2)}): a zoom would be seen`
        : "this browser does not zoom even a pane that guards nothing: a pinch's zoom is read from touch-action alone",
    );
    await unzoom();
    await look.k(
      `(document.getElementById("unguarded").remove(), document.documentElement.style.touchAction = document.body.style.touchAction = "")`,
    );
    await page.waitForTimeout(300);
    look.mark();
    for (const [x, y, corner] of everyCorner(W, H)) {
      await look.k("__touch.swallow = true");
      await hold(x, y);
      await look.k("__touch.swallow = false");
      await look.still(`the title, a finger held ${corner}`);
    }
    const words = await look.k<{ x: number; y: number } | null>(
      `(() => { for (const e of document.querySelectorAll("h1, h2, p, .title, label, span")) { const r = e.getBoundingClientRect(); if (r.width > 30 && r.height > 8 && (e.textContent ?? "").trim().length > 3 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } return null; })()`,
    );
    if (words) {
      await hold(words.x, words.y);
      await look.still("the title, a finger held on its words");
      await tap(words.x, words.y);
      await wait(80);
      await tap(words.x, words.y);
      await look.still("the title, its words double tapped");
      await tap(words.x, words.y);
      await wait(80);
      await hold(words.x, words.y);
      await look.still("the title, its words tapped and then held");
      await pinch(words.x, words.y, 2);
      await look.still("the title, pinched");
      await unzoom();
    }
    await drag(W / 2, 30, W / 2, 700);
    await look.still("the title, pulled down from the top");
    await drag(1, H / 2, 330, H / 2);
    await look.still("the title, dragged in from the left edge");

    // The world.
    await look.open(world, true);
    await likeSafari();
    await page.waitForTimeout(300);
    const land = await landAt(look, W, H);

    // Held at each corner: nothing of the browser's, and no finger left behind in the eye.
    for (const [x, y, corner] of everyCorner(W, H)) {
      await look.k("__touch.swallow = true");
      await hold(x, y);
      await look.k("__touch.swallow = false");
      await look.still(`a finger held ${corner}`);
    }
    check((await eye(look)).fingers === 0, "after them the eye holds no finger still down");

    // Held on the world where it shows nearest each corner: the game's own hold, begun and ended.
    for (const [x, y, corner] of everyCorner(W, H).slice(0, 4)) {
      const at = await openWorld(look, x, y);
      if (!at) continue;
      let began = false;
      await hold(at.x, at.y, 800, async () => {
        began = (await eye(look)).holding;
      });
      await look.still(`a finger held on the world nearest the ${corner} (${at.x},${at.y})`);
      const after = await eye(look);
      check(
        began && !after.holding && after.fingers === 0,
        `there the game's own hold began and ended with the finger (began ${began}, still held ${after.holding}, fingers ${after.fingers})`,
      );
    }
    await look.putBy();

    // Held on buttons and on words of the HUD.
    const targets = await look.k<{ x: number; y: number; name: string }[]>(
      `(() => { const out = []; for (const sel of [".bar .speeds button", ".bar .stat-chip", ".corner-tools button", ".people-bar button", ".palette-toggle", ".bar .date, .bar time, .bar .year"]) { const e = document.querySelector(sel); if (!e) continue; const r = e.getBoundingClientRect(); if (r.width < 4 || !e.checkVisibility()) continue; out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, name: sel }); } return out; })()`,
    );
    check(
      targets.length >= 3,
      `the HUD has buttons to hold (${targets.map((t) => t.name).join(", ")})`,
    );
    for (const t of targets) {
      await look.k("__touch.swallow = true");
      await hold(t.x, t.y);
      await look.still(`a finger held on ${t.name}`);
      await tap(t.x, t.y);
      await wait(80);
      await tap(t.x, t.y);
      await look.still(`${t.name} double tapped`);
      await tap(t.x, t.y);
      await wait(80);
      await hold(t.x, t.y, 700);
      await look.still(`${t.name} tapped and then held`);
      await pinch(t.x, t.y, 2);
      await look.still(`a pinch begun on ${t.name}`);
      await unzoom();
      await look.k("__touch.swallow = false");
    }

    // The world double tapped, and tapped and then held (Safari's selection by a second tap held).
    await tap(land.x, land.y);
    await wait(80);
    await tap(land.x, land.y);
    await look.still("the world double tapped");
    await look.putBy();
    await tap(land.x, land.y);
    await wait(80);
    await hold(land.x, land.y, 900);
    await look.still("the world tapped and then held");
    await look.putBy();

    // A press on the HUD is not the world's as well.
    if (targets[0]) {
      await look.k("(__touch.scenePointers = 0, __touch.swallow = true)");
      await tap(targets[0].x, targets[0].y);
      await page.waitForTimeout(300);
      check(
        (await look.k<number>("(__touch.swallow = false, __touch.scenePointers)")) === 0,
        "a press on a button of the HUD does not reach the world under it",
      );
    }

    // The game's own gestures are still its own: a drag turns the eye, a pinch brings it nearer.
    check(
      await look.k<boolean>(
        `[[${land.x - 60}, ${land.y}], [${land.x + 60}, ${land.y + 20}]].every(([x, y]) => document.elementFromPoint(x, y) instanceof HTMLCanvasElement)`,
      ),
      "the world shows where it is to be dragged",
    );
    const at0 = await eye(look);
    await drag(land.x - 60, land.y, land.x + 60, land.y + 20);
    await page.waitForTimeout(300);
    const at1 = await eye(look);
    check(
      Math.abs(at1.yaw - at0.yaw) + Math.abs(at1.pitch - at0.pitch) > 0.5,
      `a finger dragged on the world turns the eye (${(at1.yaw - at0.yaw).toFixed(1)}° round)`,
    );
    await look.still("a drag on the world");
    await pinch(land.x, land.y, 1.6);
    await page.waitForTimeout(500);
    const at2 = await eye(look);
    check(
      Math.abs(at2.distance - at1.distance) / at1.distance > 0.03,
      `a pinch on the world moves the eye (from ${at1.distance.toFixed(1)} to ${at2.distance.toFixed(1)}), not the page`,
    );
    await look.still("a pinch on the world");
    await unzoom();

    // The edges and the pulls.
    await drag(1, H / 2, 330, H / 2);
    await look.still("a drag in from the left edge");
    await drag(W - 1, H / 2, 100, H / 2);
    await look.still("a drag in from the right edge");
    await drag(W / 2, 4, W / 2, 700);
    await look.still("a pull down from the very top");
    await drag(land.x, 300, land.x, 860);
    await look.still("a pull down on the world");
    await drag(W / 2, H - 3, W / 2, 300);
    await look.still("a pull up from the foot");
    check((await eye(look)).fingers === 0, "after all of it the eye holds no finger still down");
    check(
      (await look.k<number>("globalThis.causalis.drawn()")) > 0,
      "and the world is still the world, drawn",
    );
    await look.surface("the world, after");
    await look.shot("fingers-world");
  } catch (e) {
    check(false, String(e));
  }
  for (const e of look.errors) check(false, `page error: ${e}`);
  await browser.close();
}

// ---------------------------------------------------------------------------------------------------------------------
// The desk: by mouse, what the guards must not cost.
async function desk(): Promise<void> {
  pass = "desk";
  console.log(" desk (Chromium, 1280 by 800, by mouse)");
  const browser = await chromium.launch({
      args: ci ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [],
    }),
    context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addInitScript(RECORDER);
  const page = await context.newPage(),
    look = new Look(page);
  try {
    // A field of the title is typed in, and its words selected.
    await look.open(base, false);
    const field = page.locator("input[type=text], input:not([type])").first();
    if (await field.count()) {
      await field.click();
      await page.keyboard.type("first light");
      await page.keyboard.press("Control+a");
      const picked = await look.k<string>(
        `(() => { const f = document.activeElement; return f && "selectionStart" in f ? f.value.slice(f.selectionStart, f.selectionEnd) : ""; })()`,
      );
      check(
        picked.endsWith("first light"),
        `a field is typed in and its words selected ("${picked}")`,
      );
      await field.dblclick();
      const word = await look.k<string>(
        `(() => { const f = document.activeElement; return f && "selectionStart" in f ? f.value.slice(f.selectionStart, f.selectionEnd) : ""; })()`,
      );
      check(word.trim().length > 0, `and a word of it by a double click ("${word.trim()}")`);
    } else note("the title shows no field to type in");

    await look.open(world, true);
    const land = await landAt(look, 1280, 800);
    // A hover lights a button.
    const lit = await look.k<{ x: number; y: number; was: string } | null>(
      `(() => { for (const b of document.querySelectorAll(".bar .speeds button, .bar button.speed, .bar button")) { const r = b.getBoundingClientRect(); if (r.width > 8 && b.checkVisibility() && !b.disabled) { b.dataset.touchLook = "1"; return { x: r.left + r.width / 2, y: r.top + r.height / 2, was: getComputedStyle(b).backgroundImage + getComputedStyle(b).backgroundColor + getComputedStyle(b).filter + getComputedStyle(b).borderColor + getComputedStyle(b).color }; } } return null; })()`,
    );
    check(lit !== null, "the bar has a button");
    if (lit) {
      await page.mouse.move(land.x, land.y);
      await page.mouse.move(lit.x, lit.y, { steps: 4 });
      await page.waitForTimeout(350);
      const now = await look.k<{ hover: boolean; look: string }>(
        `(() => { const b = document.querySelector("[data-touch-look]"), c = getComputedStyle(b); return { hover: b.matches(":hover"), look: c.backgroundImage + c.backgroundColor + c.filter + c.borderColor + c.color }; })()`,
      );
      check(now.hover && now.look !== lit.was, "a pointer over a button still lights it");
      await look.k("(__touch.clicks.length = 0, __touch.swallow = true)");
      await page.mouse.click(lit.x, lit.y);
      check(
        (await look.k<number>("(__touch.swallow = false, __touch.clicks.length)")) === 1,
        "and a click presses it once",
      );
    }
    // The wheel brings the eye nearer, a drag turns it, a click is the world's.
    await page.mouse.move(land.x, land.y);
    const at0 = await eye(look);
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(600);
    const at1 = await eye(look);
    check(
      Math.abs(at1.distance - at0.distance) / at0.distance > 0.03,
      `the wheel moves the eye (from ${at0.distance.toFixed(1)} to ${at1.distance.toFixed(1)})`,
    );
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(600);
    const at2 = await eye(look);
    await page.mouse.move(land.x, land.y);
    await page.mouse.down();
    await page.mouse.move(land.x + 90, land.y + 20, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const at3 = await eye(look);
    check(
      Math.abs(at3.yaw - at2.yaw) + Math.abs(at3.pitch - at2.pitch) > 0.5,
      `a drag turns the eye (${(at3.yaw - at2.yaw).toFixed(1)}° round)`,
    );
    await look.k("__touch.scenePointers = 0");
    await page.mouse.click(land.x, land.y);
    await page.mouse.dblclick(land.x, land.y);
    check(
      (await look.k<number>("__touch.scenePointers")) === 3,
      "a click and a double click on the world are the world's",
    );
    await look.still("the world clicked and double clicked");
    await page.keyboard.press("Escape");
    // A right click opens no menu; a drag across the HUD's words selects none.
    await page.mouse.click(land.x, land.y, { button: "right" });
    await look.still("a right click on the world");
    const chip = await look.k<{ x: number; y: number } | null>(
      `(() => { const e = document.querySelector(".bar .stat-chip, .bar"); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + 6, y: r.top + r.height / 2 }; })()`,
    );
    if (chip) {
      await look.k("__touch.swallow = true");
      await page.mouse.move(chip.x, chip.y);
      await page.mouse.down();
      await page.mouse.move(chip.x + 300, chip.y + 4, { steps: 6 });
      await page.mouse.up();
      await look.k("__touch.swallow = false");
      await look.still("a drag across the bar's words");
    }
    check((await eye(look)).fingers === 0, "the eye holds no button still down");
  } catch (e) {
    check(false, String(e));
  }
  for (const e of look.errors) check(false, `page error: ${e}`);
  await browser.close();
}

try {
  if (only.includes("phone")) await phone();
  if (only.includes("fingers")) await fingers();
  if (only.includes("desk")) await desk();
} finally {
  await server.close();
}
if (problems.length) {
  console.log(`touch-look fails: ${problems.length} problem(s)`);
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
console.log("touch-look passes: nothing of the browser's comes between a thumb and the game");
