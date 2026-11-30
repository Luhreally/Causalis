// The people bar (B1, classic 49): who matters at the place the eye is on, and why, read off the world. The ruler of the
// realm there; one moving against them, or who wants their seat; their heir; the ruler they are at war with; the last one
// to take a seat by force, anywhere. Where no realm stands, an elder of the town there. Those a person keeps and follows
// come first. The face and name are their page's own, so the two can't disagree. Pure reads: nothing is kept.
import { yearOfMoment, type Ref, type World } from "../kernel/index.ts";
import {
  courtOf,
  deathNotesOf,
  notablesOf,
  politiesOf,
  populationContext,
  type Polity,
} from "../sim/index.ts";
import type {
  BarAsk,
  BarPerson,
  BarRead,
  BarReadings,
  BarWhy,
  PageModel,
  Portrait,
} from "../bridge/index.ts";
import { courtRef } from "./court.ts";
import { linesOf, townRoster } from "./roster.ts";
import { pageOf } from "./inspect/index.ts";
import { fateOf, readingsOf, warOfRealm } from "./inspect/barread.ts";
import { bare, claimOf } from "./inspect/words.ts";
import type { QueryHandler } from "./host.ts";
import { isFamilyRef } from "./family.ts";
import { familyOnBar } from "./follow.ts";
import { rulerDeath, rulerEnd } from "./death.ts";

/** How many of a town's lines are looked through for an elder, and how many years back a seat taken is still news. */
const ELDER_LINES = 96,
  NEWS_YEARS = 40;
/** A seat taken by force, and what it says of the one who took it. */
const SEIZED = new Set(["strife.coup", "court.seized", "strife.throne", "strife.revolution"]);

/** A realm's people, for which rules the most. */
function peopleOf(world: World, r: Polity): number {
  const ctx = populationContext(world);
  return r.members.reduce((n, c) => n + (ctx.provinces.get(c)?.total() ?? 0), 0);
}

/** The realm that rules the most people: what a place holding no land of the world (the stars, say) reads. */
function greatestRealm(world: World): Polity | null {
  let best: Polity | null = null,
    most = 0;
  for (const r of politiesOf(world).living()) {
    const n = peopleOf(world, r);
    if (n > most || (n === most && best && r.ref < best.ref)) {
      best = r;
      most = n;
    }
  }
  return best;
}

/** The eldest of those a town keeps by name (of its first lines), for a land no realm holds. */
function elderOf(world: World, cell: number | null): { ref: string; town: string } | null {
  const ctx = populationContext(world),
    towns =
      cell !== null
        ? ctx.settlements.seenIn(cell)
        : ctx.provinces.all().flatMap((p) => (p.total() > 0 ? ctx.settlements.seenIn(p.cell) : [])),
    town = [...towns]
      .filter((t) => t.population > 0)
      .sort(
        (a, b) => b.population - a.population || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0),
      )[0];
  if (!town) return null;
  const roster = townRoster(world, town.ref),
    // (Of those it has: past its own lines a roster still answers, with no one a page knows.)
    lines = Math.min(ELDER_LINES, linesOf(town.population));
  let best: { ref: string; born: number } | null = null;
  for (let line = 0; line < lines; line++) {
    const h = roster.holder(line);
    if (!h) continue;
    if (!best || h.born < best.born) best = { ref: h.ref, born: h.born };
  }
  return best ? { ref: best.ref, town: town.name } : null;
}

/** Who took a seat by force last, anywhere but here: the great news of who rules. */
function seizedLast(world: World, here: Polity | null): { r: Polity; year: number } | null {
  const now = yearOfMoment(world.now);
  let best: { r: Polity; year: number } | null = null;
  for (const r of politiesOf(world).living()) {
    if (r === here || now - r.ruler.since > NEWS_YEARS) continue;
    const e = world.events.get(r.ruler.event as Ref);
    if (!e || !SEIZED.has(e.type)) continue;
    const year = yearOfMoment(e.t);
    if (!best || year > best.year || (year === best.year && r.ref < best.r.ref)) best = { r, year };
  }
  return best;
}

