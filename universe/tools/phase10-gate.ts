// node tools/phase10-gate.ts [--ci] — the Phase 10 gate (docs/architecture §I.10, milestone 99),
// what the viewer asked for, done in a real browser on the built app:
//   1. everything is a page: a land, a town, a realm, a person, a war, a battle, a lineage, a
//      star — each opened by a tap or a link, its numbers explained (the book of concepts);
//   2. the pointer tells what it rests on (a tooltip), and everything drawn can be picked;
//   3. a grand strategy game's chrome: realms named across the political map, its modes and
//      legends, the top bar's numbers opening what they count and broken down in tooltips,
//      search, the outliner, the alerts (a tooltip over a tooltip), the message log, a
//      page's way up, the chronicle and the ledger;
//   4. zoom goes both ways, toward the pointer, and what is seen at one scale is seen at the
//      next: a battle on the globe zoomed into is in its land; zoomed onto there, down on its
//      field to watch it fought (Phase 37), and zoomed into beside it, its village faces it;
//   5. go-to flies, and a person can be kept in view;
//   6. free roam: walked among a village's people, and flown up out of it through its land
//      to the world, and down again;
//   7. zoomed into another star, its own system; into one of its worlds, and back out again.
// (npm run build first; --soft draws in software, as CI's browser does.)
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { chromium, type Page } from "playwright";

const ci = process.argv.includes("--ci"),
  // (Drawn in software, as CI's browser draws with no GPU: its frames come slowly.)
  soft = process.argv.includes("--soft");
const GPU = [
  "--use-angle=d3d11",
  "--ignore-gpu-blocklist",
  "--enable-gpu",
  "--force_high_performance_gpu",
];
const problems: string[] = [];
const say = (line: string) => console.log(`  ${line}`);
const check = (ok: boolean, problem: string) => {
  if (!ok) problems.push(problem);
};
console.log("the Phase 10 gate");

const root = fileURLToPath(new URL("..", import.meta.url)),
  server = await preview({ root, logLevel: "silent", preview: { port: 4262, strictPort: false } }),
  base = server.resolvedUrls!.local[0]!,
  browser = await chromium.launch({
    args: soft ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ci ? [] : GPU,
  }),
  page = await browser.newPage({ viewport: { width: 1366, height: 800 } });
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const k = <T>(code: string): Promise<T> => page.evaluate(code) as Promise<T>;
const scale = () => k<string>("globalThis.causalis.scale()");
const title = () =>
  page.$eval(".page-window .page-title", (e) => e.textContent ?? "").catch(() => "");
const opened = async (ref: string) => {
  await k(`globalThis.causalis.open(${JSON.stringify(ref)})`);
  await page.waitForFunction(
    `document.querySelector(".page-window .page-title")?.textContent && document.querySelector(".page-window .page-title").textContent !== "…"`,
    undefined,
    { timeout: 30000 },
  );
};
/** A wait on the free camera's flight: longer where frames come slowly (its step is per frame). */
const slow = (ms: number) => (ci || soft ? ms * 4 : ms);
const until = async (what: string, ok: () => Promise<boolean>, ms = 60000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await ok()) return true;
    await page.waitForTimeout(250);
  }
  problems.push(`${what} did not come`);
  return false;
};
/** The middle of what a selector names on the screen, or null if it is not shown. */
const centre = (sel: string) =>
  k<{ x: number; y: number } | null>(
    `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`,
  );
// (The pointer is taken there and pressed, or rested, as a viewer's is — not by Playwright's
// own checks, which wait for two frames alike: long where the frames come slowly, as in CI.)
const press = async (sel: string) => {
  // (Where it stands once it stands still: a tool the corner's column moves is pressed where it went.)
  let at = await centre(sel);
  for (let i = 0; i < 20 && at; i++) {
    await page.waitForTimeout(100);
    const now = await centre(sel);
    if (now && Math.abs(now.x - at.x) < 1 && Math.abs(now.y - at.y) < 1) break;
    at = now;
  }
  if (!at) {
    problems.push(`${sel} was not there to press`);
    return false;
  }
  // (What stands over it, if anything does: the press would fall on that instead. Read where it stands at that
  // moment, and again if something does: the corner's column moves its tools as alerts come and go, and a neighbour
  // moved into the place it had a moment before is no cover.)
  let over: string | null = null;
  for (let i = 0; i < 6; i++) {
    at = (await centre(sel)) ?? at;
    over = await k<string | null>(
      `(() => { const e = document.querySelector(${JSON.stringify(sel)}), o = document.elementFromPoint(${at.x}, ${at.y}); return !o || e === o || e?.contains(o) ? null : o.tagName.toLowerCase() + "." + [...o.classList].join("."); })()`,
    );
    if (!over) break;
    await page.waitForTimeout(200);
  }
  if (over) problems.push(`${sel} was covered by ${over} when pressed`);
  await page.mouse.click(at.x, at.y);
  return true;
};
/** How long the host takes to answer (ms): a stalled host stops everything that asks it. */
const hostAnswers = async (what: string) => {
  const t = Date.now();
  await k(`globalThis.causalis.client.query({ type: "world.stats" })`);
  const ms = Date.now() - t;
  if (ms > 10000) problems.push(`the host took ${Math.round(ms / 1000)} s to answer, ${what}`);
  return ms;
};
const rest = async (sel: string) => {
  const at = await centre(sel);
  if (!at) return false;
  await page.mouse.move(at.x - 3, at.y);
  await page.mouse.move(at.x, at.y);
  return true;
};
/** Do `step` until `done`, for at most `ms` (by time, not by count: the frames may come slowly). */
const whileNot = async (done: () => Promise<boolean>, step: () => Promise<void>, ms: number) => {
  const end = Date.now() + ms;
  while (Date.now() < end && !(await done())) await step();
};

