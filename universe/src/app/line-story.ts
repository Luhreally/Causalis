import { districts } from "./line-districts.ts";
// Live a Line's civilization (S7, 2026-11-28): the line's story as six pages, walked with Back and Forward as every page of
// the mode is (ui/line-pages.ts): its cell, its body, its band, then what came of the band's land in the world: its first
// village, its market town, the realm that holds it (host/line-story.ts). A step not reached yet says so, and what brings
// it, never a stand-in. The village, town and realm each lead into the god game's own page, where living as one of them,
// ruling them and their courts already are.
import type { LineStars, LineStory } from "../host/line-story.ts";
import type { Council } from "./line-realm.ts";
import { el } from "../ui/index.ts";
import { fact, para, type LinePage } from "../ui/line-pages.ts";

export type StoryOf = {
  /** The cell: its generations, the way it came to, when it began (My ago). */
  readonly cell: { readonly gens: number; readonly way: string; readonly my: number } | null;
  /** The bodies it lived in, the founder first. */
  readonly bodies: readonly {
    readonly name: string;
    readonly way: string;
    readonly mass: string;
    readonly my: number;
  }[];
  /** The band led: its people's name, its land, how many it is and was born to it, the grain seen, the land taught. */
  readonly band: {
    readonly people: string;
    readonly land: string;
    readonly size: number;
    readonly born: number;
    readonly sprouted: boolean;
    readonly taught: boolean;
  } | null;
  /** What came of its land in the world (null: no band led, or not asked yet). */
  readonly world: LineStory | null;
  /** The realm holding its land at the stars (S8; null: no band led, or not asked yet). */
  readonly stars: LineStars | null;
  /** Its realm's council this year (C1; null: no realm, or not asked yet). */
  readonly council: Council | null;
  /** This year's word, if given; what last year came to, in words. */
  readonly year: {
    readonly said: string | null;
    /** Words more its realm may give this year, by its counsel (2026-12-01). */
    readonly more?: number;
    readonly last: readonly string[];
    /** Its line's realm risen once and no realm holding its land now: the years may be let pass until one does. */
    readonly fell?: boolean;
  };
  /** What its realm said to the peoples among its stars (absent: nothing). */
  readonly starMet?: readonly {
    readonly name: string;
    readonly did: string;
    readonly year: number;
  }[];
  /** The bands about its band and what it did with them (absent: none met). */
  readonly neighbours?: readonly { readonly people: string; readonly met: "feast" | "raid" }[];
  /** Where the god's hand moved the line on (absent: never): from which stage, to what. */
  readonly hand?: readonly { readonly from: string; readonly words: string }[];
};

/** A word to a people among the stars, as the story tells it. */
const STAR_SAID: Readonly<Record<string, string>> = {
  greet: "its embassy went to",
  gift: "its gift went to",
  ally: "it offered a pact to",
  fight: "it went to war on",
};

/** The page that tells what the god's hand moved a line on to, by the stage it moved it from. */
const HAND_TOLD: Readonly<Record<string, string>> = {
  cell: "story:body",
  body: "story:body",
  now: "story:band",
  band: "story:village",
  settling: "story:village",
  rising: "story:realm",
  realm: "story:stars",
};

export const STORY = [
  "story:cell",
  "story:body",
  "story:band",
  "story:village",
  "story:town",
  "story:realm",
  "story:year",
  "story:stars",
] as const;
const NAMES: Readonly<Record<(typeof STORY)[number], string>> = {
  "story:cell": "Its cell",
  "story:body": "Its body",
  "story:band": "Its band",
  "story:village": "Its village",
  "story:town": "Its town",
  "story:realm": "Its realm",
  "story:year": "Its year",
  "story:stars": "Its stars",
};

/** Words that open with a capital put mid-sentence ("A red dwarf" → "a red dwarf"). */
const mid = (words: string) => words.replace(/^(A|An|The) /, (w) => w.toLowerCase());

const myWords = (my: number) =>
  my >= 1000
    ? `${(my / 1000).toFixed(2)} billion years ago`
    : `${Math.round(my)} million years ago`;

/**
 * A page of the line's story. `link` makes a link to another of the mode's pages; `go` a button that leaves the mode for
 * the god game's own page of a thing of the world.
 */