type Want = { readonly ref: string; readonly kind: BarWhy; readonly why: string };

/** Those the place and the world put on the bar, in the order they stand. */
function wantedAt(world: World, ask: BarAsk): Want[] {
  const realms = politiesOf(world),
    ctx = populationContext(world),
    cell = ask.cell ?? (ask.town ? (ctx.settlements.get(ask.town as Ref)?.cell ?? null) : null),
    there = cell !== null ? realms.of(cell) : undefined,
    held = there && there.ended === null ? there : null,
    // (Where no realm stands, an elder of its town; no town there, the eye is on sea or wilds or among the stars.)
    elder = !held && cell !== null ? elderOf(world, cell) : null,
    realm = held ?? (elder ? null : greatestRealm(world)),
    last = !realm ? (elder ?? elderOf(world, null)) : null,
    out: Want[] = [];
  if (last)
    out.push({
      ref: last.ref,
      kind: "elder",
      why: `An elder of ${last.town}, where no realm rules`,
    });
  if (realm) {
    out.push({
      ref: `rule:${realm.ref}`,
      kind: held ? "ruler" : "greatest",
      why: held ? `Rules ${realm.town}` : `Rules ${realm.town}, the most people on this world`,
    });
    const c = courtOf(world)?.of(realm.ref),
      plotter = c?.plot ? c.figures.find((f) => f.id === c.plot!.by) : undefined,
      rival = c && c.rival !== null ? c.figures.find((f) => f.id === c.rival) : undefined,
      heir = c && c.heir !== null ? c.figures.find((f) => f.id === c.heir) : undefined;
    if (plotter)
      out.push({
        ref: courtRef(realm.ref, plotter.id),
        kind: "plot",
        why: `Moving against ${realm.town}'s seat`,
      });
    else if (rival)
      out.push({
        ref: courtRef(realm.ref, rival.id),
        kind: "rival",
        why: `Wants ${realm.town}'s seat`,
      });
    if (heir && heir.id !== plotter?.id && heir.id !== rival?.id)
      out.push({ ref: courtRef(realm.ref, heir.id), kind: "heir", why: `Heir of ${realm.town}` });
    const war = warOfRealm(world, realm),
      foe = war ? realms.get(war.attacker === realm.ref ? war.defender : war.attacker) : undefined;
    if (foe && foe.ended === null)
      out.push({
        ref: `rule:${foe.ref}`,
        kind: "foe",
        why: `Rules ${foe.town}, at war with ${realm.town}`,
      });
  }
  const news = seizedLast(world, realm);
  if (news)
    out.push({
      ref: `rule:${news.r.ref}`,
      kind: "news",
      why: `Took ${news.r.town}'s seat in ${news.year}`,
    });
  return out;
}

/** Read one person: a page's own name and face, and how they are. */
function personOf(
  world: World,
  want: Want,
  pinned: boolean,
  pinName: string | null,
): BarPerson | null {
  let page: PageModel;
  try {
    page = pageOf(world, want.ref, undefined, true);
  } catch {
    return pinned ? goneOne(want, pinName) : null;
  }
  // (Nothing the world holds: pageOf tells it "Gone from the world" where it threw before, ccefe376.)
  if (page.kind === "unknown" && page.title === "Gone from the world")
    return pinned ? goneOne(want, pinName) : null;
  // (Kept, and not a person: a group, an operation, anything with a page. As it stands now.)
  if (page.kind !== "person" && page.kind !== "agent") return pinned ? keptThing(want, page) : null;
  // (A group's head kept, and another heads it now: how the one kept went, from the note of it.)
  if (
    pinName !== null &&
    page.title !== pinName &&
    /^boss:[^:]+:\d+:\d+:ev:\d+:\d+$/.test(want.ref)
  ) {
    const note = deathNotesOf(world)?.head(want.ref, pinName),
      was = note
        ? personOf(world, { ...want, ref: `${want.ref}:${note.year}` }, pinned, null)
        : null;
    return was ? { ...was, key: `${want.ref}|${pinName}` } : goneOne(want, pinName);
  }
  // (A seat's page tells whoever holds it now: the one pinned has left it.)
  if (pinName !== null && page.title !== pinName) return leftSeat(world, want, pinName, page.title);
  const readings = readingsOf(world, want.ref, page);
  if (!readings) return pinned ? keptThing(want, page) : null;
  const fate = fateOf(world, want.ref, page),
    gone = fate !== null,
    at = fate && fate.year !== null ? ` (${fate.year})` : "",
    died = fate?.dead ? `${fate.short}${at}` : null;
  return {
    key: `${want.ref}|${page.title}`,
    ref: page.ref,
    name: page.title,
    kind: want.kind,
    why: want.why,
    pinned,
    gone,
    portrait: (page.portrait as Portrait | undefined) ?? null,
    readings,
    ...(died
      ? { died, why: `Died: ${died}` }
      : fate
        ? {
            why: `${fate.short[0]!.toUpperCase()}${fate.short.slice(1)}${at}: not dead, as far as history says`,
          }
        : {}),
  };
}

