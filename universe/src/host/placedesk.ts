// The head's desk (town mode, U7; the audit's "the steward is opaque": no page said what it weighs or what you took over,
// and nothing gave a matter back). The page of a town run by its own head (host/steward.ts): who runs it and why them;
// what weighs on them now, each force with its number, read off the very readings they decide by; what they will do at
// their next look if the town stays as it is; the matters you took over, each with Give back; and their last few
// decisions from the Log, each with its reason and a Go to.
//
// Read only: what they would decide is weighed on a copy of their memory (stewardWould), so asking moves nothing of the
// place or of the head's memory, and nothing is added to the town's tick. Give back is the one thing it does, and the
// host's command for it (place.giveback, host/placewatch.ts) does it.
import { DAY, HOUR, YEAR, type World } from "../kernel/index.ts";
import { placeDeskRef, placePersonRef, type PlaceInspectDesk } from "../bridge/index.ts";
import {
  HAP,
  ordersOf,
  placeHandAt,
  placeIndexOf,
  placeSites,
  type Place,
  type PlaceHap,
} from "./place.ts";
import { handWords, lotWords, siteOf } from "./placeplan.ts";
import { keepMatterWords, keepWords } from "./placeareas.ts";
import { leadersOfTown } from "./leaders.ts";
import {
  ANSWERS,
  ASKED_YEARS,
  DECIDED,
  raiseWords,
  stewardHead,
  stewardTold,
  stewardWould,
  temperWords,
} from "./steward.ts";

/** Their last decisions told. */
const LAST_MOST = 5;
/** Each answer's sign. */
const ANSWER_ICON: Readonly<Record<string, string>> = {
  firebreaks: "🔥",
  quarantine: "🤒",
  granaries: "🌾",
};
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** A time of the town's day, "15:00". */
const clock = (t: number): string => {
  const s = ((t % DAY) + DAY) % DAY;
  return `${String(Math.floor(s / HOUR)).padStart(2, "0")}:${String(Math.floor((s % HOUR) / 60)).padStart(2, "0")}`;
};
/** When a line of the log was, from now: "today at 15:00", "yesterday at 09:00", "4 days ago". */
const ago = (now: number, t: number): string => {
  const days = Math.floor(now / DAY) - Math.floor(t / DAY);
  return days <= 0
    ? `Today at ${clock(t)}`
    : days === 1
      ? `Yesterday at ${clock(t)}`
      : `${days} days ago, at ${clock(t)}`;
};

/** Why it is them who head the town, in a line: by the rank stewardHead picked them by. */
function whyThem(world: World, place: Place, head: { ref: string; rank: number }): string {
  if (head.rank === 2) {
    const title = leadersOfTown(world, place.town).find((l) => l.ref === head.ref)?.title;
    return `${title ? `${title}: ` : ""}one of its realm's key figures (a ruler, an heir, a keeper) who lives in the town, and such a one heads it before anyone else.`;
  }
  return head.rank === 1
    ? "The eldest of those who lead in the town: no key figure of its realm lives in it."
    : "Its eldest grown: no key figure of its realm lives in it, and no one leads in it.";
}

/** Where the eye goes for a line of the head's: the lot it is of, where it names one; else to the head. */
function goOf(place: Place, x: PlaceHap): PlaceInspectDesk["last"][number]["go"] {
  const what = x.a & 255;
  if (
    (what === DECIDED.shelter ||
      what === DECIDED.site ||
      what === DECIDED.giveBack ||
      what === DECIDED.handGo ||
      what === DECIDED.handStop) &&
    x.b >= 0
  )
    return { id: null, lot: x.b };
  return placeIndexOf(place, x.id) >= 0 ? { id: x.id, lot: null } : null;
}

