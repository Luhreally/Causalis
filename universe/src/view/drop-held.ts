// A cell of the drop held by hand (Live a Line, S1), in the style of the meadow's beast held (view/meadow.ts holdMeadow):
// the drop's other lives go on by its own step (view/drop.ts stepDrop, untouched: a drop no hand is in lives exactly as
// before), and the cell held is stepped here by the stick. It goes as far as it is pushed and no farther: at a Reynolds
// number far under one, a cell has no way on, and stops the moment it stops pushing. It takes in the food it swims into;
// lives by light while it basks, where its line can; takes in a cell under half its size, where its line has a nucleus;
// and darts, at five times the cost. The drop's hunting cells hunt it as they hunt any cell small enough to take in.
// It divides when it has gathered twice its worth and the hand asks it to; which daughter it lives on in is the hand's
// choice (view/line.ts daughtersOf), the other swims off as one of its line. Kept apart from view/drop.ts so that the god
// game's own pages carry none of it: it comes with the mode's chunk alone (app/line.ts).
import {
  FIELD_H,
  FIELD_W,
  STEP,
  born,
  gap,
  stepDrop,
  worth,
  type Cell,
  type DropState,
  type Mote,
} from "./drop.ts";
import {
  DIGEST,
  MOST,
  MOTE,
  ROCK,
  ROCK_REACH,
  SPEED,
  SUN,
  UPKEEP,
  gapY,
  lightAt,
  normal,
  partEffects,
  placeY,
  wayOf,
  wrap,
  type Traits,
} from "./line.ts";

/**
 * Where the food of the drop about a held cell comes from, and how much (Live a Line, its food made playable from first
 * principles, 2026-11-28). Specks of food are not made out of the water: they come from a supply the world has. Where the
 * drop has a mineral grain, its vent: what wells up there is fed on and broken down into specks about it. Where it has
 * none, its lit water: what its light-eaters leak and shed, thickest nearest the light. The specks well up there at the
 * rate the drop's own food sets (DropBlock.food, read off its world: host/inspect/small.ts), as many again as the whole
 * drop's water brings, and drift off as every speck does; a held cell begins at that supply's edge, where the food is
 * thick and the rivals that crowd the open water are few. Its rivals eat as they always did, each by its size and pace,
 * sensing a speck only within 10 µm (view/drop.ts): no further than the one held can see one.
 */
export type Supply = {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly how: "vent" | "light";
};
export function supplyOf(s: DropState): Supply {
  const g = s.grain;
  if (g) return { x: g.x, y: g.y, r: g.r + 14, how: "vent" };
  return {
    x: FIELD_W * 0.2,
    y: s.habitat === "soil" ? FIELD_H * 0.5 : FIELD_H * 0.12,
    r: 26,
    how: "light",
  };
}
/**
 * Crumbs a second at the supply, for each of the drop's own food (its whole water brings six whole specks), and what a
 * crumb is worth against a whole speck: what wells up is fine, broken down small.
 */
export const SUPPLY = 5,
  CRUMB = 1 / 6;
/** How near the supply's edge a held cell begins (µm), and how far from it the rivals keep at the start. */
const START_OFF = 6,
  CLEAR = 45;
/** What the held cell spends to keep alive, against its kind's in the drop (a held cell is one of a line that has come through; it keeps for a minute or so unfed). */
const HELD_UPKEEP = 0.4;

/**
 * How long a hunting cell must hold the cell held to take it in (s): a cell is wrapped and swallowed, not taken at a touch
 * (engulfing takes the better part of a second at this size); pulled free first, it lives, hurt. How much faster a hunter
 * that senses it closes on it (its lunge, as a hunter of the drop closes on its prey there), and how much slower the one
 * held goes while it is gripped.
 */
export const ENGULF = 0.9,
  LUNGE = 0.5,
  GRIPPED = 0.55;

/** How long a dart lasts (seconds of the drop's time), how much faster it goes, and how far a cell may reach to take one in (µm). */
const DART = 1.2,
  DART_FASTER = 2.2,
  REACH = 2,
  /** How far a hunting cell senses one it could take in (µm): the drop's own (view/drop.ts). */
  SENSED = 26;