/** A compact illustration of the settlement's scale. This is not a street map.
 * Paint once when the page opens, using population, market status and unrest. */
function skyline(w: LineStory, people: number, market: boolean, unrest = 0) {
  const box = el("div", "line-skyline"),
    canvas = el("canvas") as HTMLCanvasElement;
  canvas.width = 800;
  canvas.height = 184;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  const sky = c.createLinearGradient(0, 0, 0, 92);
  sky.addColorStop(0, unrest > 0.5 ? "#69304c" : "#243569");
  sky.addColorStop(1, unrest > 0.5 ? "#fa764e" : "#ffa773");
  c.fillStyle = sky;
  c.fillRect(0, 0, 400, 92);
  c.fillStyle = "#ffdd97";
  c.beginPath();
  c.arc(333, 31, 17, 0, 2 * Math.PI);
  c.fill();
  for (let j = 0; j < 3; j++) {
    c.fillStyle = ["#815672", "#514568", "#312f51"][j]!;
    for (let x = 0; x < 400; x += 2)
      c.fillRect(x, 48 + 8 * j + 9 * Math.sin(x * 0.03 + j) + 4 * Math.sin(x * 0.088), 2, 60);
  }
  const n = Math.min(32, Math.max(4, Math.round(Math.log2(people + 1) * 1.65)));
  for (let i = 0; i < n; i++) {
    const x = 200 + (i % 2 ? 1 : -1) * i * 5.85,
      y = 70 + ((i * 11) % 14),
      h = 8 + ((i * 17 + 7) % (market ? 29 : 12));
    c.fillStyle = i % 2 ? "#24263d" : "#161e35";
    c.fillRect(x - 8, y - h, 16, h);
    c.beginPath();
    c.moveTo(x - 10, y - h);
    c.lineTo(x, y - h - 7);
    c.lineTo(x + 10, y - h);
    c.fill();
    c.fillStyle = "#ffca77";
    for (let k = 5; k < h; k += 7) c.fillRect(x - 4, y - k, 3, 3);
  }
  c.fillStyle = "#121d34";
  c.fillRect(0, 79, 400, 13);
  box.append(
    canvas,
    el("span", "", "Year " + w.year + " · " + people.toLocaleString("en") + " people"),
  );
  return box;
}