const goneReadings = (words: string): BarReadings => ({
  mood: { glyph: "🕯️", label: "Mood", short: "gone", words, tone: "plain" },
  doing: { glyph: "🕯️", label: "Doing", short: "gone", words, tone: "plain" },
  health: { glyph: "🕯️", label: "Health", short: "gone", words, tone: "plain" },
});

/** What a page says under its title, in words. */
const lineWords = (line: PageModel["subtitle"]): string =>
  line.map((x) => (typeof x === "string" ? x : x.text)).join("");

/** Something kept on the bar that is not a person (a group, an operation, a head of a group): its page's title and line. */
function keptThing(want: Want, page: PageModel): BarPerson {
  const line = lineWords(page.subtitle) || "You keep it here";
  return {
    key: `${want.ref}|${page.title}`,
    ref: page.ref,
    name: page.title,
    kind: "pin",
    why: line,
    pinned: true,
    gone: false,
    portrait: (page.portrait as Portrait | undefined) ?? null,
    readings: {
      mood: {
        glyph: "📌",
        label: "Kept",
        short: "kept",
        words: "You keep it on the bar.",
        tone: "plain",
      },
      doing: { glyph: "", label: "What it is", short: "", words: line, tone: "plain" },
      health: {
        glyph: "",
        label: "Its page",
        short: "",
        words: "Press to open it.",
        tone: "plain",
      },
    },
  };
}

/** One pinned whom history no longer tells of. */
function goneOne(want: Want, name: string | null): BarPerson {
  const who = name ?? "Someone";
  return {
    key: `${want.ref}|${who}`,
    ref: want.ref,
    name: who,
    kind: "pin",
    why: "You kept them: history tells no more of them",
    pinned: true,
    gone: true,
    portrait: null,
    readings: goneReadings("History tells no more of them."),
  };
}

/** One pinned who held a seat, and no longer does: pressed, how it passed. */
function leftSeat(world: World, want: Want, name: string, now: string): BarPerson {
  const r = want.ref.startsWith("rule:")
      ? politiesOf(world).get(want.ref.slice(5) as Ref)
      : undefined,
    // (The event that ended their reign: its page tells how they died, or left the seat.)
    end = r ? rulerEnd(world, r.ref, name) : null,
    died = end ? rulerDeath(world, end) : null,
    how = died
      ? `${died.short[0]!.toUpperCase()}${died.short.slice(1)}, in ${died.year}.`
      : r
        ? `${bare(claimOf(world, r.ruler.event))}.`
        : `No longer in that place: ${now} is there now. History does not say they died.`;
  return {
    key: `${want.ref}|${name}`,
    ref: end ? end.id : r ? r.ruler.event : want.ref,
    name,
    kind: "pin",
    why: died
      ? `${died.cause === "removed" ? "Left the seat" : "Died"}: ${died.short} (${died.year})`
      : r
        ? `No longer rules ${r.town}`
        : `No longer there: ${now} is now`,
    pinned: true,
    gone: true,
    portrait: null,
    readings: goneReadings(how),
    ...(died && died.cause !== "removed" ? { died: `${died.short} (${died.year})` } : {}),
  };
}