export type DropHand = {
  readonly id: number;
  /** The stick: its push across the drop and down it (each -1 … 1). */
  mx: number;
  my: number;
  /** The act pressed and not yet done. */
  act: "divide" | "dart" | "engulf" | "bask" | null;
  /** Seconds of a dart left; whether it basks. */
  dart: number;
  bask: boolean;
  /** Its speed in its world's liquid (µm a second: view/line.ts swimSpeed), as its line and its world make it. */
  speed: number;
  traits: Traits;
  /** What the last act came to. */
  told: { words: string; t: number; good: boolean } | null;
  /** What it has done under the hand: food taken, cells taken in, seconds steered, worth gathered since last read. */
  ate: number;
  engulfed: number;
  steered: number;
  gained: number;
  /** Divide was pressed with enough gathered: its daughters wait to be chosen. */
  dividing: boolean;
  /** The mate called (a cell's id, coming to it), and whether the division now waiting was a mating. */
  mate: number | null;
  mated: boolean;
  /** Seconds it has been held in a hunter's grip (ENGULF: taken), and how fresh its last hurt is (1 … 0). */
  caught: number;
  hurt: number;
  /** How its life ended ("": it lives), and by what. */
  ended: "" | "taken" | "starved";
  by: string | null;
};

/** The drop's kind a way is drawn and lived as (its first kind where the drop has none of that way). */
export function kindFor(s: DropState, t: Traits): number {
  const k = s.kinds.findIndex((x) => x.way === wayOf(t));
  if (k >= 0) return k;
  const b = s.kinds.findIndex((x) => x.way === t.base);
  return b >= 0 ? b : 0;
}

/** A cell of the line put into the drop, and the hand in it: where it is asked, else the drop's middle. */
/**
 * The cells of the given ways within CLEAR of (`x`, `y`) sent across the drop: where the hand begins, and where the line
 * goes on after its cell was lost (the hunters that took it are elsewhere; it is not taken again at once).
 */
export function clearAbout(s: DropState, x: number, y: number, ways: readonly string[]): void {
  for (const o of s.cells) {
    if (!ways.includes(o.way) || o.marked) continue;
    const dx = gap(o.x, x, FIELD_W),
      dy = gapY(s, o.y, y);
    if (dx * dx + dy * dy < CLEAR * CLEAR) o.x = wrap(o.x + FIELD_W / 2, FIELD_W);
  }
}

/**
 * The cells that eat specks, no more of them than the drop's water feeds (asked 2026-11-29: a player's cell lost half the
 * specks it swam for to a crowd of some eighty on the vent). A drop is made as the god game's pages show it, its specks
 * whole; with a cell held, every speck is a crumb (`supply`), and the drop's water brings a sixth of the food it did. Its
 * eaters as they stood were several times what that feeds: they stripped the vent bare while they starved down to it, a
 * minute and more. Here they come to it at once, the hungriest first (those the water would have starved first): as many
 * as what wells up and what the water brings a second pays each its keep a second, and no more. Its others, the
 * light-eaters and the hunters, live on what is not specks.
 */
export function fedOnly(s: DropState): number {
  const inflow = s.food * (SUPPLY + 6) * MOTE * CRUMB,
    eaters = s.cells.filter((c) => c.way === "eater" && !c.marked);
  if (!eaters.length) return 0;
  // (Each one's keep a second: its living, and its speed at its own pace, as the drop's step spends it. The best fed are
  // kept while what the water brings pays all their keeps; the first always.)
  const keep = (c: Cell) => (UPKEEP.eater + 0.002) * worth(c.size) * (s.paces[c.kind] ?? 1),
    order = [...eaters].sort(
      (a, b) => b.energy / worth(b.size) - a.energy / worth(a.size) || a.id - b.id,
    ),
    gone = new Set<number>();
  let paid = 0;
  for (const c of order) {
    if (gone.size || (paid > 0 && paid + keep(c) > inflow + 1e-9)) gone.add(c.id);
    else paid += keep(c);
  }
  if (!gone.size) return 0;
  s.cells = s.cells.filter((c) => !gone.has(c.id));
  return gone.size;
}