export function storyPage(
  ref: string,
  s: StoryOf,
  link: (text: string, ref: string) => HTMLElement,
  go: (text: string, ref: string) => HTMLElement,
  /** A button asking the realm's next ship to sail for a star (null: the ask taken back). */
  send: (text: string, realm: string, star: string | null) => HTMLElement,
  /** A button of the realm's year (C1): one of its council's choices by its place, or the year let pass. */
  rule: (text: string, choice: number | "pass" | "age" | "regain", can: boolean) => HTMLElement,
  /** Its stars played: the map, the star picked on it, and the years let pass until a ship sails or comes down. */
  space: {
    readonly trade?: (c: Council, year: number) => HTMLElement;
    readonly outpost?: (sh: LineStars["ships"][number]) => HTMLElement;
    readonly chart?: (st: LineStars) => HTMLElement;
    readonly map: (st: LineStars) => HTMLElement;
    readonly picked: string | null;
    readonly landing: (st: LineStars, star: string) => HTMLElement | null;
    readonly run: (text: string) => HTMLElement;
    /** Aboard a ship under way (app/line-ride.ts). */
    readonly ride: (text: string, land: string) => HTMLElement;
    /** Its ruler's word toward a ship given ("reign.ship", 2026-12-01). */
    readonly verb: (v: LineStars["verbs"][number], can: boolean) => HTMLElement;
  },
): LinePage | null {
  const i = STORY.indexOf(ref as (typeof STORY)[number]);
  if (i < 0) return null;
  // (On along the story, and back: each page names its neighbours.)
  const nav = el("p", "line-story-nav");
  if (i > 0) nav.append(link(`‹ ${NAMES[STORY[i - 1]!]}`, STORY[i - 1]!));
  if (i < STORY.length - 1) nav.append(link(`${NAMES[STORY[i + 1]!]} ›`, STORY[i + 1]!));
  const w = s.world,
    page = (title: string, parts: HTMLElement[]): LinePage => ({
      title: `Your line's story: ${title}`,
      help: "help:story",
      parts: [
        ...parts,
        ...(s.hand ?? [])
          .filter((h) => HAND_TOLD[h.from] === ref)
          .map((h) => fact("✋ The god's hand", `moved it on: ${h.words}`)),
        nav,
      ],
    });
  switch (ref) {
    case "story:cell":
      return page(
        "its cell",
        s.cell
          ? [
              fact("Began", `as one of your world's first cells, ${myWords(s.cell.my)}`),
              fact("Lived", `${s.cell.gens + 1} generations, each a daughter you chose`),
              fact("Came to", s.cell.way),
            ]
          : [
              para(
                "Your line was not lived as a cell: begin as a cell to live it from your world's first seas.",
              ),
            ],
      );
    case "story:body":
      return page(
        "its body",
        s.bodies.length
          ? s.bodies.map((b, k) =>
              fact(
                k ? `Then, ${myWords(b.my)}` : `Founded, ${myWords(b.my)}`,
                `${b.name}: ${b.mass}, a ${b.way}`,
              ),
            )
          : [
              para(
                "Your line has not founded a body yet: its cells must live together as one first.",
              ),
            ],
      );
    case "story:band":
      return page(
        "its band",
        s.band
          ? [
              fact(
                "Led",
                `a band of the ${s.band.people}, camped in ${s.band.land.replace(/^The /, "the ")}`,
              ),
              fact(
                "Now",
                `${s.band.size} in the band, ${s.band.born ? `${s.band.born} born under your hand` : "none born under your hand yet"}`,
              ),
              ...(s.neighbours ?? []).map((n) =>
                fact(
                  n.met === "feast" ? "Feasted" : "Raided",
                  n.met === "feast"
                    ? `the ${n.people}, its friends after`
                    : `the ${n.people}, its foes after`,
                ),
              ),
              fact(
                "Sowing",
                s.band.taught
                  ? "seen come up where they dropped seed, and taught to their land"
                  : s.band.sprouted
                    ? "seen come up where they dropped seed; not taught yet"
                    : "not seen yet",
              ),
            ]
          : [
              para(
                "You have not led a band of your world's people yet. ⛺ Lead a band, from the start of a line.",
              ),
            ],
      );
    case "story:village":
      return page("its village", [
        ...(w?.from === "cradle"
          ? [
              para(
                "No band was led, so the story follows your world's people from the land they rose in.",
              ),
            ]
          : []),
        ...(w?.village
          ? [
              skyline(w, w.village.people, false),
              fact("Founded", `${w.village.name}, in the year ${w.village.founded}`),
              fact("People", `${w.village.people.toLocaleString()}`),
              go(`🏘️ Go and see ${w.village.name}`, w.village.ref),
            ]
          : [
              para(
                !w
                  ? "Lead a band first: its land's first village is what comes of it."
                  : w.sows
                    ? `Its land sows, and its first village comes in its turn: ${w.waiting <= 1 ? "it is the one land in the world that sows and waits for its first village" : `${w.waiting.toLocaleString()} lands that sow wait for their first village the world over`}. Wake and let the years run.`
                    : "Its land does not sow yet. Lead its band to see wild grain come up, and teach the land to sow.",
              ),
            ]),
      ]);
    case "story:town":
      return page(
        "its town",
        w?.town
          ? [
              skyline(w, w.town.people, true),
              fact("Its market town", w.town.name),
              fact("People", `${w.town.people.toLocaleString()}`),
              go(`🏙️ Go and see ${w.town.name}`, w.town.ref),
            ]
          : [
              para(
                w?.village
                  ? "No market town yet: a land's best-placed village becomes one once it has two villages and enough of its people at crafts and trade."
                  : "First its village.",
              ),
            ],
      );
    case "story:realm":
      return page(
        "its realm",
        w?.realm
          ? [
              skyline(w, w.people, !!w.town),
              fact("Held by", w.realm.name),
              fact("Since", `the year ${w.realm.founded}, ${w.realm.lands} lands now`),
              go(`👑 Go and see ${w.realm.name}`, w.realm.ref),
            ]
          : [
              para(
                w?.town
                  ? "No realm holds its land yet: one rises where a town's leaders come to rule the lands about."
                  : "First its town.",
              ),
            ],
      );
    case "story:year": {
      const c = s.council;
      if (!w?.realm || !c)
        return page("its year", [
          para(
            w?.realm
              ? `${w.realm.name} has no one to rule it now: its year comes when it has a ruler again.`
              : "First its realm: once a realm holds your line's land, you rule its years.",
          ),
          // (Its realm fallen, or none yet: the years let pass until one holds its land, not a page with nothing to do.)
          ...(s.year.fell
            ? [rule("⏩ Let the years pass until a realm holds its land", "regain", true)]
            : []),
        ]);
      const t = c.tally,
        parts: HTMLElement[] = [
          districts(c, w.year, !s.year.said || (s.year.more ?? 0) > 0, rule),
          fact("Ruled by", `${c.ruler}, ${c.title}`),
          fact(
            "Its people",
            `${t.people.toLocaleString("en")} in ${t.lands} ${t.lands === 1 ? "land" : "lands"}`,
          ),
          fact("Its place", `${t.rank} of the ${t.of} realms it meets`),
          fact("Its host", `${t.host.toLocaleString("en")} under arms`),
        ];
      const gauges = el("div", "line-council-gauges");
      for (const [label, value] of [
        ["Standing", t.standing],
        ["Unrest", t.unrest],
      ] as const) {
        const column = el("div", "", label + " · " + Math.round(100 * value) + "%");
        const bar = el("progress") as HTMLProgressElement;
        bar.max = 1;
        bar.value = value;
        bar.setAttribute("aria-label", label);
        column.append(bar);
        gauges.append(column);
      }
      parts.push(gauges);
      if (space.trade && c.markets?.length) parts.push(space.trade(c, w.year));
      if (s.year.last.length) parts.push(fact("Last year", s.year.last.join("; ")));
      parts.push(
        para(
          s.year.said
            ? `This year's word is given: ${s.year.said}.${s.year.more ? ` Its counsel lets it give ${s.year.more === 1 ? "one word" : `${s.year.more} words`} more.` : ""} Let the year pass to see what it comes to.`
            : "One word a year: choose what your realm does, then let the year pass. Each costs what it says.",
        ),
      );
      const jump = el("div", "line-council-jump");
      parts.push(jump);
      for (const front of c.fronts ?? []) parts.push(fact("War report", front));
      const groups = new Map<string, number[]>();
      c.choices.forEach((ch, i) => {
        if (!groups.has(ch.kind)) groups.set(ch.kind, []);
        groups.get(ch.kind)!.push(i);
      });
      groups.forEach((indices) => {
        const ch = c.choices[indices[0]!]!;
        // (Each a block of its own: what it is, what it would cost or why not, and its key.)
        const box = el("div", ch.can ? "line-council" : "line-council cannot");
        const shortcut = el(
          "button",
          "",
          ch.icon +
            " " +
            { build: "Build", law: "Law", court: "Diplomacy", fight: "War", peace: "Peace" }[
              ch.kind
            ],
        );
        shortcut.onclick = () => {
          box.scrollIntoView({ block: "center" });
          box.tabIndex = -1;
          box.focus({ preventScroll: true });
        };
        jump.append(shortcut);
        // (The way its people's band went with its neighbours, a feast or a raid, marks the council's like word.)
        const feasts = (s.neighbours ?? []).filter((n) => n.met === "feast").length,
          raids = (s.neighbours ?? []).filter((n) => n.met === "raid").length,
          way = feasts > raids ? "court" : raids > feasts ? "fight" : null;
        const select = document.createElement("select");
        select.setAttribute("aria-label", shortcut.textContent ?? ch.kind);
        for (const i of indices) {
          const option = c.choices[i]!;
          select.add(new Option((option.can ? "" : "Locked · ") + option.label, String(i)));
        }
        if (indices.length > 1) box.append(select);
        const body = el("div");
        const show = () => {
          const i = Number(select.value),
            ch = c.choices[i]!;
          box.classList.toggle("cannot", !ch.can);
          body.replaceChildren(
            el("div", "line-council-what", `${ch.icon} ${ch.label}`),
            ...(way && ch.kind === way
              ? [
                  el(
                    "div",
                    "line-council-way",
                    way === "court"
                      ? "✨ Your people's way: their band feasted its neighbours"
                      : "✨ Your people's way: their band raided its neighbours",
                  ),
                ]
              : []),
            el("div", "line-council-cost", ch.words),
            rule(
              ch.can ? "Order · " + ch.label : "Unavailable",
              i,
              ch.can && (!s.year.said || (s.year.more ?? 0) > 0),
            ),
          );
        };
        select.onchange = show;
        show();
        box.append(body);
        parts.push(box);
      });
      parts.push(rule("⏭ Let a year pass", "pass", true));
      // (An age: the years go on to meet the realm, once its word is given, until the world comes into its next age or the
      // realm comes nearer the stars. Each age earned by a word.)
      parts.push(
        para(
          s.year.said
            ? "Or let an age pass: the years go on until your world comes into its next age, or your realm nearer its stars."
            : "Give this year's word, and an age may pass on it: the years go on until your world comes into its next age.",
        ),
        rule("⏩ On to its next age", "age", !!s.year.said),
      );
      return page("its year", parts);
    }
    case "story:stars": {
      const st = s.stars;
      if (!st?.realm)
        return page("its stars", [
          para(
            w?.realm
              ? "Its realm is not at the stars yet."
              : "First its realm: a realm sends ships to the stars, when it can.",
          ),
          ...(s.year.fell && !w?.realm
            ? [rule("⏩ Let the years pass until a realm holds its land", "regain", true)]
            : []),
        ]);
      const r = st.realm,
        parts: HTMLElement[] = [];
      if (space.chart) parts.push(space.chart(st));
      if (st.wants.length) {
        parts.push(
          rule("Advance toward launch", "age", !!s.council),
          fact("Next decision", link("Open the council ›", "story:year")),
        );
        parts.push(
          fact(
            st.ships.length ? "Its next ship" : "Not at the stars yet",
            `${r.name} is ${Math.round((100 * st.path.done) / Math.max(1, st.path.of))}% of its way to ${st.ships.length ? "another" : "a"} ship (${st.path.done} of ${st.path.of} steps: the crafts a ship comes of, its firsts in orbit, its machines)`,
          ),
        );
        // (Each lack: what it waits on, and what its ruler may do about it now: each word toward a ship with who, what it
        // costs and what it does, said before it is pressed.)
        for (const x of st.path.steps) {
          parts.push(
            fact(
              `○ ${x.want.replace(/^./, (c) => c.toUpperCase())}`,
              `Waits on ${x.waits}. ${x.now}.`,
            ),
          );
          for (const v of st.verbs.filter((y) => y.key === x.key)) {
            const box = el(
              "div",
              v.why ? "line-council line-ship-word cannot" : "line-council line-ship-word",
            );
            box.append(
              el("div", "line-council-what", `${v.icon} ${v.label}`),
              el("div", "line-council-cost", `Costs: ${v.cost}`),
              el("div", "line-council-cost", `Does: ${v.effect}`),
              ...(v.why ? [el("div", "line-council-cost", `Not now: ${v.why}`)] : []),
              space.verb(v, !v.why),
            );
            parts.push(box);
          }
        }
      }
      // (First, the stage's own key where there is a ship to wait for: the years let pass in the mode, until the
      // ship asked for sails, or until one under way comes down.)
      // (Nothing lacking: its ship sent now on its ruler's word, said with what it costs, beside letting the years pass.)
      for (const v of st.verbs.filter((y) => y.key === "ship")) {
        const box = el(
          "div",
          v.why ? "line-council line-ship-word cannot" : "line-council line-ship-word",
        );
        box.append(
          el("div", "line-council-what", `${v.icon} ${v.label}`),
          el("div", "line-council-cost", `Costs: ${v.cost}`),
          el("div", "line-council-cost", `Does: ${v.effect}`),
          ...(v.why ? [el("div", "line-council-cost", `Not now: ${v.why}`)] : []),
          space.verb(v, !v.why),
        );
        parts.push(box);
      }
      const under = st.ships.filter((x) => !x.arrived && !x.far);
      if (under.length) parts.push(space.ride("🚀 Ride aboard your ship", under[0]!.land));
      else if (st.asked && !st.asked.taken && !st.wants.length)
        parts.push(space.run("⏭ Let the years pass until it sails"));
      // (The map, once there is anything at the stars to draw: press a star to pick it.)
      if (st.stars.length || st.ships.length) {
        parts.push(space.map(st));
        const picked = space.picked ? st.stars.find((x) => x.ref === space.picked) : undefined;
        if (picked) {
          const shown = space.landing(st, picked.ref);
          if (shown) parts.push(shown);
          parts.push(
            fact(
              "Picked",
              `${picked.words}: ${picked.years.toLocaleString()} years under way${picked.lands ? `; a ship comes down on ${picked.lands.words}` : ""}${picked.taken ? ` · held by ${picked.holder ?? "another"}` : ""}`,
            ),
            ...(picked.taken || st.asked?.ref === picked.ref
              ? []
              : [send("🚀 Send our next ship here", r.ref, picked.ref)]),
          );
        } else
          parts.push(para("Press a star on the map to pick it, or choose from the list below."));
      }
      if (st.asked)
        parts.push(
          fact(
            "Its next ship",
            st.asked.taken
              ? `asked to sail for ${mid(st.asked.words)}, but another took it first: it sails where the realm chooses. Ask for another star`
              : `asked to sail for ${mid(st.asked.words)}, when the realm can send one`,
          ),
          send("Take the ask back", r.ref, null),
        );
      for (const sh of st.ships) {
        if (sh.arrived && !sh.far && space.outpost) parts.push(space.outpost(sh));
        if (!sh.arrived) {
          const trip = el(
            "div",
            "line-transit",
            sh.people.toLocaleString("en") +
              " aboard · " +
              Math.max(0, sh.arrives - st.year) +
              " years left",
          );
          const progress = el("progress") as HTMLProgressElement;
          progress.max = Math.max(1, sh.arrives - sh.departed);
          progress.value = Math.max(0, st.year - sh.departed);
          progress.setAttribute("aria-label", "Voyage progress");
          trip.append(progress);
          parts.push(trip);
        }
        parts.push(
          fact(
            sh.arrived ? "Come down" : `Under way, arriving in the year ${sh.arrives}`,
            `${sh.words}${sh.asked ? ", the star you asked it to sail for" : ""}`,
          ),
          ...(sh.far
            ? [
                para(
                  "It sailed with every land kept for ships taken: its people are told as a number.",
                ),
              ]
            : [go(sh.arrived ? "🏙️ Go and see the colony" : "🚀 Go and see the ship", sh.land)]),
        );
      }
      if (st.stars.length) {
        parts.push(
          para(
            "The stars in its reach with a world its people could live on, nearest in time first. Ask, and its next ship sails for the one you choose, if it is still free when the realm can send one.",
          ),
        );
        for (const x of st.stars)
          parts.push(
            fact(
              x.words,
              `${x.years.toLocaleString()} years under way · ${x.upkeep} machines a settler a year to keep${x.lands ? ` · comes down on ${x.lands.words}` : ""}${x.taken ? ` · held by ${x.holder ?? "another"}` : ""}`,
            ),
            ...(x.taken || st.asked?.ref === x.ref
              ? []
              : [send("🚀 Send our next ship here", r.ref, x.ref)]),
          );
      } else if (!st.wants.length)
        parts.push(para("No star in its reach holds a world its people could live on."));
      // (The peoples among its stars: those of its world who hold stars in its reach, met by its ruler's word.)
      if (st.rivals.length || st.stars.some((x) => x.holderRef))
        parts.push(
          fact(
            "Others among your stars",
            link("👋 The peoples among your stars ›", "stars:others"),
          ),
        );
      for (const m of (s.starMet ?? []).slice(-3))
        parts.push(fact(`The year ${m.year}`, `${STAR_SAID[m.did] ?? m.did} ${m.name}`));
      return page(`its stars, ${r.name}`, parts);
    }
  }
  return null;
}