await page.goto(`${base}?universe=earth&year=400`);
await page.waitForFunction(
  () => ((globalThis as any).causalis?.drawn?.() as number) > 0,
  undefined,
  {
    timeout: 900000,
  },
);
// (Held still: what is chosen stays as it was chosen.)
await k("globalThis.causalis.client.setSpeed(0)");
await page.waitForTimeout(1500);

// 1. Everything a page, its numbers explained.
{
  const map = await k<{ cell: number; people: number; centre: number }[]>(
      `globalThis.causalis.client.query({ type: "people.map" })`,
    ),
    land = [...map].sort((a, b) => b.people - a.people)[0]!,
    towns = await k<{ ref: string; name: string }[]>(
      `globalThis.causalis.client.query({ type: "settlements", args: { cell: ${land.cell} } })`,
    ),
    realms = await k<{ ref: string; people: number }[]>(
      `globalThis.causalis.client.query({ type: "realms.map" })`,
    ),
    wars = await k<{ year: number; wars: { ref: string; battles: { event: string }[] }[] }>(
      `globalThis.causalis.client.query({ type: "wars.map" })`,
    );
  const refs = [
    `cell:0:${land.cell}`,
    towns[0]!.ref,
    [...realms].sort((a, b) => b.people - a.people)[0]!.ref,
    ...(wars.wars[0] ? [wars.wars[0].ref] : []),
    ...(wars.wars.find((w) => w.battles.length)
      ? [wars.wars.find((w) => w.battles.length)!.battles[0]!.event]
      : []),
    "world:chronicle",
    "world:ledger",
    "concept:index",
  ];
  const titles: string[] = [];
  for (const ref of refs) {
    await opened(ref);
    titles.push(await title());
  }
  say(`pages opened: ${titles.map((t) => `“${t}”`).join(", ")}`);
  check(
    titles.every((t) => t.length > 1),
    "a page opened without a title",
  );
  // A land's numbers link to their concepts; one opens its page.
  await opened(`cell:0:${land.cell}`);
  const concepts = await page.$$(".page-window .concept-link");
  say(`a land's numbers explained: ${concepts.length} linked to the book of concepts`);
  check(concepts.length >= 2, "a land's numbers are not linked to the book of concepts");
  if (concepts[0]) {
    await press(".page-window .concept-link");
    await page.waitForTimeout(1200);
    const t = await title(),
      lines = await page.$$eval(".page-window .block-text p", (x) => x.length);
    say(`a concept opened: “${t}”, ${lines} lines`);
    check(lines >= 2, "a concept's page says too little");
  }
  const index = await k<{ tabs: { blocks: { items?: unknown[] }[] }[] }>(
    `globalThis.causalis.client.query({ type: "page", args: { ref: "concept:index" } })`,
  );
  const count = index.tabs[0]?.blocks[0]?.items?.length ?? 0;
  say(`the book of concepts: ${count} concepts`);
  check(count >= 12, "the book of concepts is thin");
  // Its way up: a town's page leads up through its realm and land.
  await opened(towns[0]!.ref);
  const crumbs = await page
    .$eval(".page-window .page-crumbs", (e) => e.textContent ?? "")
    .catch(() => "");
  say(`a town's way up: ${crumbs}`);
  check(crumbs.startsWith("The world") && crumbs.includes("›"), "a page shows no way up");
  await k(`document.querySelector(".page-window .close")?.click()`);
}

// 2. The pointer tells what it rests on.
{
  await page.mouse.move(683, 470);
  await page.mouse.move(690, 474);
  const shown = await until(
    "a tooltip over the globe",
    async () => !(await page.$eval(".tooltip", (e) => (e as HTMLElement).hidden)),
    8000,
  );
  if (shown)
    say(`a tooltip: ${(await page.$eval(".tooltip", (e) => e.textContent ?? "")).slice(0, 80)}`);
  await page.mouse.move(5, 790);
}