/** How far about it an eater of the open water finds its food (µm): its patch, as its sensing goes. */
const PATCH = 20;
/**
 * The food of a patch shared out among those on it (asked 2026-11-29: "rivals bounded by what the water feeds, the local
 * food shared out"). An eater of the drop begins to divide when it has gathered twice its worth; with a cell held, it does
 * so only where its patch feeds one more mouth than eats there now, the one held counted among them. The supply's patch is
 * its own disk, fed by what wells up there and the water's share; an eater elsewhere has the 20 µm about it, fed by the
 * water's share. A crowd no longer breeds onto the one rich patch beyond what it feeds: the one held has a place there.
 */
function shareOut(s: DropState, held: Cell): void {
  const sup = supplyOf(s),
    water = (s.food * 6 * MOTE * CRUMB) / (FIELD_W * FIELD_H),
    welling = s.food * SUPPLY * MOTE * CRUMB;
  for (const c of s.cells) {
    // (Only those that began to divide this step: dividing set to its whole span.)
    if (c.way !== "eater" || c.dividing < 0.6 - 1e-9) continue;
    const keep = (UPKEEP.eater + 0.002) * worth(c.size) * (s.paces[c.kind] ?? 1),
      onSupply = Math.hypot(gap(c.x, sup.x, FIELD_W), gapY(s, c.y, sup.y)) < sup.r,
      cx = onSupply ? sup.x : c.x,
      cy = onSupply ? sup.y : c.y,
      r = onSupply ? sup.r : PATCH,
      fed = (onSupply ? welling : 0) + water * Math.PI * r * r;
    let mouths = 0;
    for (const o of [...s.cells, held])
      if (
        (o.way === "eater" || o === held) &&
        Math.hypot(gap(o.x, cx, FIELD_W), gapY(s, o.y, cy)) < r
      )
        mouths++;
    if ((mouths + 1) * keep > fed) c.dividing = 0;
  }
}

export function holdDrop(
  s: DropState,
  t: Traits,
  speed: number,
  at: { x: number; y: number } | null = null,
  energy: number | null = null,
): DropHand {
  // (A drop with a cell held is watched at a second of its own time a second: a cold world's chemistry, slower than a warm
  // one's, is not played slower for it. Its kinds keep their paces against one another, as its world sets them.)
  s.pace = 1;
  const kind = kindFor(s, t),
    sup = supplyOf(s),
    start = at ?? { x: wrap(sup.x + sup.r + START_OFF, FIELD_W), y: placeY(s, sup.y) },
    c = born(s, kind, null, start.x, start.y);
  // (At the supply's edge the rivals are few: those of the open water that crowd it are elsewhere in the drop.)
  if (!at) clearAbout(s, start.x, start.y, ["eater", "hunter"]);
  fedOnly(s);
  c.size = t.size;
  c.speed = speed;
  // (As a daughter newly divided: half of the twice its worth its mother gathered.)
  c.energy = energy ?? worth(t.size);
  c.marked = true;
  s.cells.push(c);
  return {
    id: c.id,
    mx: 0,
    my: 0,
    act: null,
    dart: 0,
    bask: false,
    speed,
    traits: t,
    told: null,
    ate: 0,
    engulfed: 0,
    steered: 0,
    gained: 0,
    dividing: false,
    mate: null,
    mated: false,
    caught: 0,
    hurt: 0,
    ended: "",
    by: null,
  };
}

export function heldCell(s: DropState, h: DropHand): Cell | null {
  return s.cells.find((c) => c.id === h.id) ?? null;
}

/** The cell nearest the one held that it could take in now (null: none within reach). */
export function preyOf(s: DropState, c: Cell, most = 0.5): Cell | null {
  let best: Cell | null = null,
    bd = Infinity;
  for (const o of s.cells) {
    if (o === c || o.size >= c.size * most || o.dividing > 0) continue;
    const dx = gap(c.x, o.x, FIELD_W),
      dy = gapY(s, c.y, o.y),
      d = Math.sqrt(dx * dx + dy * dy) - (c.size + o.size) / 2;
    if (d < REACH && d < bd) [best, bd] = [o, d];
  }
  return best;
}

