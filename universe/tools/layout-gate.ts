// node tools/layout-gate.ts [--shots dir] [--only phone|desk] [--soft]
// The layout gate (asked 2026-11-30: "it shouldnt delete anything so like technically keep both views or versions so i
// can easily switch if its bad"): on the built app, at a phone's size (430 by 932, by touch) and a desk's (1366 by 800,
// by mouse), the chrome in Classic and in New (ui/layout.ts), and between them:
//   1. Classic is as it was: no Menu on the rail, every sign of the world's bar there, the Ledger's and the Chronicle's
//      tabs as their pages tell them;
//   2. the switch is in Classic's settings and in New's Menu; it flips at once, no page loaded again, the scale and the
//      open page and tab left as they were; and the choice is still there after the page is loaded again;
//   3. New takes nothing away: every sign of Classic's bar is a row of the Menu (or of its Help), every tab Classic
//      shows on the Ledger, the Chronicle and a realm's page is reached in New through its groups, and found by name
//      in the page's field and (the world's pages) in the Menu's;
//   4. the Menu and its pages: every row a finger's size on a phone (44 by 44), no word of a row cut short, nothing off
//      the screen, no window over another (tools/hud-read.ts); Back and Forward between its pages.
// On the first light at year 125. (npm run build first; the gate reads dist/.)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { chromium, type Page } from "playwright";
import { hudRead, type HudRead } from "./hud-read.ts";

const argv = process.argv.slice(2),
  soft = argv.includes("--soft") || argv.includes("--ci"),
  arg = (name: string) => {
    const at = argv.indexOf(name);
    return at >= 0 ? argv[at + 1] : undefined;
  },
  shots = arg("--shots"),
  onlyView = arg("--only");
if (shots) mkdirSync(shots, { recursive: true });
const slow = (ms: number) => (soft ? ms * 4 : ms);
const say = (s: string) => console.log(`  ${s}`);

console.log("the layout gate");
const root = fileURLToPath(new URL("..", import.meta.url)),
  server = await preview({ root, logLevel: "silent", preview: { port: 4411, strictPort: false } }),
  base = server.resolvedUrls!.local[0]!,
  browser = await chromium.launch({
    args: soft
      ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
      : ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"],
  });

const VIEWS = [
  {
    name: "phone",
    options: {
      viewport: { width: 430, height: 932 },
      deviceScaleFactor: soft ? 1 : 2,
      hasTouch: true,
      isMobile: true,
    },
  },
  { name: "desk", options: { viewport: { width: 1366, height: 800 }, deviceScaleFactor: 1 } },
] as const;

const failures: string[] = [];
const READ = hudRead([], 1);
/** The signs of Classic's bar, and the row of the Menu (or of its Help) each is in New. */
const SIGNS: readonly (readonly [classic: string, row: string, help?: boolean])[] = [
  ["Chronicle", "chronicle"],
  ["Ledger", "ledger"],
  ["Numbers", "numbers"],
  ["Matter", "matter"],
  ["Tree of life", "tree-of-life"],
  ["The law", "the-law"],
  ["Concepts", "concepts", true],
  ["The sky", "the-sky"],
  ["Its beginning", "its-beginning"],
  ["Save", "save"],
  ["Saves", "saves"],
  ["Help", "walk", true],
  ["Settings", "settings"],
  ["Main menu", "main-menu"],
];

/** A page's tabs as the window shows them: every section pressed in turn (or its one row), each tab's name. */
const TABS = `(async () => {
  const win = document.querySelector(".page-window");
  const wait = () => new Promise((r) => setTimeout(r, 60));
  const row = () => [...win.querySelectorAll(".tabs:not([hidden]) .tab")].map((b) => b.textContent.trim());
  const sections = [...win.querySelectorAll(".tab-sections:not([hidden]) .tab-section")].map((b) => b.textContent.trim());
  if (!sections.length) return { sections, tabs: row() };
  const tabs = [];
  for (const s of sections) {
    const b = [...win.querySelectorAll(".tab-section")].find((x) => x.textContent.trim() === s);
    if (!b) continue;
    const named = (b.dataset.tabs ?? "").split("|").filter(Boolean);
    b.click();
    await wait();
    const shown = row();
    tabs.push(...(shown.length ? shown : named));
  }
  return { sections, tabs };
})()`;