/**
 * A family kept on the bar (asked 2026-11-16): its head, by the family's name, read afresh each time, so when the head dies or
 * the seat passes it is the new one who stands there. A family no one history names heads is kept by its name alone.
 */
function familyChip(world: World, ref: string, name: string): BarPerson | null {
  const f = familyOnBar(world, ref),
    called = f?.name ?? name,
    Called = called[0]!.toUpperCase() + called.slice(1),
    head = f?.head
      ? personOf(world, { ref: f.head.ref, kind: "pin", why: `Heads ${called}` }, true, null)
      : null;
  if (head) return { ...head, key: `${ref}|${head.name}` };
  const who = f ? "No one history names heads it now" : "History tells no more of it";
  return {
    key: `${ref}|${called}`,
    ref,
    name: Called,
    kind: "pin",
    why: `You keep this family: ${who.toLowerCase()}`,
    pinned: true,
    gone: !f,
    portrait: null,
    readings: goneReadings(`${who}.`),
  };
}

/**
 * Those the world keeps by name who are this ruler or this one of a court (their own pages' refs: it may keep one under two
 * names' numbers, as a ruler and as their host's commander). One kept or followed as themselves is the same person the place
 * puts on the bar by their office: one card, not two.
 */
function namedAs(world: World, ref: string): string[] {
  const court = /^court:(.+):(\d+)$/.exec(ref),
    r = politiesOf(world).get(
      (court ? court[1]! : ref.startsWith("rule:") ? ref.slice(5) : "") as Ref,
    );
  if (!r) return [];
  return (notablesOf(world)?.all() ?? [])
    .filter(
      (n) =>
        n.realm === r.ref &&
        (court ? n.as === `court:${court[2]}` : n.name === r.ruler.name && n.born === r.ruler.born),
    )
    .map((n) => `note:named:${n.id}`);
}

/** The bar at a place: those kept, those followed, and those the place puts there. Nobody yet: no one on it. */
export function barOf(world: World, ask: BarAsk): BarRead {
  const year = yearOfMoment(world.now),
    wanted = wantedAt(world, ask),
    byRef = new Map(wanted.map((w) => [w.ref, w])),
    // (One kept or followed as the one of name they are: why the place wants them is said on that card.)
    kept = new Set([...ask.pins.map((x) => x.ref), ...ask.followed]),
    asNamed = new Map<string, string>(),
    seen = new Set<string>(),
    people: BarPerson[] = [];
  if (kept.size)
    for (const w of wanted) {
      const named = namedAs(world, w.ref).find((x) => kept.has(x));
      if (named && !kept.has(w.ref)) {
        asNamed.set(w.ref, named);
        if (!byRef.has(named)) byRef.set(named, w);
      }
    }
  for (const pin of ask.pins) {
    if (seen.has(pin.ref)) continue;
    seen.add(pin.ref);
    if (isFamilyRef(pin.ref)) {
      const p = familyChip(world, pin.ref, pin.name);
      if (p) {
        seen.add(p.ref);
        people.push(p);
      }
      continue;
    }
    const w = byRef.get(pin.ref),
      p = personOf(
        world,
        { ref: pin.ref, kind: "pin", why: w?.why ?? "You keep them here" },
        true,
        pin.name,
      );
    if (p) people.push(p);
  }
  const followed = new Set<string>();
  for (const ref of ask.followed) {
    if (followed.has(ref)) continue;
    followed.add(ref);
    seen.add(ref);
    const w = byRef.get(ref),
      p = personOf(world, { ref, kind: "followed", why: w?.why ?? "You follow them" }, false, null);
    if (p) people.push(p);
  }
  for (const w of wanted) {
    if (seen.has(w.ref) || asNamed.has(w.ref)) continue;
    seen.add(w.ref);
    const p = personOf(world, w, false, null);
    if (p) people.push(p);
  }
  return { year, people };
}

export const BAR_QUERIES: Readonly<Record<string, QueryHandler>> = {
  "people.bar": (world, args) => barOf(world, args as BarAsk),
};