/** A hunting cell near enough and large enough to take the one held: how far it is (µm; null: none). */
export function threatOf(s: DropState, c: Cell): number | null {
  let best: number | null = null;
  for (const o of s.cells) {
    if (o.way !== "hunter" || o === c || c.size >= o.size * 0.5) continue;
    const d = Math.hypot(gap(c.x, o.x, FIELD_W), gapY(s, c.y, o.y));
    if (d < SENSED * 1.6 && (best === null || d < best)) best = d;
  }
  return best;
}

/** Where the one held looks: toward the nearest hunter that could take it, else toward the nearest food (null: neither). */
export function lookOf(s: DropState, c: Cell): { dx: number; dy: number } | null {
  let best: { dx: number; dy: number; d: number } | null = null;
  for (const o of s.cells) {
    if (o.way !== "hunter" || c.size >= o.size * 0.5) continue;
    const dx = gap(c.x, o.x, FIELD_W),
      dy = gapY(s, c.y, o.y),
      d = Math.hypot(dx, dy);
    if (d < SENSED * 1.6 && (!best || d < best.d)) best = { dx, dy, d };
  }
  if (best) return best;
  const f = foodOf(s, c);
  return f && f.d < 40 ? f : null;
}

/** The nearest food to the one held: how far, and which way (µm; null: none within sight). */
export function foodOf(s: DropState, c: Cell): { d: number; dx: number; dy: number } | null {
  let best: { d: number; dx: number; dy: number } | null = null;
  for (const m of s.motes) {
    const dx = gap(c.x, m.x, FIELD_W),
      dy = gap(c.y, m.y, FIELD_H),
      d = Math.hypot(dx, dy);
    if (d < 60 && (!best || d < best.d)) best = { d, dx, dy };
  }
  return best;
}

/** How far an eater of the drop senses a speck (µm: view/drop.ts, its grid's reach). */
const SENSE = 10;
/**
 * Whether an eater that senses a speck will reach it before the cell held does, going at `speed` (µm a second): what a
 * player watching the crowd sees, made plain (asked 2026-11-29: "the food gets eaten by everything else too fast").
 */
function takenFirst(s: DropState, c: Cell, speed: number, m: Mote, d: number): boolean {
  const mine = d / Math.max(0.1, speed);
  for (const o of s.cells) {
    if (o.way !== "eater" || o.id === c.id || o.dividing > 0) continue;
    const dx = gap(o.x, m.x, FIELD_W);
    if (dx > SENSE || dx < -SENSE) continue;
    const e = Math.hypot(dx, gap(o.y, m.y, FIELD_H));
    if (e < SENSE && e / Math.max(0.1, o.speed) < mine) return true;
  }
  return false;
}
/** The nearest speck the cell held can reach before any eater that senses it (else the nearest): What now?'s food. */
export function freeFoodOf(
  s: DropState,
  c: Cell,
  speed: number,
): { d: number; dx: number; dy: number } | null {
  const near: { d: number; dx: number; dy: number; m: Mote }[] = [];
  for (const m of s.motes) {
    const dx = gap(c.x, m.x, FIELD_W),
      dy = gap(c.y, m.y, FIELD_H),
      d = Math.hypot(dx, dy);
    if (d < 60) near.push({ d, dx, dy, m });
  }
  near.sort((a, b) => a.d - b.d);
  const free = near.find((x) => !takenFirst(s, c, speed, x.m, x.d)) ?? near[0];
  return free ? { d: free.d, dx: free.dx, dy: free.dy } : null;
}

/** The supply's specks for a step: welling up about it, as the drop's own food sets. */
function supply(s: DropState): void {
  // (Every speck of the drop about a held cell is as small as what wells up: a sixth of a small cell's worth, to its
  // rivals as to it. A speck the drop's water brings, or a cell falling apart, is the same.)
  for (const m of s.motes) m.worth ??= MOTE * CRUMB;
  const sup = supplyOf(s),
    r = s.rnd,
    n = s.food * SUPPLY * STEP * s.pace,
    count = Math.floor(n) + (r() < n % 1 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2,
      d = sup.r * Math.sqrt(r());
    s.motes.push({
      x: wrap(sup.x + Math.cos(a) * d, FIELD_W),
      y: placeY(s, sup.y + Math.sin(a) * d * (sup.how === "light" ? 0.5 : 1)),
      vx: normal(r) * 0.3,
      vy: normal(r) * 0.3,
      worth: MOTE * CRUMB,
    });
  }
}