async function walk(view: (typeof VIEWS)[number]): Promise<void> {
  const context = await browser.newContext(view.options),
    page: Page = await context.newPage(),
    errors: string[] = [],
    phone = view.name === "phone",
    W = view.options.viewport.width;
  page.setDefaultTimeout(slow(60000));
  page.on("pageerror", (e) => errors.push(e.message));
  const k = <T>(code: string): Promise<T> => page.evaluate(code) as Promise<T>;
  const settle = (ms: number) => page.waitForTimeout(slow(ms));
  const fail = (what: string) => {
    failures.push(`${view.name}: ${what}`);
    say(`${view.name}: FAIL ${what}`);
  };
  const check = (what: string, ok: boolean) => {
    if (!ok) fail(what);
    return ok;
  };
  const until = async (what: string, ok: () => Promise<boolean>, ms = slow(25000)) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ok().catch(() => false)) return true;
      await page.waitForTimeout(80);
    }
    fail(`${what} did not come`);
    return false;
  };
  const seen = (selector: string) =>
    k<boolean>(`(() => {
      for (const e of document.querySelectorAll(${JSON.stringify(selector)})) {
        const r = e.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden") {
          let hid = false;
          for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).visibility === "hidden") hid = true;
          if (!hid) return true;
        }
      }
      return false;
    })()`);
  /** A real touch (or click) at the middle of the first of a selector to be seen, scrolled to first. */
  const press = async (selector: string): Promise<boolean> => {
    const where = () =>
      k<{ x: number; y: number } | null>(`(() => {
        for (const e of document.querySelectorAll(${JSON.stringify(selector)})) {
          const r0 = e.getBoundingClientRect();
          if (r0.width === 0 || r0.height === 0) continue;
          e.scrollIntoView({ block: "center", inline: "nearest" });
          const r = e.getBoundingClientRect();
          const x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y);
          if (hit && (hit === e || e.contains(hit))) return { x, y };
        }
        return null;
      })()`);
    let at = await where();
    for (let i = 0; i < 20 && !at; i++) {
      await page.waitForTimeout(slow(100));
      at = await where();
    }
    if (!at) return false;
    await page.waitForTimeout(slow(120));
    at = (await where()) ?? at;
    if (phone) await page.touchscreen.tap(at.x, at.y);
    else {
      await page.mouse.click(at.x, at.y);
      await page.mouse.move(W / 2, 4);
    }
    await page.waitForTimeout(slow(300));
    return true;
  };
  const must = async (what: string, ok: boolean | Promise<boolean>) => {
    if (!(await ok)) throw new Error(what);
  };
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: join(shots, `${view.name}-${name}.png`) });
  };
  /** The chrome read (tools/hud-read.ts): nothing over another, nothing covered, nothing off the screen. */
  const look = async (name: string, fingers = false) => {
    await settle(350);
    const r = await k<HudRead>(READ);
    await shot(name);
    console.log(
      `${view.name} ${name}: ${r.controls} controls, ${r.overlaps.length} overlaps, ${r.covered.length} covered, ${r.off.length} off${fingers ? `, ${r.small.length} small` : ""}`,
    );
    for (const o of r.overlaps) fail(`${name}: overlap: ${o}`);
    for (const c of r.covered) fail(`${name}: covered: ${c}`);
    for (const o of r.off) fail(`${name}: off the screen: ${o}`);
    if (fingers && phone) for (const s of r.small) fail(`${name}: smaller than a finger: ${s}`);
  };
  /** Words of the Menu cut short: a name or its words wider than its box. */
  const clipped = () =>
    k<
      string[]
    >(`[...document.querySelectorAll(".menu-sheet :is(.menu-row-name, .menu-row-words, .menu-title, h3, .layout-choice)")]
      .filter((e) => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1))
      .map((e) => e.textContent.trim().slice(0, 40))`);
  const hold = () => k("globalThis.causalis?.client?.setSpeed?.(0)").catch(() => undefined);
  const layoutNow = () => k<string>("globalThis.causalis.layout()");
  const closePage = async () => {
    await k("globalThis.causalis.closePage?.()").catch(() => undefined);
    await settle(250);
  };
  const openPage = async (ref: string) => {
    await k(`globalThis.causalis.open(${JSON.stringify(ref)})`);
    await must(
      ref,
      until(ref, () => seen(".page-window .page-title"), slow(30000)),
    );
    await settle(900);
  };
  const tabsOf = async (ref: string) => {
    await openPage(ref);
    const got = await k<{ sections: string[]; tabs: string[] }>(TABS);
    await settle(200);
    return got;
  };
  const step = async (name: string, run: () => Promise<unknown>) => {
    try {
      await run();
    } catch (error) {
      fail(`${name}: ${(error as Error).message.slice(0, 200)}`);
      await shot(`failed-${name.replace(/\W+/g, "-")}`);
    }
  };

  // The world, in Classic (a machine's first layout), marked so a page loaded again is known.
  await page.goto(`${base}?universe=earth&seed=${encodeURIComponent("first light")}&year=125`);
  await page.waitForFunction(
    () => ((globalThis as { causalis?: { drawn?: () => number } }).causalis?.drawn?.() ?? 0) > 0,
    undefined,
    { timeout: slow(240000) },
  );
  await hold();
  await settle(1500);
  await k("globalThis.__layoutGate = 1");
  const realm = await k<string | null>(
    `globalThis.causalis.client.query({ type: "search", args: { text: "league", most: 24 } }).then((f) => f.find((x) => x.ref.startsWith("pol:"))?.ref ?? null)`,
  );

  // 1. Classic as it was.
  type Tabs = { sections: string[]; tabs: string[] };
  const none = (): Tabs => ({ sections: [], tabs: [] });
  let classic = { ledger: none(), chronicle: none(), realm: none() };
  await step("classic", async () => {
    check("a machine's first layout is Classic", (await layoutNow()) === "classic");
    check("Classic shows no Menu on the rail", !(await seen(".corner-tools .menu-open")));
    if (phone && !(await seen(".bar .world-menu .link"))) await press(".bar-fold");
    const signs = await k<string[]>(
      `[...document.querySelectorAll(".bar .world-menu .link")].filter((b) => b.getClientRects().length).map((b) => b.title)`,
    );
    for (const [name] of SIGNS) check(`Classic's bar has its sign “${name}”`, signs.includes(name));
    await shot("classic-globe");
    classic = {
      ledger: await tabsOf("world:ledger"),
      chronicle: await tabsOf("world:chronicle"),
      realm: realm ? await tabsOf(realm) : classic.realm,
    };
    check("Classic shows no field over a page's tabs", !(await seen(".page-window .tab-find")));
    check("Classic's Chronicle has no sections", classic.chronicle.sections.length === 0);
    say(
      `${view.name}: Classic: the Ledger ${classic.ledger.tabs.length} tabs in ${classic.ledger.sections.length} sections, the Chronicle ${classic.chronicle.tabs.length}, a realm ${classic.realm.tabs.length}`,
    );
    say(`${view.name}: the Ledger's: ${classic.ledger.tabs.join(", ")}`);
    check("the Ledger's tabs read", classic.ledger.tabs.length >= 20);
    check("the Chronicle's tabs read", classic.chronicle.tabs.length >= 6);
    await openPage("world:ledger#wars");
    await shot("classic-ledger");
    await closePage();
  });

  // 2. The switch, from Classic's settings: at once, nothing loaded again.
  await step("classic to new", async () => {
    await must("Classic's settings", press('.bar .link[title="Settings"]'));
    await must(
      "the switch in Classic's settings",
      until("the switch", () => seen(".inspector .layout-choice")),
    );
    await shot("classic-settings");
    await must("New pressed", press('.inspector .layout-choice[data-layout="new"]'));
    check("the layout is New at once", (await layoutNow()) === "new");
    check("no page was loaded again", (await k<number>("globalThis.__layoutGate ?? 0")) === 1);
    check(
      "the settings stay open as the layout is changed",
      await seen(".inspector .layout-choice.chosen[data-layout='new']"),
    );
    await k(
      `document.querySelector("#hud > .panel:not([hidden]) > .inspector:not([hidden], .page-window) .close")?.click()`,
    );
    await settle(400);
  });

  // 3. New: the Menu on the rail, its rows, its pages.
  await step("new globe", async () => {
    check("New shows the Menu on the rail", await seen(".corner-tools .menu-open"));
    const signs = await k<string[]>(
      `[...document.querySelectorAll(".bar .world-menu .link")].filter((b) => b.getClientRects().length).map((b) => b.title)`,
    );
    check(
      `New's bar keeps ${phone ? "none" : "two"} of the signs (${signs.join(", ") || "none"})`,
      phone ? signs.length === 0 : signs.join() === "Chronicle,Ledger",
    );
    await look("new-globe");
    // (☰ is the Menu's sign in New: the bar's fold, on a phone, is an arrow both ways, never a second ☰.)
    if (phone && (await seen(".bar .bar-fold"))) {
      await must("the bar's fold", press(".bar .bar-fold"));
      check(
        "the folded bar's sign is not the Menu's",
        (await k<string>(`document.querySelector(".bar .bar-fold").textContent`)) === "▾",
      );
      await look("new-globe-folded");
      await must("the bar's fold again", press(".bar .bar-fold"));
    }
  });
  await step("the menu", async () => {
    await must("the Menu", press(".corner-tools .menu-open"));
    await must(
      "the Menu's sheet",
      until("the Menu's sheet", () => seen(".menu-sheet .menu-row")),
    );
    await look("new-menu", true);
    const rows = await k<string[]>(
      `[...document.querySelectorAll(".menu-groups .menu-row")].map((b) => b.dataset.menu)`,
    );
    for (const [name, row, help] of SIGNS)
      if (!help) check(`the Menu has a row for Classic's “${name}” (${row})`, rows.includes(row));
    const groups = await k<string[]>(
      `[...document.querySelectorAll(".menu-groups .menu-group > h3")].map((h) => h.textContent)`,
    );
    check(
      `the Menu's groups are few (${groups.join(", ")})`,
      groups.length >= 3 && groups.length <= 5,
    );
    for (const c of await clipped()) fail(`the Menu: cut short: “${c}”`);
    check("the Menu's first page has no Back", !(await seen(".menu-head .nav-back")));
    // Help, and its pages; Back and Forward.
    await must("Help", press('.menu-row[data-menu="help"]'));
    await look("new-help", true);
    const help = await k<string[]>(
      `[...document.querySelectorAll(".menu-page .menu-row")].map((b) => b.dataset.menu)`,
    );
    for (const [name, row, inHelp] of SIGNS)
      if (inHelp) check(`Help has a row for Classic's “${name}” (${row})`, help.includes(row));
    for (const row of ["whats-next", "walk", "how", "controls", "concepts"])
      check(`Help lists ${row}`, help.includes(row));
    check(
      `Help lists every guide (${help.filter((h) => h.startsWith("guide:")).length})`,
      help.filter((h) => h.startsWith("guide:")).length >= 6,
    );
    for (const c of await clipped()) fail(`Help: cut short: “${c}”`);
    for (const row of help.filter(
      (h) => h.startsWith("guide:") || h === "how" || h === "controls",
    )) {
      await must(row, press(`.menu-page .menu-row[data-menu="${row}"]`));
      check(`${row} says something`, await seen(".menu-page :is(.menu-lines li, .key-line)"));
      if (row === "controls" || row === "guide:hand")
        await look(`new-${row.replace(":", "-")}`, true);
      await must("Back", press(".menu-head .nav-back"));
      check(`Back from ${row} is Help`, await seen('.menu-page .menu-row[data-menu="walk"]'));
    }
    await must("Forward", press(".menu-head .nav-forward"));
    check("Forward goes on again", !(await seen('.menu-page .menu-row[data-menu="walk"]')));
    await must("Back", press(".menu-head .nav-back"));
    await must("Back to the first page", press(".menu-head .nav-back"));
    check("Back from Help is the first page", await seen(".menu-groups .menu-row"));
    // Settings and the saves, pages of the sheet.
    await must("Settings", press('.menu-row[data-menu="settings"]'));
    await must(
      "the settings",
      until("the settings", () => seen(".menu-page .layout-choice")),
    );
    await settle(600);
    await look("new-settings", true);
    const heads = await k<string[]>(
      `[...document.querySelectorAll(".menu-page > h3")].map((h) => h.textContent)`,
    );
    for (const h of ["Layout", "Sound", "Quality", "Speed", "The view", "Blood and wounds"])
      check(`the Menu's settings have “${h}”`, heads.includes(h));
    check("the controls are listed once, under Help", !heads.includes("Controls"));
    await must("Back", press(".menu-head .nav-back"));
    await must("Saves", press('.menu-row[data-menu="saves"]'));
    await must(
      "the saves",
      until("the saves", () => seen(".menu-page button.act")),
    );
    await look("new-saves", true);
    await must("Back", press(".menu-head .nav-back"));
    // Found by name: a row of the Menu, and a tab of the world's pages, opened at one tap.
    await page.fill(".menu-field", "volume");
    await settle(300);
    check("“volume” finds Settings", await seen('.menu-found .menu-row[data-menu="settings"]'));
    await page.fill(".menu-field", "sickness");
    await must(
      "“sickness” finds the Ledger's tab",
      until("the tab found", () =>
        seen('.menu-found .menu-row[data-menu="tab:world:ledger#sickness"]'),
      ),
    );
    await look("new-menu-found", true);
    for (const c of await clipped()) fail(`the Menu's finds: cut short: “${c}”`);
    const found = await k<string[]>(`(async () => {
      const f = document.querySelector(".menu-field"), out = [];
      for (const name of ${JSON.stringify([...classic.ledger.tabs, ...classic.chronicle.tabs])}) {
        f.value = name; f.dispatchEvent(new Event("input"));
        await new Promise((r) => setTimeout(r, 30));
        if (![...document.querySelectorAll(".menu-found .menu-row-name")].some((n) => n.textContent === name)) out.push(name);
      }
      f.value = "sickness"; f.dispatchEvent(new Event("input"));
      return out;
    })()`);
    for (const name of found) fail(`the Menu's field does not find the tab “${name}”`);
    await must(
      "the tab found pressed",
      press('.menu-found .menu-row[data-menu="tab:world:ledger#sickness"]'),
    );
    await must(
      "the Ledger at Sickness",
      until("the Ledger at Sickness", () =>
        k<boolean>(
          `globalThis.causalis.pageOpen() === "world:ledger#sickness" || document.querySelector(".page-window .tab.on")?.textContent.trim() === "Sickness"`,
        ),
      ),
    );
    check("the Menu is put by as its row is pressed", !(await seen(".menu-sheet")));
    await settle(600);
    await look("new-ledger");
  });

  // Every tab Classic shows is in New, through its groups; and found by name in the page's field.
  await step("new tabs", async () => {
    const fresh = {
      ledger: await tabsOf("world:ledger"),
      chronicle: await tabsOf("world:chronicle"),
      realm: realm ? await tabsOf(realm) : none(),
    };
    for (const what of ["ledger", "chronicle", "realm"] as const) {
      const was = classic[what].tabs,
        now = fresh[what].tabs;
      for (const t of was) check(`New's ${what} has Classic's tab “${t}”`, now.includes(t));
      check(
        `New's ${what} has no tab twice (${now.length} for Classic's ${was.length})`,
        new Set(now).size === now.length && now.length === was.length,
      );
      say(
        `${view.name}: New: ${what}: ${now.length} tabs in ${fresh[what].sections.length} groups (${fresh[what].sections.join(", ")})`,
      );
      if (fresh[what].sections.includes("More"))
        say(
          `${view.name}: New: ${what}: in More: ${await k<string>(`[...document.querySelectorAll(".page-window .tab-section")].find((b) => b.textContent.trim() === "More")?.dataset.tabs ?? ""`)}`,
        );
    }
    check("New's Chronicle is in groups", fresh.chronicle.sections.length >= 2);
    if (realm) check("New's realm page is in groups", fresh.realm.sections.length >= 3);
    check("no group of New's realm page is left as More", !fresh.realm.sections.includes("More"));
    await openPage("world:chronicle");
    await look("new-chronicle");
    // The field that finds a tab by name, over a page of nine tabs or more: the Ledger's, a realm's.
    await openPage("world:ledger");
    check("New's long page has the field that finds a tab", await seen(".page-window .tab-find"));
    await page.fill(".page-window .tab-find", "sick");
    await settle(300);
    await look("new-ledger-find");
    await must("the tab found", press(".page-window .tabs .tab"));
    await settle(600);
    check(
      "the tab found by name is open",
      (await k<string>(
        `document.querySelector(".page-window .tab.on")?.textContent.trim() ?? ""`,
      )) === "Sickness",
    );
    check(
      "and its group's row is shown again, the field emptied",
      (await seen(".page-window .tab-sections .tab-section.on")) &&
        (await k<string>(`document.querySelector(".page-window .tab-find").value`)) === "",
    );
    if (realm) {
      await openPage(realm);
      await look("new-realm");
      await page.fill(".page-window .tab-find", "treas");
      await settle(300);
      check(
        "a realm's Treasury is found by name",
        (await k<string>(
          `document.querySelector(".page-window .tabs .tab")?.textContent.trim() ?? ""`,
        )) === "Treasury",
      );
      await page.fill(".page-window .tab-find", "");
    }
  });

  // 2 again. Back to Classic from the Menu, the page and its tab left open (a desk: on a phone a page has the screen,
  // and the rail waits under it), the scale as it was; and the choice kept over a page loaded again.
  await step("new to classic", async () => {
    await openPage("world:ledger#wars");
    const tabWas = await k<string>(
      `document.querySelector(".page-window .tab.on")?.textContent.trim() ?? ""`,
    );
    if (phone) await closePage();
    const scaleWas = await k<string>("globalThis.causalis.scale()");
    await must("the Menu", press(".corner-tools .menu-open"));
    await must("Classic pressed", press('.menu-layout .layout-choice[data-layout="classic"]'));
    await settle(400);
    check("the layout is Classic at once", (await layoutNow()) === "classic");
    check("no page was loaded again", (await k<number>("globalThis.__layoutGate ?? 0")) === 1);
    check("the Menu is put by with its layout", !(await seen(".menu-sheet")));
    check("the Menu's sign leaves the rail", !(await seen(".corner-tools .menu-open")));
    check("the scale is as it was", (await k<string>("globalThis.causalis.scale()")) === scaleWas);
    if (!phone) {
      check(
        `the page is still open at its tab (${tabWas})`,
        (await k<string>(
          `document.querySelector(".page-window .tab.on")?.textContent.trim() ?? ""`,
        )) === tabWas && tabWas === "Wars",
      );
      check("Classic's page has no field again", !(await seen(".page-window .tab-find")));
    }
    await look("classic-again");
    await closePage();
    // New again, then the page loaded anew: the choice is kept.
    if (phone && !(await seen(".bar .world-menu .link"))) await press(".bar-fold");
    await must("Classic's settings", press('.bar .link[title="Settings"]'));
    await must("New pressed", press('.inspector .layout-choice[data-layout="new"]'));
    await page.reload();
    await page.waitForFunction(
      () => ((globalThis as { causalis?: { drawn?: () => number } }).causalis?.drawn?.() ?? 0) > 0,
      undefined,
      { timeout: slow(240000) },
    );
    await hold();
    await settle(1200);
    check("the choice is kept over a page loaded again", (await layoutNow()) === "new");
    check("and its Menu is on the rail", await seen(".corner-tools .menu-open"));
  });

  // The Menu from a land: where Classic's bar has no signs at all.
  await step("the menu from a land", async () => {
    await closePage();
    const towns = await k<{ cell: number; people: number }[]>(
      `globalThis.causalis.client.query({ type: "towns.map", args: {} })`,
    );
    const town = [...towns].sort((x, y) => y.people - x.people)[0]!;
    await k(`globalThis.causalis.descend(${town.cell})`);
    await must(
      "a land",
      until(
        "a land",
        async () => (await k<string>("globalThis.causalis.scale()")) === "region",
        slow(60000),
      ),
    );
    await settle(2000);
    await hold();
    // (A land's card, if one opened with it, put by: on a phone a card has the foot of the screen, and the rail waits.)
    await k(
      `document.querySelector("#hud > .panel:not([hidden]) > .inspector:not([hidden], .page-window) .close")?.click()`,
    );
    await settle(400);
    check("the Menu is on the rail over a land", await seen(".corner-tools .menu-open"));
    await must("the Menu", press(".corner-tools .menu-open"));
    await look("new-menu-land", true);
    check(
      "what starts from the world says so over a land",
      await seen('.menu-row[data-menu="the-sky"][aria-disabled="true"]'),
    );
    await must("Settings", press('.menu-row[data-menu="settings"]'));
    check(
      "the settings open over a land",
      await until("the settings", () => seen(".menu-page .layout-choice")),
    );
    await k("globalThis.causalis.menu.close()");
  });

  for (const e of errors.slice(0, 5)) fail(`page error: ${e.slice(0, 200)}`);
  await context.close();
}

const walked = VIEWS.filter((view) => !onlyView || onlyView === view.name);
await Promise.all(walked.map((view) => walk(view)));
await browser.close();
await server.close();
console.log(
  failures.length
    ? `the layout gate FAILS: ${failures.length}\n${failures.map((f) => `  ${f}`).join("\n")}`
    : "the layout gate passes: Classic as it was, New with every sign and tab of it, the switch at once and kept",
);
process.exit(failures.length ? 1 : 0);
