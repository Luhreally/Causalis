// Watch with a story (town mode, U8): a town's threads read off its log and ties when asked, and nothing of it changed
// by the reading; a feud and a courtship found from a log set up for them; a day's chronicle the rarest first, three to
// five of it; and the follow keys' choice, each someone of their kind, living, with why in words.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, type World } from "../../src/kernel/index.ts";
import {
  DUE,
  HAP,
  advancePlace,
  enterPlace,
  placeDigest,
  placeIndexOf,
  type Place,
} from "../../src/host/place.ts";
import { placeInspect } from "../../src/host/placeinspect.ts";
import {
  placeChronicle,
  placeFollow,
  placeStoryQueries,
  placeThreads,
} from "../../src/host/placestory.ts";
import { lifeOf } from "../../src/sim/index.ts";
import {
  PLACE_FOLLOW,
  placeChronicleRef,
  type PlaceFollowKind,
  type PlaceInspectChronicle,
  type PlaceThreadKind,
} from "../../src/bridge/index.ts";
import { noTown, placeWorld, townWhere } from "./worlds.ts";

const KINDS: Readonly<Record<PlaceFollowKind, readonly PlaceThreadKind[]>> = {
  drama: ["feud", "trouble"],
  love: ["love"],
  family: ["family", "sickness"],
  work: ["work"],
};

/** A town entered and lived in for a day and more, as a watcher would come to it. */
function lived(t: {
  skip: (why: string) => void;
}): { w: World; town: string; place: Place } | null {
  const w = placeWorld(150),
    s = townWhere(w, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return null;
  const place = enterPlace(w, s.ref)!;
  for (let h = 0; h < 30; h++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, place);
  }
  return { w, town: s.ref, place };
}
/** Everything of a place that a reading could touch: its columns (placeDigest), its log, its dues, its ties. */
const all = (place: Place): string =>
  [
    placeDigest(place),
    JSON.stringify(place.log),
    JSON.stringify(place.due),
    Buffer.from(place.people.regard.buffer).toString("base64"),
    JSON.stringify([...(place.deep ?? new Map()).entries()].map(([id, d]) => [id, [...d.ops]])),
  ].join("|");

/** Grown ones of a place of other households, by their number: as many as asked, or fewer. */
function grownOf(w: World, place: Place, n: number): number[] {
  const p = place.people,
    grown = lifeOf(w).adulthood,
    out: number[] = [],
    houses = new Set<number>();
  for (let i = 0; i < p.n && out.length < n; i++) {
    if ((place.t / DAY - p.born[i]!) / 365 < grown || houses.has(p.house[i]!)) continue;
    houses.add(p.house[i]!);
    out.push(p.id[i]!);
  }
  return out;
}

test("a town's threads, its chronicle and whom to follow are read only: the place is as it was after reading them", (t) => {
  const got = lived(t);
  if (!got) return;
  const { w, town, place } = got,
    before = all(place);
  const threads = placeThreads(w, place);
  for (const x of threads) {
    assert.ok(x.title.length > 3 && x.now.length > 3, `${x.title}: ${x.now}`);
    assert.ok(x.beats.length <= 4, "its last few beats");
    for (let k = 1; k < x.beats.length; k++)
      assert.ok(x.beats[k]!.t >= x.beats[k - 1]!.t, "the oldest first");
    assert.ok(!/undefined|NaN/.test(JSON.stringify(x)), JSON.stringify(x));
  }
  for (let k = 1; k < threads.length; k++)
    assert.ok(threads[k]!.weight <= threads[k - 1]!.weight, "the most telling first");
  placeChronicle(w, place);
  for (const kind of PLACE_FOLLOW) placeFollow(w, place, kind);
  const page = placeInspect(w, town, placeChronicleRef(town)) as PlaceInspectChronicle;
  assert.equal(page.kind, "chronicle");
  assert.equal(page.ref, placeChronicleRef(town));
  const ask = placeStoryQueries();
  ask["place.chronicle"]!(w, { ref: town });
  ask["place.follow"]!(w, { ref: town, kind: "drama" });
  ask["place.threads"]!(w, { ref: town });
  assert.equal(all(place), before, "read only");
  t.diagnostic(`${town}: ${threads.map((x) => `${x.icon} ${x.title} (${x.now})`).join(" | ")}`);
});