/** A matter you took over, said; and the sheet where it is ordered. */
function matterOf(
  place: Place,
  key: string,
  siteName: (n: number) => string,
): { words: string; sheet: string | null } {
  const [kind, of] = key.split(":");
  if (kind === "respond") {
    if (of === "muster") return { words: "The call to arms", sheet: "dangers" };
    const a = ANSWERS.find((x) => x.what === of);
    return {
      words: `${cap(a?.name ?? "an answer")}, which the town is held to against ${a?.of ?? "a danger"}`,
      sheet: "dangers",
    };
  }
  if (kind === "shelter")
    return { words: "The building opened to those without a roof", sheet: "dangers" };
  if (kind === "site") return { words: `The crew at ${siteName(Number(of))}`, sheet: "work" };
  if (kind === "gate") return { words: "The gate, shut or open to newcomers", sheet: null };
  if (kind === "homes")
    return { words: "Homes put first for those without a roof", sheet: "build" };
  if (kind === "raise") return { words: "What the town is asked to raise", sheet: "build" };
  // (U12. Work by your hand at a lot: what it is, while it goes up; a home of yours once it stands.)
  if (kind === "hand") {
    const x = placeHandAt(place, Number(of));
    return {
      words: x ? cap(handWords(place, x)) : `Your work at ${lotWords(place, Number(of))}, done`,
      sheet: null,
    };
  }
  return { words: "A matter of the town's", sheet: null };
}

/** An order decided and not yet standing, said as what the head is about to do. */
function orderWords(
  place: Place,
  o: { type: string; args: Record<string, unknown>; why: string },
): string {
  const a = o.args;
  const what =
    o.type === "place.respond"
      ? `${a.on ? "hold the town to" : "let go of"} ${a.what === "muster" ? "arms" : (ANSWERS.find((x) => x.what === a.what)?.name ?? "an answer")}`
      : o.type === "place.gate"
        ? a.shut
          ? "shut the gate to newcomers"
          : "open the gate to newcomers"
        : o.type === "place.shelter"
          ? typeof a.lot === "number"
            ? `open ${lotWords(place, a.lot)} to those without a roof`
            : "close the building opened to those without a roof"
          : o.type === "place.site"
            ? a.hands === null
              ? "give a site back to the town's month"
              : `put a crew of ${String(a.hands)} to a site`
            : o.type === "place.handwork"
              ? a.hands === 0
                ? `stop the work by your hand at ${lotWords(place, Number(a.lot))}`
                : `put ${String(a.hands)} back to the work by your hand at ${lotWords(place, Number(a.lot))}`
              : o.type === "place.prio"
                ? "tell one who stands idle what to turn to"
                : o.type === "town.ask"
                  ? a.kind === "first"
                    ? "ask the town to put its homes first"
                    : `ask the town to raise ${raiseWords(String(a.what))}`
                  : "give an order";
  return `${cap(what)}: ${o.why}.`;
}

