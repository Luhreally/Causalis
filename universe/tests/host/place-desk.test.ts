// The head's desk (town mode, U7): the page of a town run by its own head. Who runs it and why them; what weighs on them,
// each with its number; what they will do at their next look, read on a copy of their memory, so reading it moves
// nothing; the matters you took over, each with Give back. And the head's repertoire widened by the same kind of
// forces: the gate shut while a siege lies and opened when it lifts, never else; the town asked to raise what it lacks,
// or to put its homes first for those without a roof, only while its land is fed and no one is in want, at the day's
// turn, and not again while an asking weighs on the next. A matter taken over stays the player's; given back, the head
// decides it again at their next look.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, type World } from "../../src/kernel/index.ts";
import { asksOf } from "../../src/sim/index.ts";
import {
  HAP,
  enterPlace,
  gateShut,
  hapTold,
  placeDigest,
  type Place,
} from "../../src/host/place.ts";
import { placeInspect } from "../../src/host/placeinspect.ts";
import { placeDesk } from "../../src/host/placedesk.ts";
import { placeModeQueries, setPlaceMode } from "../../src/host/placewatch.ts";
import { IN_WANT, stewardHead, stewardLooks, stewardOrders } from "../../src/host/steward.ts";
import { townOffers } from "../../src/host/inspect/asks.ts";
import {
  placeDeskRef,
  placeGateRef,
  placeWhatNowRef,
  type PlaceInspectDesk,
  type PlaceInspectPerson,
  type PlaceInspectWhatNow,
} from "../../src/bridge/index.ts";
import { noTown, placeWorld, townWhere } from "./worlds.ts";

const ask = placeModeQueries();
/** What the place and its head's memory are, to be found again unchanged. */
const kept = (place: Place): string =>
  `${placeDigest(place)}|${JSON.stringify(place.steward)}|${place.log.length}`;
/** The head's orders handed over and given, as the page gives them (each a command at its own moment). */
function given(w: World, town: string, place: Place): { type: string; key: string }[] {
  const out: { type: string; key: string }[] = [];
  for (const o of stewardOrders(place)) {
    const args = o.type === "town.ask" ? { village: town, ...o.args } : { town, ...o.args };
    w.runTo(w.submit(o.type, args).t);
    out.push({ type: o.type, key: o.key });
  }
  return out;
}
/** The head's lines told since the log was so long, in words. */
const toldSince = (place: Place, from: number): string[] =>
  place.log
    .slice(from)
    .filter((x) => x.what === HAP.steward)
    .map((x) => hapTold(place, x));