// 3. The chrome: the political map, its modes; the top bar's numbers; search; the outliner.
{
  await press(".mapmodes .mode[aria-label='Realms']");
  await page.waitForTimeout(6000);
  const names = await page.$$eval(".mapname", (x) => x.length);
  say(`realms named across the map: ${names}`);
  check(names >= 3, "the political map names too few realms");
  for (const mode of ["Diplomacy", "War"]) {
    await press(`.mapmodes .mode[aria-label='${mode}']`);
    await page.waitForTimeout(2500);
    const legend = await page.$eval(".mapmodes .legend-title", (e) => e.textContent ?? "");
    check(legend === mode, `the ${mode} map mode did not show its legend`);
  }
  await press(".mapmodes .mode[aria-label='Land']");
  // A chip of the top bar: its tab of the ledger.
  await press(".world-stats .stat-chip:nth-child(3)");
  await page.waitForTimeout(1500);
  const tab = await page.$eval(".page-window .tab.on", (e) => e.textContent ?? "").catch(() => "");
  say(`the realms' number opens: ${await title()}, on ${tab}`);
  check(tab === "Realms", "the top bar's realms did not open the ledger's realms");
  // Search.
  await page.keyboard.press("/");
  const realm = await k<string>(
    `globalThis.causalis.client.query({ type: "realms.map" }).then((r) => r.sort((a, b) => b.people - a.people)[0].short)`,
  );
  await page.keyboard.type(realm);
  await page.waitForSelector(".search-result", { timeout: 15000 });
  const found = await page.$$eval(".search-result .search-title", (x) =>
    x.map((e) => e.textContent ?? ""),
  );
  say(`searched for “${realm}”: ${found.slice(0, 4).join(", ")}`);
  check(
    found.some((f) => f.includes(realm)),
    "search did not find a realm by its seat's name",
  );
  await press(".search-result");
  await page.waitForTimeout(1500);
  // Follow it: the outliner lists it.
  const follow = await page.$(".page-window .follow");
  if (follow) {
    await press(".page-window .follow");
    await page.waitForTimeout(1500);
  }
  await press(".outliner-open");
  await page.waitForTimeout(500);
  const outlined = await page.$$eval(".outliner-row", (x) => x.length);
  say(`the outliner: ${outlined} followed`);
  check(outlined >= 1, "what was followed is not in the outliner");
  await press(".outliner-open");
  // The alerts: a realm at war followed, its war lit under the bar; rested on, its cases told,
  // and a name in them told in turn; tapped, listed.
  const fighting = await k<{ ref: string } | undefined>(
    `globalThis.causalis.client.query({ type: "world.breakdown", args: { what: "wars" } }).then((b) => b.lines[0]?.[0])`,
  );
  if (fighting) {
    const war = await k<{ subtitle: ({ ref?: string } | string)[] }>(
        `globalThis.causalis.client.query({ type: "page", args: { ref: ${JSON.stringify(fighting.ref)} } })`,
      ),
      side = war.subtitle.find((x) => typeof x !== "string" && x.ref?.startsWith("pol:")) as
        { ref: string } | undefined;
    if (side)
      await k(
        `globalThis.causalis.client.query({ type: "observe.watch", args: { ref: ${JSON.stringify(side.ref)}, on: true } })`,
      );
    const lit = await until(
      "the war alert",
      async () => (await page.$$(".alerts-row .alert.tone-war")).length > 0,
      30000,
    );
    if (lit) {
      const alerts = await page.$$eval(".alerts-row .alert", (x) =>
        x.map((e) => e.getAttribute("aria-label") ?? ""),
      );
      // A short rail folds alerts into More. Exercise that path, then make room
      // for the standalone alert so its nested hover tips are still tested.
      const folded = await page.locator(".alerts-row .alert.tone-war").evaluate(
        (el) => el.classList.contains("folded"),
      );
      if (folded) {
        await press(".corner-more");
        await press(".corner-more-row.tone-war");
        await until("war cases from More", async () =>
          (await page.locator(".alert-list:not([hidden]) .alert-open").count()) > 0, 5000);
        await page.setViewportSize({ width: 1366, height: 1080 });
        await page.waitForSelector(".alerts-row .alert.tone-war", { state: "visible" });
        if (await centre(".alert-list:not([hidden]) .alert-open"))
          await press(".alerts-row .alert.tone-war");
      }
      await rest(".alerts-row .alert.tone-war");
      await until(
        "the war alert's tooltip",
        async () => (await page.$$(".hovertip")).length > 0,
        5000,
      );
      const tip = await page.$eval(".hovertip", (e) => e.textContent ?? "").catch(() => "");
      await rest(".hovertip .ref-link");
      const nested = await until(
        "a tooltip over the tooltip",
        async () => (await page.$$(".hovertip")).length >= 2,
        5000,
      );
      await page.mouse.move(683, 790);
      // (They go a moment after the pointer leaves: on a runner whose frames take a second, that
      // moment comes a frame or two late. What is asked is that they go, not how fast a machine is.)
      const putAway = Date.now() + slow(3000);
      await page.waitForTimeout(800);
      while (Date.now() < putAway && (await page.$$(".hovertip")).length > 0)
        await page.waitForTimeout(150);
      const left = (await page.$$(".hovertip")).length;
      await press(".alerts-row .alert.tone-war");
      const listed = await page.$$eval(".alert-list:not([hidden]) .alert-open", (x) => x.length);
      await press(".alerts-row .alert.tone-war");
      say(
        `alerts: ${alerts.join(", ")}; told: ${tip.slice(0, 70)}…; a name in it told: ${nested}; put away: ${left === 0}; listed: ${listed}`,
      );
      check(
        tip.includes("war") || tip.includes("War"),
        "the war alert's tooltip did not tell its war",
      );
      check(left === 0, "the tooltips stayed when the pointer left them");
      check(listed >= 1, "the war alert did not list its war");
      if (folded) await page.setViewportSize({ width: 1366, height: 800 });
    }
  } else say("no war being fought: the war alert is not tried");
  // The top bar's people, broken down by realm (once the alerts' tips are put away: the newest
  // tip is the one read, not one still fading from the last step).
  await page.mouse.move(683, 790);
  await until(
    "the alerts' tips put away",
    async () => (await page.$$(".hovertip")).length === 0,
    5000,
  );
  await rest(".world-stats .stat-chip:nth-child(1)");
  const peopleTip = () =>
    page.$$eval(".hovertip", (tips) => tips.at(-1)?.textContent ?? "").catch(() => "");
  await until(
    "the people's breakdown",
    async () => (await peopleTip()).includes("The most peopled realms"),
    slow(5000),
  );
  const people = await peopleTip();
  say(`the people broken down: ${people.slice(0, 90)}…`);
  check(people.includes("The most peopled realms"), "the top bar's people were not broken down");
  await page.mouse.move(683, 790);
  // Two years pass; the message log keeps what was told of what is followed.
  await k("globalThis.causalis.client.setSpeed(86400 * 365)");
  await page.waitForTimeout(2000);
  await k("globalThis.causalis.client.setSpeed(0)");
  await page.waitForTimeout(2000);
  // (🔊 back among the corner's tools first: by itself a moment after the corner came back, on a slow runner it lay
  // over the rail when this was pressed. What is asked is that the log opens, not how fast a machine is.)
  await until(
    "🔊 back among the corner's tools",
    async () => (await page.$$(".sound-button.free")).length === 0,
    slow(5000),
  );
  await press(".log-open");
  await until("the message log", async () => (await title()) === "The message log", 15000);
  const told = await page.$$eval(".page-window .table tr.entry", (x) => x.length);
  say(`the message log: ${told} told`);
  // The chronicle and the ledger: their tabs.
  await opened("world:chronicle");
  const ctabs = await page.$$eval(".page-window .tab", (x) => x.map((e) => e.textContent ?? ""));
  await opened("world:ledger");
  // (Its tabs stand in sections: those of every section, as each section's button names them.)
  const ltabs = await page.$$eval(".page-window .tab, .page-window .tab-section", (x) =>
    x.flatMap((e) =>
      e.classList.contains("tab-section")
        ? ((e as HTMLElement).dataset.tabs ?? "").split("|")
        : [e.textContent ?? ""],
    ),
  );
  say(`the chronicle's tabs: ${ctabs.join(", ")}; the ledger's: ${ltabs.join(", ")}`);
  check(ctabs.includes("Firsts") && ctabs.includes("Ages"), "the chronicle lacks its comparisons");
  check(ltabs.includes("Realms") && ltabs.includes("Wars"), "the ledger lacks its tables");
  await k(`document.querySelector(".page-window .close")?.click()`);
}