/**
 * A step of the drop with a cell held: the rest by its own step, then the one held by the hand — moved as the stick
 * pushes it, fed, taxed for living and for its speed, taken where a hunter reaches it, its act done if it can be.
 */
export function stepHeld(s: DropState, h: DropHand): void {
  const at = s.cells.findIndex((c) => c.id === h.id);
  if (at < 0 || h.ended) {
    stepDrop(s);
    return;
  }
  const c = s.cells[at]!;
  // (The rest of the drop goes on by its own step, the one held set aside while it does: nothing of it moves by itself.)
  s.cells.splice(at, 1);
  stepDrop(s, 1);
  shareOut(s, c);
  supply(s);
  const dt = STEP * s.pace,
    kp = s.paces[c.kind] ?? 1,
    cdt = dt * kp,
    w = worth(c.size),
    way = c.way,
    told = (words: string, good = true) => (h.told = { words, t: s.t, good }),
    fx = partEffects(h.traits);
  if (h.dividing) {
    // (Its daughters waiting to be chosen: it stays as it is.)
    s.cells.push(c);
    return;
  }
  h.dart = Math.max(0, h.dart - dt);
  // —— Its act.
  const act = h.act;
  h.act = null;
  if (act === "divide") {
    if (c.energy < 2 * w)
      told(`Not yet: ${Math.floor(Math.max(0, (c.energy - w) / w) * 100)}% of the way`, false);
    else if (h.traits.nucleus) {
      if (h.mate === null) {
        h.mate = callMate(s, c, h);
        told("You call for a mate of your kind: it is coming");
      }
    } else h.dividing = true;
  } else if (act === "dart") {
    if (c.energy > w * 0.05) {
      h.dart = DART * fx.dart;
      h.bask = false;
    } else told("Too little left in you to dart", false);
  } else if (act === "engulf") {
    const prey = h.traits.nucleus ? preyOf(s, c, fx.prey) : null;
    if (!prey)
      told(
        h.traits.nucleus
          ? "None near small enough to take in"
          : "Your line has no nucleus to take in another",
        false,
      );
    else {
      s.cells.splice(s.cells.indexOf(prey), 1);
      const gain = worth(prey.size) * DIGEST;
      c.energy += gain;
      h.gained += gain;
      h.engulfed++;
      c.meals.push({ color: prey.kind, age: 0 });
      if (c.meals.length > 6) c.meals.shift();
      s.eaten++;
      told(`You took in one of the ${s.kinds[prey.kind]?.name ?? "cells"}`);
    }
  } else if (act === "bask") {
    if (!h.traits.light) told("Your line cannot live by light", false);
    else {
      h.bask = !h.bask;
      if (h.bask) h.dart = 0;
    }
  }
  // —— It moves as far as it is pushed: at its size no way is kept (inertia is nothing to it).
  const push = Math.min(1, Math.hypot(h.mx, h.my)),
    v =
      h.speed *
      push *
      (h.dart > 0 ? DART_FASTER : 1) *
      (h.bask ? 0.3 : 1) *
      (h.caught > 0 ? GRIPPED : 1);
  if (push > 0.05) {
    c.heading = Math.atan2(h.my, h.mx);
    h.steered += dt;
  }
  c.x = wrap(c.x + Math.cos(c.heading) * v * dt, FIELD_W);
  const y = c.y + Math.sin(c.heading) * v * dt;
  c.y = s.habitat === "soil" ? wrap(y, FIELD_H) : placeY(s, y);
  // —— What it takes in: the food it touches; light while it basks; its grain's chemistry, where its line lives by the rock.
  let gain = 0;
  const reach = (c.size / 2 + 1.5 + fx.reach) ** 2;
  for (let i = s.motes.length - 1; i >= 0; i--) {
    const m = s.motes[i]!,
      dx = gap(c.x, m.x, FIELD_W),
      dy = gap(c.y, m.y, FIELD_H);
    if (dx * dx + dy * dy < reach) {
      s.motes.splice(i, 1);
      gain += m.worth ?? MOTE;
      h.ate++;
    }
  }
  if (h.traits.light && h.bask) gain += SUN.light * w * lightAt(s, c.y) * cdt;
  if (h.traits.base === "rock" && s.grain) {
    const g = s.grain,
      d = Math.hypot(gap(c.x, g.x, FIELD_W), gapY(s, c.y, g.y));
    gain += ROCK * w * Math.max(0, 1 - Math.max(0, d - g.r) / ROCK_REACH) * cdt;
  }
  c.energy += gain;
  h.gained += gain;
  // —— What it spends: to keep alive, by its size, and to go, as its speed's square against its way's usual.
  const base = SPEED[way] * kp;
  c.energy -=
    (HELD_UPKEEP * fx.upkeep * UPKEEP[way] * w + 0.002 * w * (v / Math.max(0.1, base)) ** 2) * cdt;
  c.age += cdt;
  for (const m of c.meals) m.age += dt;
  c.meals = c.meals.filter((m) => m.age < 8);
  // —— A hunting cell that reaches it takes it in; one that senses it closes on it, as it would on any cell it could take.
  // (The mate called comes to it, and as they touch the young are made.)
  if (h.mate !== null) {
    const m = s.cells.find((x) => x.id === h.mate);
    if (!m) h.mate = null;
    else {
      const dx = gap(m.x, c.x, FIELD_W),
        dy = gapY(s, m.y, c.y),
        d = Math.hypot(dx, dy) || 1;
      if (d < (c.size + m.size) / 2 + 1) {
        h.mate = null;
        h.mated = true;
        h.dividing = true;
        m.heading += Math.PI;
      } else {
        const step = Math.min(d, Math.max(m.speed, h.speed) * 1.2 * dt);
        m.heading = Math.atan2(dy, dx);
        m.x = wrap(m.x + (dx / d) * step, FIELD_W);
        m.y = placeY(s, m.y + (dy / d) * step);
      }
    }
  }
  let gripped = false;
  h.hurt = Math.max(0, h.hurt - dt * 1.5);
  for (const o of s.cells) {
    if (o.way !== "hunter" || o.dividing > 0 || c.size >= o.size * 0.5) continue;
    const dx = gap(o.x, c.x, FIELD_W),
      dy = gapY(s, o.y, c.y),
      d2 = dx * dx + dy * dy;
    if (d2 < (o.size / 2) ** 2 && o.full <= 0) {
      // (In its grip: wrapped a little more each moment, hurt; held long enough, taken in.)
      gripped = true;
      h.caught += cdt / fx.engulf;
      h.hurt = 1;
      if (fx.toxin && h.caught > 0.3) {
        // (Its poison: the hunter lets go, and keeps off it a while.)
        o.full = w * 0.6;
        o.heading += Math.PI;
        told("Your toxin made it let go");
        continue;
      }
      if (h.caught >= ENGULF) {
        h.ended = "taken";
        h.by = s.kinds[o.kind]?.name ?? "a hunting cell";
        o.energy += w * DIGEST;
        o.full = w * 0.3;
        o.meals.push({ color: c.kind, age: 0 });
        s.eaten++;
        return;
      }
      continue;
    }
    if (d2 < SENSED * SENSED && o.full <= 0) {
      // (It has sensed the one held: it turns to it, and closes.)
      o.heading = Math.atan2(dy, dx);
      const d = Math.sqrt(d2) || 1,
        step = Math.min(d, LUNGE * o.speed * dt);
      o.x = wrap(o.x + (dx / d) * step, FIELD_W);
      o.y = placeY(s, o.y + (dy / d) * step);
    }
  }
  // (Pulled free, the grip loosens again.)
  if (!gripped) h.caught = Math.max(0, h.caught - dt * 0.6);
  if (c.energy <= 0) {
    h.ended = "starved";
    s.died++;
    return;
  }
  s.cells.push(c);
}