test("the head's desk says who runs the town and why, what weighs on them with its number, and reading it moves nothing", (t) => {
  const w = placeWorld(150),
    s = townWhere(w, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const town: string = s.ref,
    place = enterPlace(w, town)!;
  // By hand: the desk says only how to give the head the town.
  const off = placeDesk(w, place);
  assert.equal(off.running, false);
  assert.equal(off.weighs.length, 0);
  setPlaceMode(w, place, "steward");
  const head = stewardHead(w, place)!;
  assert.ok(head, "it has a head");
  const before = kept(place),
    x = placeInspect(w, town, placeDeskRef(town)) as PlaceInspectDesk;
  assert.equal(kept(place), before, "read only: the place and the head's memory as they were");
  assert.equal(x.kind, "desk");
  assert.equal(x.ref, placeDeskRef(town));
  assert.ok(x.running);
  assert.equal(x.head?.name, head.name);
  assert.equal(x.head?.id, head.id);
  assert.ok(
    /key figures|eldest of those who lead|eldest grown/.test(x.head!.why),
    `why them: ${x.head!.why}`,
  );
  // What weighs on them: each answer, the siege, the roofless, food, what goes up, what was asked, idle hands; each said
  // with its number.
  const keys = x.weighs.map((r) => r.key);
  for (const k of [
    "respond:firebreaks",
    "respond:quarantine",
    "respond:granaries",
    "siege",
    "shelter",
    "food",
    "sites",
    "asked",
    "idle",
  ])
    assert.ok(keys.includes(k), `${k} among what weighs on them`);
  for (const r of x.weighs) {
    assert.ok(r.value.length > 0 && r.words.length > 10, `${r.name}: ${r.value}`);
    assert.ok(!/undefined|NaN/.test(r.value + r.words), `${r.name}: ${r.words}`);
    if (r.key.startsWith("respond:") || r.key === "food")
      assert.match(r.value, /^\d+ in 100$/, r.name);
    if (r.key === "shelter") assert.match(r.value, /^\d+ (person|people), \d+ households?$/);
    if (r.key === "idle") assert.match(r.value, /^\d+$/);
  }
  for (const r of x.weighs.filter((q) => q.key.startsWith("respond:")))
    assert.match(r.words, /\d+ in a hundred .* draw of \d+/, r.words);
  // Their next look: the next hour of the town's clock.
  assert.ok(x.next.t > place.t && x.next.t - place.t <= HOUR, `${x.next.t} after ${place.t}`);
  assert.match(x.next.when, /^\d\d:00, in /);
  for (const l of [...x.next.would, ...x.last]) assert.ok(!/undefined|NaN/.test(l.words), l.words);
  assert.deepEqual(x.yours, [], "nothing taken over yet");
  t.diagnostic(
    `${town}: ${x.sub}; ${x.head!.why} | ${x.weighs.map((r) => `${r.name} ${r.value}`).join(" | ")}`,
  );
  // Reached from What now?'s rows of the head's, and from the head's own page.
  const now = placeInspect(w, town, placeWhatNowRef(town)) as PlaceInspectWhatNow;
  for (const tip of now.tips.filter((q) => q.icon === "🏛" || q.icon === "✋"))
    assert.ok(
      tip.ref === placeDeskRef(town) || tip.ref === placeGateRef(town) || tip.ref === null,
      `${tip.words}: its desk`,
    );
  const page = placeInspect(w, town, head.ref) as PlaceInspectPerson;
  assert.equal(page.kind, "person");
  assert.equal(page.desk, placeDeskRef(town), "the head's page leads to their desk");
  const other = [...place.people.id.subarray(0, place.people.n)].find((id) => id !== head.id)!,
    theirs = placeInspect(w, town, `plc:${town}:${other}`) as PlaceInspectPerson | null;
  if (theirs?.kind === "person") assert.equal(theirs.desk, null, "no one else's");
  assert.equal(kept(place), before, "and none of it moved anything");
});

test("the gate under a siege: shut while it lies, opened when it lifts, never else; taken over it stays yours, and Give back returns it", (t) => {
  const w = placeWorld(150),
    s = townWhere(w, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const town: string = s.ref,
    place = enterPlace(w, town)!;
  setPlaceMode(w, place, "steward");
  given(w, town, place);
  // (No siege: the gate is never shut.)
  place.matched.sieged = false;
  stewardLooks(w, place);
  assert.ok(!place.steward!.orders.some((o) => o.key === "gate"), "no siege, no gate shut");
  given(w, town, place);
  assert.ok(!gateShut(w, place));
  // A siege: the desk says what the next look would do, and the look does just that.
  place.matched.sieged = true;
  const before = kept(place),
    desk = placeDesk(w, place);
  assert.equal(kept(place), before, "the desk read under a siege moves nothing");
  assert.ok(
    desk.next.would.some((l) => /shut the town's gate/i.test(l.words)),
    `the desk says they would shut the gate: ${desk.next.would.map((l) => l.words).join(" | ")}`,
  );
  assert.equal(desk.weighs.find((r) => r.key === "siege")?.value, "lies about it");
  let from = place.log.length;
  // (Looked over as at that hour: an asking weighed too where it is the day's turn.)
  stewardLooks(w, place, desk.next.t % DAY === 0);
  const lines = toldSince(place, from);
  assert.deepEqual(
    lines.map((l) => l.charAt(0).toUpperCase() + l.slice(1)),
    desk.next.would.map((l) => l.words),
    "what the desk said they would decide is what they decided",
  );
  const gate = place.steward!.orders.find((o) => o.key === "gate");
  assert.ok(gate && gate.type === "place.gate" && gate.args.shut === true, "shut under a siege");
  assert.ok(
    lines.some((l) => /shut the town's gate .*siege/.test(l)),
    "and said with why",
  );
  given(w, town, place);
  assert.ok(gateShut(w, place), "the gate is shut by the head's order");
  stewardLooks(w, place);
  assert.ok(!place.steward!.orders.some((o) => o.key === "gate"), "given, and seen standing");
  // The player opens it: the head leaves the gate to them, and under the siege still gives no order of it.
  w.runTo(w.submit("place.gate", { town, shut: null }).t);
  from = place.log.length;
  stewardLooks(w, place);
  assert.ok(place.steward!.let.includes("gate"), "the gate is the player's");
  assert.ok(
    toldSince(place, from).some((l) => /leaves the gate to you/.test(l)),
    "and said",
  );
  stewardLooks(w, place);
  assert.ok(!place.steward!.orders.some((o) => o.key === "gate"), "it stays the player's");
  assert.ok(!gateShut(w, place));
  const mine = placeDesk(w, place);
  assert.ok(
    mine.yours.some((y) => y.keys.includes("gate")),
    "the desk lists it with Give back",
  );
  assert.ok(mine.weighs.find((r) => r.key === "siege")?.yours, "and marks it yours");
  // Given back by the host's command: theirs again, said, and decided at their next look.
  from = place.log.length;
  assert.equal(ask["place.giveback"]!(w, { ref: town, keys: ["gate", "nothing"] }), 1);
  assert.ok(!place.steward!.let.includes("gate"), "given back");
  assert.ok(
    toldSince(place, from).some((l) => /takes up the gate again/.test(l)),
    "and said",
  );
  assert.equal(ask["place.giveback"]!(w, { ref: town, keys: ["gate"] }), 0, "once only");
  place.matched.sieged = true;
  stewardLooks(w, place);
  const again = place.steward!.orders.find((o) => o.key === "gate");
  assert.ok(again && again.args.shut === true, "the head shuts it again at their next look");
  given(w, town, place);
  assert.ok(gateShut(w, place));
  // The siege lifts: the gate opened again.
  place.matched.sieged = false;
  from = place.log.length;
  stewardLooks(w, place);
  const open = place.steward!.orders.find((o) => o.key === "gate");
  assert.ok(open && open.args.shut === null, "opened when the siege lifts");
  assert.ok(toldSince(place, from).some((l) => /opened the town's gate .*lifted/.test(l)));
  given(w, town, place);
  assert.ok(!gateShut(w, place));
});

test("asked to raise what it lacks, or to put homes first for the roofless, only while fed and none in want, at the day's turn, and once", (t) => {
  const w = placeWorld(150),
    s =
      townWhere(
        w,
        (_p, world, x) => {
          const o = townOffers(world, x.ref);
          return !!o && !o.shut && o.raises.length > 0 && asksOf(world).ofTown(x.ref).length === 0;
        },
        { near: 400, least: 100 },
      ) ?? noTown(t, "that lacks something it could raise");
  if (!s) return;
  const town: string = s.ref,
    place = enterPlace(w, town)!,
    p = place.people,
    asked = () => place.steward!.orders.filter((o) => o.type === "town.ask");
  // Short of food: nothing asked, as the head is given the town.
  place.matched.fedNow = 900;
  p.lack.fill(0);
  setPlaceMode(w, place, "steward");
  assert.equal(asked().length, 0, "its land short: nothing asked");
  // Fed, but one has gone a day in want: nothing asked.
  place.matched.fedNow = 1000;
  p.lack[0] = IN_WANT;
  stewardLooks(w, place, true);
  assert.equal(asked().length, 0, "one in want: nothing asked");
  // Fed and none in want, but not at the day's turn: nothing asked.
  p.lack[0] = 0;
  stewardLooks(w, place, false);
  assert.equal(asked().length, 0, "an asking is weighed at the day's turn");
  // At the day's turn: the town asked, homes first where some are roofless and homes can be raised, else what it lacks.
  const o = townOffers(w, town)!,
    h = place.houses;
  let roofless = 0;
  for (let k = 0; k < h.n; k++)
    if (h.members[k]! > 0 && h.lost[k]! >= 0 && h.home[k]! < 0) roofless += h.members[k]!;
  const homes = roofless > 0 && o.firsts.some((f) => f.what === "homes"),
    from = place.log.length;
  stewardLooks(w, place, true);
  const one = asked();
  assert.equal(one.length, 1, "one asking at a time");
  if (homes) assert.deepEqual(one[0]!.args, { kind: "first", what: "homes" });
  else assert.deepEqual(one[0]!.args, { kind: "raise", what: o.raises[0]!.what });
  assert.ok(
    toldSince(place, from).some((l) =>
      homes ? /put its homes first/.test(l) : /asked the town to raise .* lacks it/.test(l),
    ),
    "said with why",
  );
  t.diagnostic(`${town}: asked ${JSON.stringify(one[0]!.args)}`);
  // Given as the page gives it, by the god game's own asking.
  const done = given(w, town, place).filter((g) => g.type === "town.ask");
  assert.equal(done.length, 1);
  assert.equal(asksOf(w).ofTown(town).length, 1, "the town asked once");
  // Asked lately: nothing more asked, at the day's turn or after; the asking given is seen standing.
  stewardLooks(w, place, true);
  stewardLooks(w, place, true);
  assert.equal(asked().length, 0, "not asked again while an asking weighs on the next");
  assert.equal(asksOf(w).ofTown(town).length, 1);
  const desk = placeDesk(w, place);
  assert.match(
    desk.weighs.find((r) => r.key === "asked")!.value,
    /^in year \d+$/,
    "the desk says when it was asked",
  );
});

test("homes put first for those without a roof, where a home can be raised and the town is fed", (t) => {
  const w = placeWorld(150),
    s = townWhere(
      w,
      (_p, world, x) => {
        const o = townOffers(world, x.ref);
        return (
          !!o &&
          !o.shut &&
          o.firsts.some((f) => f.what === "homes") &&
          asksOf(world).ofTown(x.ref).length === 0
        );
      },
      { near: 400, least: 100 },
    );
  if (!s) {
    // (No town of this world has too few homes for its people: homes first is not to be had, and the head never asks it.)
    t.diagnostic("no town here wants homes first: the shelter alone answers its roofless");
    return;
  }
  const town: string = s.ref,
    place = enterPlace(w, town)!,
    h = place.houses;
  place.matched.fedNow = 1000;
  place.people.lack.fill(0);
  // (A household of it put out of its home today: roofless, as a fire or a raid leaves one, host/place.ts struck.)
  let k = 0;
  while (k < h.n && !(h.members[k]! > 0)) k++;
  assert.ok(k < h.n, "a household with someone in it");
  h.home[k] = -1;
  h.lost[k] = Math.floor(place.t / DAY);
  setPlaceMode(w, place, "steward");
  const homes = place.steward!.orders.find((o) => o.key === "homes");
  assert.ok(homes, "homes asked first for the roofless");
  assert.deepEqual(homes.args, { kind: "first", what: "homes" });
  assert.ok(
    !place.steward!.orders.some((o) => o.key === "raise"),
    "and no building asked besides: one asking at a time",
  );
  const shelter = place.steward!.orders.find((o) => o.key === "shelter");
  assert.ok(shelter, "besides a building opened to them");
});