// 4. Zoom both ways: a battle on the globe zoomed into, in its land, fought on its field, faced in
// its village.
{
  say(`the host answers in ${await hostAnswers("before the zoom")} ms`);
  // (The latest fought in a land with a town, to be seen from its village after: a battle on a
  // land no town stands on has only its field to go down onto.)
  const battle = await k<{ event: string; spot: number; year: number } | null>(`(async () => {
    const c = globalThis.causalis.client,
      wars = await c.query({ type: "wars.map" }),
      province = c.latestFrame("globe")?.arrays.province;
    for (const b of wars.wars
      .flatMap((w) => w.battles)
      .filter((b) => b.spot >= 0 && wars.year - b.year <= 1)
      .sort((a, b) => b.year - a.year)) {
      const land = province?.[b.spot] ?? -1;
      if (land >= 0 && (await c.query({ type: "land.heart", args: { cell: land } }))) return b;
    }
    return null;
  })()`);
  if (!battle) say("no battle lately by a town: the zoom through a battle is not tried");
  else {
    await k(`globalThis.causalis.faceSpot(${battle.spot}, 1.5)`);
    await page.waitForTimeout(1500);
    await whileNot(
      async () => (await scale()) !== "globe",
      async () => {
        const at = (await k<{ x: number; y: number } | null>(
          `globalThis.causalis.spotOnScreen(${battle.spot})`,
        )) ?? { x: 683, y: 470 };
        await page.mouse.move(at.x, at.y);
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(60);
      },
      120000,
    );
    await page.waitForTimeout(2500);
    const land = await k<{ battles: number; marches: number }>("globalThis.causalis.landWars()");
    say(
      `zoomed into the battle's land: ${await scale()}, ${land.battles} battles and ${land.marches} hosts drawn`,
    );
    check(
      (await scale()) === "region" && land.battles >= 1,
      "a battle zoomed into was not in its land",
    );
    // Where the land's battles are marked on the screen, by the eye as it is now (not under their
    // names: a slow machine moves those a frame late, and the zoom toward the pointer carries the
    // mark further off it each step). One battle followed all the way in, as a player would.
    const marks = () =>
        k<{ ref: string; x: number; y: number }[]>("globalThis.causalis.battlesOnScreen()"),
      followed = { ref: battle.event as string | null };
    // Whether it is being fought at this moment (the clock held): from its eve until the beaten fly,
    // the way in to a battle goes into the town it is fought before (Phase 55 wave 4, asked for
    // 2026-10-27: "i meant open world warfare on town view not land view"); a battle past, onto its
    // field.
    const townNow = await k<string | null>(
      `globalThis.causalis.battleTownNow(${JSON.stringify(battle.event)})`,
    );
    // Zoomed onto the battle: into its town while it is fought, else down on its field, to watch it
    // fought (Phase 37 M186).
    await whileNot(
      async () => (await scale()) !== "region",
      async () => {
        const on = await marks(),
          at = on.find((m) => m.ref === followed.ref) ?? on[0];
        if (at) {
          followed.ref = at.ref;
          await page.mouse.move(at.x, at.y);
        }
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(60);
      },
      120000,
    );
    const watched = () => k<{ event: string } | null>("globalThis.causalis.battle()");
    if (townNow) {
      const views = () => k<{ at: string | null }>("globalThis.causalis.warViews()");
      // (Come to the town, and its battle laid there: the switcher lit at "town".)
      await whileNot(
        async () => (await scale()) === "village" && (await views()).at === "town",
        () => page.waitForTimeout(250),
        slow(30000),
      );
      const at = (await views()).at;
      say(`zoomed onto its battle while it is fought: ${await scale()}, before ${townNow} (${at})`);
      check(
        (await scale()) === "village" && at === "town" && !(await watched()),
        "zooming onto a battle being fought did not go into the town it is fought before",
      );
      // Its close field a tap away in the switcher.
      await k(`globalThis.causalis.warView("field")`);
    }
    await whileNot(
      async () => !!(await watched()),
      () => page.waitForTimeout(250),
      slow(30000),
    );
    const onField = await watched();
    say(`zoomed onto its battle: ${await scale()}, its field ${onField?.event ?? "not come to"}`);
    check(
      (await scale()) === "battle" && !!onField?.event.startsWith("ev:"),
      "zooming onto a land's battle did not come down on its field",
    );
    // Back to its land; and zoomed into beside the battle, not onto it: its village, facing it.
    await page.locator(".battle-panel button", { hasText: "The land" }).click();
    await whileNot(
      async () => (await scale()) === "region",
      () => page.waitForTimeout(250),
      slow(30000),
    );
    await page.waitForTimeout(1500);
    const beside = async () => {
      const all = await marks(),
        m = all.find((o) => o.ref === followed.ref) ?? all[0];
      if (!m) return null;
      const size = await k<{ w: number; h: number }>("({ w: innerWidth, h: innerHeight })");
      for (let a = 0; a < 16; a++) {
        const x = m.x + 125 * Math.cos((a * Math.PI) / 8),
          y = m.y + 125 * Math.sin((a * Math.PI) / 8);
        if (x < 20 || y < 160 || x > size.w - 20 || y > size.h - 20) continue;
        if (all.every((o) => Math.hypot(o.x - x, o.y - y) > 100)) return { x, y };
      }
      return null;
    };
    await whileNot(
      async () => (await scale()) !== "region",
      async () => {
        const at = await beside();
        if (at) await page.mouse.move(at.x, at.y);
        await page.mouse.wheel(0, -240);
        await page.waitForTimeout(60);
      },
      120000,
    );
    // Come down, and the swoop in to the fight over (it may be slow to draw).
    await page.waitForTimeout(3500);
    await whileNot(
      async () => !(await k<boolean>("globalThis.causalis.rig.flying")),
      () => page.waitForTimeout(250),
      slow(30000),
    );
    // What the middle of the view is on (about it: a villager or a beast may pass before it). (No panel's bar up yet: the town
    // still readying, drawn in software; it is read again.)
    const view = { on: null as string | null };
    await whileNot(
      async () => !!view.on?.startsWith("ev:"),
      async () => {
        view.on = await k<string | null>(
          `(() => { const c = globalThis.causalis, bar = document.querySelector(".panel:not([hidden]) > header.bar"); if (!bar) return null; const top = bar.getBoundingClientRect().bottom, x = innerWidth / 2, y = (innerHeight + top) / 2; for (const dx of [0, -40, 40, -80, 80]) for (const dy of [0, -30, 30]) { const r = c.refAt(x + dx, y + dy); if (r && r.startsWith("ev:")) return r; } return c.refAt(x, y); })()`,
        );
        if (!view.on?.startsWith("ev:")) await page.waitForTimeout(500);
      },
      // (As long as slow frames need: the swoop to the fight is drawn frame by frame.)
      slow(20000),
    );
    const fight = view.on;
    say(`on into its village: ${await scale()}, the view on ${fight ?? "nothing"}`);
    if ((await scale()) !== "village")
      say(
        `the zoom as it stood: ${JSON.stringify(await k<unknown>("globalThis.causalis.zoomState?.() ?? null"))}`,
      );
    check(
      (await scale()) === "village",
      "zooming into a land's battle did not come to its village",
    );
    check(!!fight && fight.startsWith("ev:"), "the village's view does not face its battle");
    // And back out again, both ways: the wheel turned at the middle of the screen, or where the ground itself is under the
    // pointer nearest it. (Come out of the village, the land's marks and windows stand where they stand: one over the pointer takes the
    // wheel, as it would a viewer's. On ci/release-12 the land's eye stood at 77 and at 124 of its 260 with nothing pushed
    // and nothing hushing the wheel: the wheel never came to the ground.)
    let rest = { x: 0, y: 0 },
      under = "";
    const onGround = () =>
      k<{ x: number; y: number; under: string }>(`(() => {
        const c = [...document.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height)[0], w = innerWidth, h = innerHeight, at = ${JSON.stringify(rest)};
        const what = (x, y) => { const o = document.elementFromPoint(x, y); return o === c ? "" : o ? o.tagName.toLowerCase() + "." + [...o.classList].join(".") : "nothing"; };
        const there = what(at.x, at.y);
        if (!there) return { x: at.x, y: at.y, under: "" };
        let best = null, d = Infinity;
        for (let y = 40; y < h - 40; y += 30)
          for (let x = 40; x < w - 40; x += 30) {
            if (what(x, y)) continue;
            const e = Math.hypot(x - w / 2, y - h / 2);
            if (e < d) { d = e; best = { x, y }; }
          }
        return best ? { ...best, under: there } : { x: at.x, y: at.y, under: there };
      })()`);
    rest = await k<{ x: number; y: number }>("({ x: innerWidth / 2, y: innerHeight / 2 })");
    // (Every wheel the page is given from here, and what the rig made of each: told where it did not come back.)
    await k(`(() => {
      const w = globalThis, r = w.causalis.rig, z = r.zoom.bind(r);
      w.__wheels = [];
      w.__zooms = [];
      addEventListener("wheel", (e) => {
        w.__wheels.push({ t: Math.round(performance.now()), on: e.target.tagName + "." + String(e.target.className).slice(0, 30), dy: e.deltaY, scale: w.causalis.scale(), enabled: r.enabled, hushed: Number.isFinite(r.hushedFor) ? Math.round(r.hushedFor) : -1, distance: +r.distance.toFixed(2) });
        if (w.__wheels.length > 400) w.__wheels.shift();
      }, { capture: true, passive: true });
      r.zoom = (f, x, y) => {
        const before = r.distance;
        z(f, x, y);
        w.__zooms.push({ t: Math.round(performance.now()), before: +before.toFixed(2), after: +r.distance.toFixed(2), pushing: +r.pushing.toFixed(2), scale: w.causalis.scale() });
        if (w.__zooms.length > 400) w.__zooms.shift();
      };
    })()`);
    // Wheeled out until the globe, as many wheels as the way out needs: each draws the eye back 1.27 times (exp of 240 at
    // 0.001), from where it stands to its scale's farthest, and a few more push past it, in the town and again over its
    // land. Each is waited for as long as a slow runner takes: on ci/release-15, drawn in software, a wheel came every 5 to
    // 6.5 s, and the 120 s the gate gave the whole way ran out over the land at 77 of its 260, every wheel taken and the eye
    // drawn back by each. (At the edge two wheels go together, as a viewer's do: a push past it eases off at 1.5 a second
    // of the rig's clock (render/orbit.ts), and one 6 s after another would never come to view/zoom.ts BEYOND.) What fails
    // is three wheels in a row that neither draw the eye back, nor push past the edge, nor go on to the next scale (none
    // counted while a swap is under way or the wheel is hushed after it), or more wheels than the way out needs.
    type Zoom = {
      scale: string;
      through: boolean;
      distance: number;
      max: number;
      pushing: number;
      hushedFor: number;
    };
    const zoomNow = () => k<Zoom>("globalThis.causalis.zoomState()"),
      wheelsTo = (z: Zoom) =>
        Math.ceil(Math.log(Math.max(1, z.max / z.distance)) / (240 * 0.001)) + 3,
      PER_WHEEL = 8000;
    let was = await zoomNow(),
      wheels = 0,
      swaps = 0,
      needed = wheelsTo(was),
      stalls = 0,
      stalled: string | null = null;
    const outFrom = `${was.scale} at ${was.distance.toFixed(1)} of ${was.max}`,
      outStart = Date.now(),
      seen = (now: Zoom) => {
        // (On to the next scale: the wheels it needs from where its eye is set down.)
        if (now.scale !== was.scale && now.scale !== "globe") {
          swaps++;
          needed = wheels + wheelsTo(now);
        }
        if (now.scale !== was.scale) stalls = 0;
        was = now;
      };
    while (was.scale !== "globe") {
      if (Date.now() - outStart > needed * PER_WHEEL + 30000 * (swaps + 1)) {
        stalled = `the time of ${needed} wheels ran out`;
        break;
      }
      if (was.through || was.hushedFor !== 0) {
        await page.waitForTimeout(250);
        seen(await zoomNow());
        continue;
      }
      if (wheels >= needed) {
        stalled = `${wheels} wheels, more than the ${needed} the way out needs`;
        break;
      }
      const g = await onGround(),
        edge = was.distance >= was.max * 0.999;
      if (g.under) under = g.under;
      rest = { x: g.x, y: g.y };
      await page.mouse.move(g.x, g.y);
      for (let n = edge ? 2 : 1; n > 0; n--) {
        await page.mouse.wheel(0, 240);
        wheels++;
        await page.waitForTimeout(40);
      }
      const now = await zoomNow(),
        on =
          now.scale !== was.scale ||
          now.through ||
          now.distance > was.distance * 1.01 ||
          now.pushing > 0;
      stalls = on ? 0 : stalls + 1;
      if (stalls >= 3) {
        stalled = `three wheels in a row drew the eye no further back (${now.scale} at ${now.distance.toFixed(1)} of ${now.max})`;
        break;
      }
      seen(now);
    }
    say(
      `zooming out: ${wheels} wheels from ${outFrom}, ${swaps} scale${swaps === 1 ? "" : "s"} passed on the way${stalled ? `; stopped: ${stalled}` : ""}`,
    );
    if (under) say(`zooming out, the pointer moved off ${under} to the ground`);
    await page.waitForTimeout(1500);
    // (Where it did not come back: the zoom as it stood, read for why. On ci/release-11 it did not, twice, where on
    // ci/release-10 it did with the same camera and zoom; and drawn in software here it did not at release-10's tip either.)
    if ((await scale()) !== "globe") {
      say(
        `the zoom as it stood: ${JSON.stringify(await k<unknown>("globalThis.causalis.zoomState?.() ?? null"))}`,
      );
      say(
        `the wheels it was given and what the rig did: ${JSON.stringify(
          await k<unknown>(`(() => {
            const w = globalThis, by = {};
            for (const z of w.__zooms) by[z.scale] = (by[z.scale] ?? 0) + 1;
            return { wheels: w.__wheels.length, zooms: w.__zooms.length, zoomsBy: by, lastWheels: w.__wheels.slice(-4), lastZooms: w.__zooms.slice(-4) };
          })()`),
        )}`,
      );
    }
    check((await scale()) === "globe", "zooming out from a village did not come back to the globe");
  }
}