/** The head's desk (U7), read off the town and the head's memory as they are: nothing of either is changed by it. */
export function placeDesk(world: World, place: Place): PlaceInspectDesk {
  const running = place.mode === 2 && !!place.steward,
    head = running ? stewardHead(world, place) : null,
    s = place.steward,
    base = {
      kind: "desk" as const,
      ref: placeDeskRef(place.town),
      name: "The head's desk",
      icon: "🏛",
    };
  // Their last few decisions, from the Log: each line as it tells it, with where it was.
  const last: PlaceInspectDesk["last"][number][] = [];
  for (let k = place.log.length - 1; k >= 0 && last.length < LAST_MOST; k--) {
    const x = place.log[k]!;
    if (x.what !== HAP.steward || (x.a & 255) === DECIDED.taken) continue;
    last.push({
      when: ago(place.t, x.t),
      words: cap(stewardTold(place, x)),
      go: goOf(place, x),
    });
  }
  if (!running || !head || !s)
    return {
      ...base,
      sub: running
        ? "The town has no grown one living to head it"
        : "Its head runs the town only when 🏛 is chosen",
      running,
      head: null,
      weighs: [],
      next: { t: place.t, when: "", would: [], waiting: [] },
      yours: [],
      last,
    };
  const would = stewardWould(world, place)!,
    r = would.reading,
    taken = new Set(s.let),
    orders = ordersOf(world, place.town),
    sites = placeSites(world, place),
    siteName = (n: number): string => {
      const x = sites.find((q) => q.n === n);
      return x ? siteOf(lotWords(place, x.lot)) : "a site no longer going up";
    },
    ofYours = (pred: (key: string) => boolean) => [...taken].some(pred);
  // What weighs on them now, each with its number.
  const weighs: PlaceInspectDesk["weighs"][number][] = [];
  for (const a of r.answers) {
    const key = `respond:${a.what}`,
      yours = taken.has(key),
      comes = a.keeps
        ? a.on
          ? "kept"
          : "to be ordered kept"
        : a.on
          ? s.did[key] === "1"
            ? "to be let go"
            : "on, though it does not press them"
          : "not taken up";
    weighs.push({
      key,
      icon: ANSWER_ICON[a.what] ?? "⚠️",
      name: cap(a.name),
      value: `${Math.round(a.press * 100)} in 100`,
      words: `What ${a.of} has cost its land presses them ${Math.round(a.press * 100)} in a hundred, so they would take it up at ${Math.round(a.chance * 100)} in a hundred against their own draw of ${Math.round(a.draw * 100)}: ${yours ? "yours now, you took it over" : comes}.`,
      yours,
    });
  }
  const armed = !!orders?.held.includes("muster");
  weighs.push({
    key: "siege",
    icon: "🏰",
    name: "A siege",
    value: r.sieged ? "lies about it" : "none",
    words: `${r.sieged ? "A siege lies about the town: no hand can go out to its fields." : "No siege lies about the town."} Under arms: ${armed ? "yes" : "no"}. The gate: ${r.gateShut ? "shut" : "open"} to newcomers.${ofYours((k) => k === "respond:muster" || k === "gate") ? " You took some of this over." : ""}`,
    yours: ofYours((k) => k === "respond:muster" || k === "gate"),
  });
  weighs.push({
    key: "shelter",
    icon: "🏚️",
    name: "Without a roof",
    value: `${r.roofless} ${r.roofless === 1 ? "person" : "people"}, ${r.rooflessHouses} ${r.rooflessHouses === 1 ? "household" : "households"}`,
    words:
      r.roofless === 0
        ? "Every household of the town has a home."
        : r.shelter >= 0
          ? `They live in the square; ${lotWords(place, r.shelter)} is opened to them.`
          : "They live in the square, and no building is opened to them yet.",
    yours: taken.has("shelter") || taken.has("homes"),
  });
  const fed = r.fedNow >= 1000 && r.inWant === 0;
  weighs.push({
    key: "food",
    icon: "🍞",
    name: "Food against needs",
    value: `${Math.round(r.fedNow / 10)} in 100`,
    words: `Its land's food meets ${Math.round(r.fedNow / 10)} in a hundred of its needs, and ${r.inWant === 0 ? "no one has" : r.inWant === 1 ? "one has" : `${r.inWant} have`} gone a day or more in want: ${fed ? "fed, so they put crews to its sites and may ask for building" : "short, so no crew is put to a site and nothing is asked raised"}.`,
    yours: false,
  });
  weighs.push({
    key: "sites",
    icon: "🏗️",
    name: "Going up",
    value: `${r.sites} ${r.sites === 1 ? "site" : "sites"}, ${r.inHand} in hand`,
    words:
      r.sites === 0
        ? "Nothing is going up in the town."
        : `${r.inHand} of ${r.sites} with a crew at ${r.inHand === 1 ? "it" : "them"} all day; the rest go up by the town's month.`,
    yours: ofYours((k) => k.startsWith("site:")),
  });
  // (U12. Work by your hand: kept at while fed, stopped while short, as a site in hand is.)
  const handWork = place.hand?.work.filter((x) => placeHandAt(place, x.lot) === x) ?? [];
  if (handWork.length)
    weighs.push({
      key: "hand",
      icon: "✋",
      name: "Your hand's work",
      value: `${handWork.length} going, ${handWork.filter((x) => x.hands > 0).length} with a crew`,
      words: `What you gave by hand: ${handWork.map((x) => handWords(place, x)).join("; ")}. ${fed ? "While its land is fed, they keep its crews at it." : "Its land runs short: they stop its crews till it is fed."}`,
      yours: ofYours((k) => k.startsWith("hand:")),
    });
  // (U16. Who is kept to an area: never by the head, and why not.)
  if (place.areas?.keep.length)
    weighs.push({
      key: "areas",
      icon: "📍",
      name: "Kept to areas",
      value: `${place.areas.keep.length} ${place.areas.keep.length === 1 ? "keeping" : "keepings"}`,
      words: `${place.areas.keep.map((x) => keepWords(world, place, x)).join("; ")}. Who a fire, a raid or a quake hurts is drawn by whose home it struck, not by where one stands, so no force they weigh speaks for keeping anyone to an area: they set none, and let go of one you give back.`,
      yours: ofYours((k) => k.startsWith("area:")),
    });
  const year = (t: number) => Math.floor(t / YEAR),
    quiet = r.askedAt === null || place.t - r.askedAt >= ASKED_YEARS * YEAR;
  weighs.push({
    key: "asked",
    icon: "📜",
    name: "Asked of the town",
    value: r.askedAt === null ? "never" : `in year ${year(r.askedAt)}`,
    words: r.going
      ? "What it was asked for is still going up: nothing more is asked till it stands."
      : quiet
        ? `Nothing asked of it within ${ASKED_YEARS} years: while it is fed it may be asked, at the day's turn, for homes first or for what it lacks.`
        : `Asked again within ${ASKED_YEARS} years it would take it less gladly: the head asks nothing more till year ${year(r.askedAt!) + ASKED_YEARS}.`,
    yours: taken.has("raise") || taken.has("homes"),
  });
  weighs.push({
    key: "idle",
    icon: "🪑",
    name: "Idle hands",
    value: `${r.idle}`,
    words:
      r.idle === 0
        ? "No one stands at their work with nothing to work."
        : `${r.idle === 1 ? "One stands" : `${r.idle} stand`} at their work with nothing to work: each not yet told is told what to turn to.`,
    yours: ofYours((k) => k.startsWith("prio:")),
  });
  // What you took over: each matter (who works first for many, one row), with the keys Give back gives back.
  const yours: PlaceInspectDesk["yours"][number][] = [],
    prio = s.let.filter((k) => k.startsWith("prio:"));
  for (const key of s.let)
    if (key.startsWith("area:"))
      // (A keeping to an area you set, U16: whom it keeps, and where.)
      yours.push({ words: keepMatterWords(world, place, key.slice(5)), keys: [key], sheet: null });
    else if (!key.startsWith("prio:"))
      yours.push({ ...matterOf(place, key, siteName), keys: [key] });
  if (prio.length)
    yours.push({
      words: `Who works first, for ${prio.length === 1 ? "one" : prio.length} of the town`,
      keys: prio,
      sheet: "work",
    });
  const mins = Math.round((would.at - place.t) / 60);
  return {
    ...base,
    sub: `${head.name}, ${temperWords(place, head.i)}`,
    running,
    head: {
      name: head.name,
      // (Their page in the town, never their realm's: a key figure's own ref opens the world's page of them, where their
      // desk, the page they came from and Back are not, U7's look.)
      ref: placePersonRef(place.town, head.id),
      id: head.id,
      temper: temperWords(place, head.i),
      why: whyThem(world, place, head),
    },
    weighs,
    next: {
      t: would.at,
      when: `${clock(would.at)}, in ${mins === 1 ? "a minute" : `${mins} minutes`} of the town's clock${would.at % DAY === 0 ? " (the day's turn: an asking is weighed too)" : ""}`,
      would: would.lines.map((x) => ({ words: cap(stewardTold(place, x)), go: goOf(place, x) })),
      waiting: s.orders.map((o) => orderWords(place, o)),
    },
    yours,
    last,
  };
}