test("a feud is found from blows and a judging between the same two in the log, and a courtship from a pairing promised", (t) => {
  const got = lived(t);
  if (!got) return;
  const { w, town, place } = got,
    [a, b, c, d] = grownOf(w, place, 4);
  if (d === undefined) return void t.skip("fewer than four grown of four households");
  const now = place.t;
  // (Set up: two came to blows twice, and one was judged for it; two others are promised, to be paired in five days.)
  place.log.push(
    { t: now - 2 * HOUR, what: HAP.brawl, id: a!, a: b!, b: 0 },
    { t: now - HOUR, what: HAP.brawl, id: b!, a: a!, b: 0 },
    { t: now, what: HAP.judged, id: b!, a: a!, b: 1 },
  );
  const p = place.people,
    ci = placeIndexOf(place, c!),
    di = placeIndexOf(place, d!);
  p.mate[ci] = p.mate[di] = 0xffffffff;
  p.friend[ci] = d!;
  p.friend[di] = c!;
  place.due.push(now + 5 * DAY, DUE.pair, c!, d!);
  const threads = placeThreads(w, place, 99),
    feud = threads.find(
      (x) => x.kind === "feud" && x.who.some((o) => o.id === a) && x.who.some((o) => o.id === b),
    );
  assert.ok(feud, `a feud of the two: ${threads.map((x) => x.title).join(" | ")}`);
  assert.equal(feud.beats.length, 3, "its beats, as many as the log tells");
  assert.match(feud.beats.at(-1)!.words, /justice/);
  assert.equal(feud.beats.at(-1)!.when, "Today");
  assert.match(feud.now, /thinks/);
  const love = threads.find(
    (x) => x.kind === "love" && x.who.some((o) => o.id === c) && x.who.some((o) => o.id === d),
  );
  assert.ok(love, "a courtship of the two promised");
  assert.match(love.now, /Promised to each other: to be paired on day \d+ of year \d+, in 5 days/);
  // (The follow keys: of drama, one of the two of the feud; of love, one of the two promised, and why.)
  const drama = placeFollow(w, place, "drama"),
    of = drama.find((x) => x.id === a || x.id === b);
  assert.ok(of, `one of the feud is followed for drama: ${drama.map((x) => x.why).join(" | ")}`);
  assert.match(of.why, /feud with .+ went before the town's justice today/);
  const loved = placeFollow(w, place, "love").find((x) => x.id === c || x.id === d);
  assert.ok(loved);
  assert.match(loved.why, /promised to .+, to be paired in 5 days/);
  t.diagnostic(
    `${town}: ${feud.title} · ${feud.now} · ${of.name}: ${of.why} · ${loved.name}: ${loved.why}`,
  );
  // And once paired, a pairing told as its beat.
  place.log.push({ t: now, what: HAP.paired, id: c!, a: d!, b: 0 });
  place.due.splice(-4, 4);
  p.mate[ci] = d!;
  p.mate[di] = c!;
  const paired = placeThreads(w, place, 99).find(
    (x) => x.kind === "love" && x.who.some((o) => o.id === c),
  );
  assert.ok(paired);
  assert.match(paired.beats.at(-1)!.words, /were paired/);
  assert.match(paired.now, /One household/);
});

test("a day's chronicle tells its most telling first, three to five of it, one line a person, each with its page", (t) => {
  const got = lived(t);
  if (!got) return;
  const { w, town, place } = got,
    ids = grownOf(w, place, 6);
  if (ids.length < 6) return void t.skip("fewer than six grown of six households");
  const now = place.t,
    kinds = [HAP.trade, HAP.trade, HAP.trade, HAP.trade, HAP.inspired, HAP.brawl];
  // (Set up: four took up other work, one was seized by a strange mood, one came to blows: the trades the commonest.)
  ids.forEach((id, k) =>
    place.log.push({ t: now, what: kinds[k]!, id, a: kinds[k] === HAP.brawl ? ids[0]! : 0, b: 0 }),
  );
  // (And the first of them twice: told once, by their seldomest.)
  place.log.push({ t: now, what: HAP.trade, id: ids[4]!, a: 0, b: 0 });
  const today = Math.floor(now / DAY),
    x = placeChronicle(w, place, today);
  assert.equal(x.day, today);
  assert.match(x.title, /^Today so far in /);
  assert.ok(x.beats.length >= 3 && x.beats.length <= 5, `${x.beats.length} told`);
  for (let k = 1; k < x.beats.length; k++)
    assert.ok(x.beats[k]!.rare <= x.beats[k - 1]!.rare, "the rarest first");
  const ofIds = x.beats.map((b) => b.go?.id ?? null).filter((id) => id !== null);
  assert.equal(new Set(ofIds).size, ofIds.length, "one line a person");
  const strange = x.beats.find((b) => /strange mood/.test(b.words));
  assert.ok(strange, "the strange mood is told");
  assert.ok(
    x.beats.indexOf(strange) < x.beats.findIndex((b) => /took up other work/.test(b.words)) ||
      !x.beats.some((b) => /took up other work/.test(b.words)),
    "before the commoner",
  );
  for (const b of x.beats) assert.ok(b.ref || b.go, `${b.words}: its page, or where it was`);
  // Yesterday, as the card at the day's turn tells it, and the page with the days either side.
  const y = placeChronicle(w, place);
  assert.equal(y.day, today - 1);
  assert.match(y.title, /^Yesterday in /);
  assert.ok(y.beats.length || y.quiet);
  const page = placeInspect(w, town, placeChronicleRef(town, today)) as PlaceInspectChronicle;
  assert.equal(page.after, null, "nothing after today");
  if (y.first < today) assert.equal(page.before, placeChronicleRef(town, today - 1));
  t.diagnostic(`${town}: ${x.beats.map((b) => `${b.icon} ${b.words} (${b.rare})`).join(" | ")}`);
});

test("each follow key picks someone of its kind, living, with why in words", (t) => {
  const got = lived(t);
  if (!got) return;
  const { w, place } = got,
    ids = grownOf(w, place, 6);
  if (ids.length < 6) return void t.skip("fewer than six grown of six households");
  const [a, b, c, d, e, f] = ids as [number, number, number, number, number, number],
    now = place.t,
    p = place.people,
    lot = p.work[placeIndexOf(place, e)]!;
  // (Set up: a feud, a pairing, a household's two days, a work made.)
  place.log.push(
    { t: now, what: HAP.brawl, id: a, a: b, b: 0 },
    { t: now, what: HAP.paired, id: c, a: d, b: 0 },
    { t: now, what: HAP.ofAge, id: f, a: 0, b: 2 },
    { t: now, what: HAP.trade, id: f, a: 0, b: 0 },
    { t: now, what: HAP.madeWork, id: e, a: lot, b: 0 },
  );
  // (The household of f, two of its days: one came of age, and a newcomer came to it.)
  place.log.push({ t: now, what: HAP.came, id: f, a: 20, b: 2 });
  for (const kind of PLACE_FOLLOW) {
    const list = placeFollow(w, place, kind);
    assert.ok(list.length >= 1, `${kind}: someone to follow`);
    for (const x of list) {
      assert.ok(KINDS[kind].includes(x.kind), `${kind}: ${x.kind}`);
      assert.ok(placeIndexOf(place, x.id) >= 0, `${kind}: ${x.name} is living`);
      assert.ok(x.why.length > 8 && !/undefined|NaN/.test(x.why), x.why);
    }
    t.diagnostic(`${kind}: ${list[0]!.name}: ${list[0]!.why}`);
  }
  assert.ok(placeFollow(w, place, "drama").some((x) => x.id === a || x.id === b));
  assert.ok(placeFollow(w, place, "love").some((x) => x.id === c || x.id === d));
  assert.ok(placeFollow(w, place, "work").some((x) => x.id === e));
  assert.ok(placeFollow(w, place, "family").length >= 1);
});