// 5. Go-to flies; a person kept in view.
{
  const realms = await k<{ ref: string; people: number }[]>(
    `globalThis.causalis.client.query({ type: "realms.map" })`,
  );
  await opened([...realms].sort((a, b) => b.people - a.people)[2]!.ref);
  await press(".page-window .go-to");
  const rig = { flying: false };
  await whileNot(
    async () => rig.flying,
    async () => {
      rig.flying = await k<boolean>("globalThis.causalis.rig.flying");
      if (!rig.flying) await page.waitForTimeout(100);
    },
    10000,
  );
  const flying = rig.flying;
  await page.waitForTimeout(1500);
  say(`“go to” a realm on the globe: ${flying ? "flown there" : "not flown"}, at ${await scale()}`);
  check(flying && (await scale()) === "globe", "go-to did not fly within the globe");
}

// 6. Free roam: walked, and flown out through the scales and down again.
{
  const map = await k<{ cell: number; people: number }[]>(
      `globalThis.causalis.client.query({ type: "people.map" })`,
    ),
    land = [...map].sort((a, b) => b.people - a.people)[0]!,
    towns = await k<{ ref: string }[]>(
      `globalThis.causalis.client.query({ type: "settlements", args: { cell: ${land.cell} } })`,
    );
  await k(`globalThis.causalis.goTo(${JSON.stringify(towns[0]!.ref)})`);
  await until("the village gone to", async () => (await scale()) === "village", 90000);
  await page.waitForTimeout(2500);
  // Kept in view: a person of the village (from its plan: at night they are indoors, not to
  // be found on the screen), their page, its scene action.
  const plan = await k<{ people: { ref: string }[] }>(
      `globalThis.causalis.client.query({ type: "village.plan", args: { ref: ${JSON.stringify(towns[0]!.ref)} } })`,
    ),
    person = plan.people[0]?.ref ?? null;
  if (person) {
    await opened(person);
    // (Pressed, and its tick waited on: where the frames come slowly, as under software GL in CI,
    // a press is answered only after the frame being drawn. Unanswered, pressed once more, as a
    // viewer would.)
    const keptText = () =>
      page.$eval(".page-window .scene-act", (e) => e.textContent ?? "").catch(() => "");
    for (let tries = 0; tries < 2 && !(await keptText()).includes("✓"); tries++) {
      if (await page.$(".page-window .scene-act")) await press(".page-window .scene-act");
      const end = Date.now() + slow(5000);
      while (Date.now() < end && !(await keptText()).includes("✓")) await page.waitForTimeout(200);
    }
    const kept = await keptText();
    say(`a person kept in view: ${kept}`);
    check(kept.includes("✓"), "a person could not be kept in view");
    await k(`document.querySelector(".page-window .close")?.click()`);
  } else problems.push("the village has no one to keep in view");
  await press(".free-walk");
  await page.waitForTimeout(600);
  const walking = await k<string>("globalThis.causalis.roaming()");
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  await page.keyboard.up("KeyW");
  await press(".free-fly");
  await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("KeyE");
  await until(
    "the land, flown up out of the village",
    async () => (await scale()) === "region",
    slow(30000),
  );
  // (Let go the moment the world comes: held on, it would go on rising into the sky. A frame's
  // step is at most a tenth of a second — a stalled frame does not throw the eye far — so where
  // frames come slowly, as under software GL in CI, the climb takes the longer.)
  // (Waited on while it rises: where frames come slowly the climb is slow, not stuck; it is
  // stuck only when it rises no more for a long while.)
  const risen = Date.now() + slow(240_000);
  let height = -Infinity,
    rose = Date.now();
  while (Date.now() < risen && (await scale()) !== "globe") {
    await page.waitForTimeout(100);
    const s = await k<{ x: number; y: number; z: number }>("globalThis.causalis.freeState()"),
      h = (await scale()) === "region" ? s.y : Math.hypot(s.x, s.y, s.z);
    if (h > height + 1e-3) {
      height = h;
      rose = Date.now();
    } else if (Date.now() - rose > slow(30_000)) break;
  }
  await page.keyboard.up("KeyE");
  await page.keyboard.up("ShiftLeft");
  check((await scale()) === "globe", "the world, flown up out of the land, did not come");
  // Given back and taken again: the camera faces the world squarely (however high it rose) —
  // once it has come through into the world and is flying there again.
  await until(
    "flying over the world",
    async () =>
      (await k<string>("globalThis.causalis.roaming()")) === "fly" &&
      !(await k<{ passing: boolean }>("globalThis.causalis.freeState()")).passing,
    slow(15000),
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await press(".free-fly");
  await page.waitForTimeout(400);
  // (Over the land flown up out of: the dive comes down into it.)
  const below = await k<{ province: number } | null>("globalThis.causalis.spotBelow()");
  say(`over the world, above the land flown from: ${below?.province === land.cell}`);
  check(below?.province === land.cell, "flown up out of a land, the world was not faced over it");
  await page.keyboard.down("KeyW");
  const dived = await until(
    "a land, flown down from the world",
    async () => (await scale()) === "region",
    slow(60000),
  );
  await page.keyboard.up("KeyW");
  // (Once through into the land and flying there again.)
  for (const end = Date.now() + slow(10000); Date.now() < end;) {
    const on = await k<boolean>(
      `globalThis.causalis.roaming() === "fly" && !globalThis.causalis.freeState().passing`,
    );
    if (on) break;
    await page.waitForTimeout(100);
  }
  const flown = await k<string>("globalThis.causalis.roaming()");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  const back = await k<string>("globalThis.causalis.roaming()");
  say(
    `free roam: ${walking} in the village, ${flown} out to the world and down again, ${back} after Esc`,
  );
  check(
    walking === "walk" && flown === "fly" && back === "orbit",
    "free roam did not walk, fly and give the camera back",
  );
}

// 7. The stars: into another star's own system, into one of its worlds, and back out again.
{
  await k("globalThis.causalis.stars()");
  await until("the stars about us", async () => (await scale()) === "cluster", 60000);
  await page.waitForTimeout(1500);
  const star = await k<{ ref: string } | null>(
    `globalThis.causalis.client.query({ type: "galaxy.cluster" }).then((c) => c.stars.find((s) => s.distance > 0 && s.planets > 1) ?? null)`,
  );
  if (!star) say("no star about us with worlds: its system is not tried");
  else {
    const ref = JSON.stringify(star.ref),
      skyOf = () => k<string | null>("globalThis.causalis.skyOf()");
    // (Zoomed through toward the star under the pointer.)
    const at = await k<{ x: number; y: number } | null>(`globalThis.causalis.starOnScreen(${ref})`);
    await k(`globalThis.causalis.rig.pointer = ${JSON.stringify(at)}`);
    await k(`globalThis.causalis.zoomThrough("in")`);
    await until("its system", async () => (await skyOf()) === star.ref, 60000);
    const bodies = await k<number>("globalThis.causalis.skyBodies()");
    await k("globalThis.causalis.rig.pointer = null");
    await k(`globalThis.causalis.zoomThrough("in")`);
    const world = await until("one of its worlds", async () => (await scale()) === "world", 60000);
    await k(`globalThis.causalis.zoomThrough("out")`);
    const back = await until("its system again", async () => (await skyOf()) === star.ref, 60000);
    await k(`globalThis.causalis.zoomThrough("out")`);
    const out = await until("the stars again", async () => (await scale()) === "cluster", 60000);
    say(
      `into another star's system: ${bodies} worlds; into one: ${world}; back to its system: ${back}; out to the stars: ${out}`,
    );
    check(bodies >= 2, "another star's system showed too few worlds");
  }
}

await browser.close();
await server.close();
const real = errors.filter((e) => !/favicon|ERR_ABORTED/i.test(e));
if (real.length) problems.push(...real.slice(0, 5).map((e) => `the page logged: ${e}`));
console.log();
if (problems.length) {
  for (const p of problems) console.log(`  ✗ ${p}`);
  console.log("the Phase 10 gate fails");
  process.exit(1);
}
console.log("the Phase 10 gate passes");