/**
 * The cell held divided, its daughters' traits as drawn and the one chosen: the hand goes on in the chosen, the others swim
 * off as cells of its line, what it gathered shared among them all (two halves, or three thirds).
 */
export function divideHeld(
  s: DropState,
  h: DropHand,
  daughters: readonly Traits[],
  chosen: number,
  speedOf: (t: Traits) => number,
): DropHand | null {
  const c = heldCell(s, h);
  if (!c || !daughters.length) return null;
  const share = c.energy / daughters.length,
    t = daughters[chosen] ?? daughters[0]!;
  s.cells.splice(s.cells.indexOf(c), 1);
  s.born += daughters.length;
  daughters.forEach((d, i) => {
    if (i === chosen) return;
    if (s.cells.length >= MOST - 1) return;
    const away = c.heading + Math.PI / 2 + i,
      o = born(s, kindFor(s, d), c, 0, 0);
    o.x = wrap(c.x - Math.cos(away) * c.size * 0.6, FIELD_W);
    o.y = placeY(s, c.y - Math.sin(away) * c.size * 0.6);
    o.size = d.size;
    o.speed = speedOf(d);
    o.energy = share;
    o.marked = true;
    o.heading = away;
    s.cells.push(o);
  });
  const next = holdDrop(s, t, speedOf(t), { x: c.x, y: c.y }, share),
    n = heldCell(s, next)!;
  n.generation = c.generation + 1;
  n.heading = c.heading;
  next.ate = h.ate;
  next.engulfed = h.engulfed;
  next.steered = h.steered;
  return next;
}

/**
 * A mate called by the cell held: the nearest of its own line about it, else the nearest of its kind of a size with it,
 * else one of its kind come from further off (at the edge of what it sees). Its id.
 */
function callMate(s: DropState, c: Cell, h: DropHand): number {
  let best: Cell | null = null,
    bd = Infinity;
  for (const o of s.cells) {
    if (
      o === c ||
      o.kind !== c.kind ||
      o.dividing > 0 ||
      o.size > c.size * 1.6 ||
      o.size < c.size * 0.6
    )
      continue;
    const d = Math.hypot(gap(c.x, o.x, FIELD_W), gapY(s, c.y, o.y)) - (o.marked ? 40 : 0);
    if (d < 70 && d < bd) [best, bd] = [o, d];
  }
  if (best) return best.id;
  const o = born(s, c.kind, null, wrap(c.x + 40, FIELD_W), c.y);
  o.size = c.size;
  o.speed = h.speed;
  o.energy = worth(c.size);
  o.marked = true;
  s.cells.push(o);
  return o.id;
}

/**
 * The drop as the eye sees it about the cell held: every cell and speck put across the drop's wrap as near the held one
 * as they truly are, so the eye can follow it round with nothing leaping from one side to the other (a soil's crumb wraps
 * down as well). For view/drop.ts roundDrop, which draws what it is given.
 */
export function aboutHeld(s: DropState, h: DropHand): DropState {
  const c = heldCell(s, h);
  if (!c) return s;
  const cx = c.x,
    cy = c.y,
    soil = s.habitat === "soil",
    x = (v: number) => FIELD_W / 2 + gap(cx, v, FIELD_W),
    y = (v: number) => (soil ? FIELD_H / 2 + gap(cy, v, FIELD_H) : v);
  return {
    ...s,
    cells: s.cells.map((o) => ({ ...o, x: x(o.x), y: y(o.y) })),
    // (Each speck near that an eater will reach first marked, to be drawn dim: the rest are the cell's to take.)
    motes: s.motes.map((m) => {
      const d = Math.hypot(gap(cx, m.x, FIELD_W), gap(cy, m.y, FIELD_H));
      return {
        ...m,
        x: x(m.x),
        y: y(m.y),
        taken: d < 60 && takenFirst(s, c, h.speed, m, d),
      };
    }),
    grain: s.grain ? { ...s.grain, x: x(s.grain.x), y: y(s.grain.y) } : null,
  };
}
