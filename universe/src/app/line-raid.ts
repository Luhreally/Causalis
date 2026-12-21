import {
  MEADOW_W,
  MEADOW_H,
  type BandState,
  type MeadowState,
  type BandPerson,
} from "../view/index.ts";
type Point = { x: number; y: number };
type Fighter = Point & {
  ours: boolean;
  hp: number;
  max: number;
  cool: number;
  face: number;
  walk: number;
  aim?: number;
  moving?: boolean;
};
export type Plan = "flank" | "rush" | "steal";
const cache = { x: 285, y: 143 },
  home = { x: 32, y: 145 };
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function muster(id: string, plan: Plan, ours: number, theirs: number, power: number) {
  const team = (count: number, friend: boolean): Fighter[] => {
    const n = Math.min(count, 8),
      hp = ((100 * count) / n) * (friend ? power : 1);
    return Array.from({ length: n }, (_, i) => ({
      ours: friend,
      hp,
      max: hp,
      x: friend ? (plan === "flank" ? 157 : 34) + (i % 2) * 13 : 220 + (i % 2) * 24,
      y: friend && plan === "flank" ? 49 + i * 7 : 88 + ((i + 0.5) * 112) / n,
      cool: i * 0.05,
      face: friend ? 1 : -1,
      walk: 0,
    }));
  };
  return {
    id,
    plan,
    units: [...team(ours, true), ...team(theirs, false)],
    goal: { ...cache },
    focus: -1,
    order: plan === "rush" ? "attack" : "move",
    loot: false,
    alarm: false,
    t: 0,
    end: "",
  };
}
export type Raid = ReturnType<typeof muster> & {
  defending?: boolean;
  returned?: boolean;
  march?: { path: Ground[]; distance: number; length: number; back?: string; scout?: boolean };

  site?: { x: number; z: number; dx: number; dz: number };
};
export function advance(r: Raid, dt: number) {
  if (r.end) return;
  r.t += dt;
  if (r.march) {
    const m = r.march;
    m.distance = Math.min(m.length, m.distance + dt * 10);
    if (m.distance >= m.length) {
      if (m.back) {
        r.end = m.back;
        r.returned = true;
      }
      if (!m.scout) delete r.march;
    }
    return;
  }
  const alive = r.units.filter((u) => u.hp > 0),
    friends = alive.filter((u) => u.ours),
    guards = alive.filter((u) => !u.ours);
  if (!friends.length) {
    r.end = "defeat";
    return;
  }
  if (!guards.length) {
    r.end = "won";
    return;
  }
  const lead = friends[0]!;
  if (r.defending) {
    if (guards.some((g) => dist(g, home) < 13)) {
      r.end = "defeat";
      return;
    }
    if (r.t >= 22) {
      r.end = "won";
      return;
    }
  }
  if (!r.defending && !r.loot && dist(lead, cache) < 19) {
    r.loot = true;
    r.order = "move";
    r.goal = { ...home };
    r.alarm = true;
  }
  if (r.loot && dist(lead, home) < 28) {
    r.end = "won";
    return;
  }
  for (const u of alive) {
    if (u.hp <= 0) continue;
    u.moving = false;
    const foes = u.ours ? guards : friends;
    let target = foes.reduce((a, b) => (dist(u, b) < dist(u, a) ? b : a));
    const focus = r.units[r.focus];
    if (u.ours && focus && focus.hp > 0) target = focus;
    const d = dist(u, target);
    if (!u.ours && d < (r.plan === "steal" ? 51 : 123)) r.alarm = true;
    const attack = u.ours ? r.order === "attack" : r.alarm;
    let dest: Point = attack ? target : u.ours ? r.goal : u;
    if (u.ours && !attack && u !== lead) dest = lead;
    if (r.defending && !u.ours && d > 25) dest = home;
    u.cool = Math.max(0, u.cool - dt);
    const inReach = d < (u.ours && r.order === "guard" ? 29 : 22);
    if (inReach && u.cool === 0) {
      target.hp = Math.max(
        0,
        target.hp - 19 * (u.max / 100) * (target.ours && r.order === "guard" ? 0.45 : 1),
      );
      u.cool = 0.78;
      u.face = Math.sign(target.x - u.x) || 1;
      r.alarm = true;
    }
    const gap = dist(u, dest);
    const facing = inReach ? target : dest;
    if (dist(u, facing) > 1) u.aim = Math.atan2(facing.y - u.y, facing.x - u.x);
    if (gap > (attack ? 17 : 3) && (!u.ours || r.order !== "guard")) {
      const step = Math.min(gap, (u.ours ? (r.loot ? 44 : r.plan === "steal" ? 65 : 52) : 32) * dt);
      u.x += (step * (dest.x - u.x)) / gap;
      u.y += (step * (dest.y - u.y)) / gap;
      u.face = dest.x < u.x ? -1 : 1;
      u.moving = true;
      u.walk += step * 0.27;
    }
    for (const v of alive) {
      if (u === v) continue;
      const g = dist(u, v);
      if (g < 13 && g > 0) {
        const push = ((13 - g) * Math.min(0.45, dt * 9)) / g;
        u.x += (u.x - v.x) * push;
        u.y += (u.y - v.y) * push;
      }
    }
    u.x = Math.max(10, Math.min(310, u.x));
    u.y = Math.max(31, Math.min(248, u.y));
  }
}

// Saved raid coordinates are local to the approach. Keep old battles playable, including their current orders.
export function siteFor(b: BandState, m: MeadowState) {
  let best = -Infinity,
    site = { x: b.camp.x, z: b.camp.z, dx: 0, dz: -1 };
  for (let i = 0; i < 16; i++) {
    const dx = Math.sin((i * Math.PI) / 8),
      dz = Math.cos((i * Math.PI) / 8);
    let score = 10 * Math.abs(dz) - dz;
    for (const forward of [3, 14, 25, 37])
      for (const side of [-12, 0, 12]) {
        const x = b.camp.x + dx * forward - dz * side,
          z = b.camp.z + dz * forward + dx * side;
        score -= 50 * Math.max(0, Math.abs(x) - MEADOW_W / 2 + 1, Math.abs(z) - MEADOW_H / 2 + 1);
        if (m.pond)
          score -= 20 * Math.max(0, m.pond.r + 6 - Math.hypot(x - m.pond.x, z - m.pond.z));
        if (forward >= 25)
          for (const tree of m.shrubs) if (Math.hypot(tree.x - x, tree.z - z) < 5) score -= 0.4;
      }
    if (score > best) {
      best = score;
      site = { x: b.camp.x, z: b.camp.z, dx, dz };
    }
  }
  return site;
}
export function onGround(site: NonNullable<Raid["site"]>, p: Point) {
  const along = 7 + (p.x - home.x) * 0.11,
    side = (p.y - home.y) * 0.11;
  return {
    x: site.x + site.dx * along - site.dz * side,
    z: site.z + site.dz * along + site.dx * side,
  };
}
export function direct(r: Raid, at: { x: number; z: number }) {
  if (r.march) return;
  const s = r.site!;
  const dx = at.x - s.x,
    dz = at.z - s.z;
  const p = {
    x: Math.max(10, Math.min(310, home.x + (dx * s.dx + dz * s.dz - 7) / 0.11)),
    y: Math.max(31, Math.min(248, home.y + (dz * s.dx - dx * s.dz) / 0.11)),
  };
  r.focus = -1;
  let nearest = 19;
  for (const [i, u] of r.units.entries()) {
    if (!u.ours && u.hp > 0 && dist(p, u) < nearest) {
      nearest = dist(p, u);
      r.focus = i;
    }
  }
  r.goal = p;
  r.order = r.focus >= 0 ? "attack" : "move";
}
export function commandRaid(r: Raid, slot: number) {
  if (r.march?.back) return;
  if (r.march && slot === 3) {
    const m = r.march;
    m.path.reverse();
    m.distance = m.length - m.distance;
    m.back = "cancel";
    m.scout = false;
    return;
  }
  if (r.march?.scout) {
    if (metresLeft(r) > 0) return;
    delete r.march;
  }
  r.focus = -1;
  r.order = slot === 0 ? "attack" : slot === 1 ? "guard" : "move";
  if (slot === 2) r.goal = { ...(r.loot || r.defending ? home : cache) };
  if (slot === 3) r.end = "retreat";
}
export function raidScene(r: Raid, b: BandState, party: number[]) {
  const site = r.site!,
    point = (p: Point) => onGround(site, p),
    leader = r.units.find((u) => u.ours && u.hp > 0);
  const fighters = r.units.map((u, i) => ({
    ...(r.march && u.ours ? marching(r, i) : point(u)),
    ours: u.ours,
    life: u.hp / u.max,
    focus: r.focus === i,
    hit: u.cool > 0.59,
  }));
  // Render a temporary pose of the band. Its people, work and expedition records stay intact for saving.
  const adults = b.people.filter((p) => p.kin === "grown" && !p.order && !party.includes(p.id));
  const people: BandPerson[] = [];
  for (const [i, u] of r.units.entries()) {
    if (u.hp <= 0) continue;
    const base = adults[i] ?? adults[0] ?? b.people[0]!;
    const a = u.aim ?? (u.ours ? 0 : Math.PI),
      thrust = Math.max(0, (u.cool - 0.59) / 0.19) * 0.36;
    const heading = r.march && u.ours ? marching(r, i).heading : Math.atan2(site.dx, site.dz) - a,
      at = fighters[i]!;
    people.push({
      ...base,
      id: u.ours ? base.id : -100 - i,
      kin: "grown",
      hunter: true,
      doing: u.cool > 0.48 ? "chasing" : "stalking",
      speed: r.march && u.ours ? (metresLeft(r) ? 3 : 0) : u.moving ? 3 : 0,
      phase: r.march && u.ours ? r.march.distance + i : u.walk,
      heading,
      x: at.x + Math.sin(heading) * thrust,
      z: at.z + Math.cos(heading) * thrust,
      carrying: r.loot && u === leader ? "food" : null,
      making: null,
    });
  }
  people.push(...b.people.filter((p) => !adults.includes(p)).slice(0, 32 - people.length));
  const marks = {
    fighters,
    home: point(home),
    cache: point(r.defending ? home : cache),
    loot: r.loot,
    goal: r.order === "move" ? point(r.goal) : null,
    huts: r.defending ? [] : tents(site),
    carrier: r.loot && leader ? point(leader) : null,
  };
  return {
    band: { ...b, people },
    marks,
    centre: r.march ? marchCamera(r) : point({ x: 156, y: 139 }),
  };
}

type Ground = { x: number; z: number };
export type Settlement = {
  site: NonNullable<Raid["site"]>;
  food: number;
  guards: number;
  day: number;
};
export function settlement(
  b: BandState,
  m: MeadowState,
  others: Settlement[],
  size: number,
): Settlement {
  let best = -Infinity,
    site = siteFor(b, m);
  for (let x = -54; x <= 54; x += 9)
    for (let z = -30; z <= 30; z += 10) {
      const d = Math.hypot(x - b.camp.x, z - b.camp.z);
      const near = Math.min(
        60,
        ...others.map((o) => {
          const p = onGround(o.site, cache);
          return Math.hypot(x - p.x, z - p.z);
        }),
      );
      const water = m.pond ? Math.hypot(x - m.pond.x, z - m.pond.z) - m.pond.r : 100;
      const score =
        Math.min(40, near) -
        Math.abs(52 - d) * 0.35 -
        10 * Math.max(0, 38 - d, 30 - near, 14 - water);
      if (score <= best) continue;
      const angle = Math.atan2(z - b.camp.z, x - b.camp.x);
      for (const offset of [0, 0.55, -0.55, 1, -1]) {
        const dx = Math.cos(angle + offset),
          dz = Math.sin(angle + offset);
        const s = { dx, dz, x: x - dx * 34.83 - dz * 0.22, z: z - dz * 34.83 + dx * 0.22 };
        if (
          [0, 8, 17, 26, 34].some(
            (t) =>
              Math.abs(s.x + t * dx) > 58 ||
              Math.abs(s.z + t * dz) > 34 ||
              (m.pond &&
                Math.hypot(s.x + t * dx - m.pond.x, s.z + t * dz - m.pond.z) < m.pond.r + 6),
          )
        )
          continue;
        best = score;
        site = s;
        break;
      }
    }
  return {
    site,
    food: Math.min(4, Math.max(1, size * 0.3)),
    guards: Math.max(1, Math.round(size * 0.6)),
    day: b.day,
  };
}
export function resolveCamp(c: Settlement, r: Raid) {
  const taken = !r.defending && r.end === "won" ? c.food * (r.plan === "steal" ? 0.5 : 1) : 0;
  c.food = Math.max(0, c.food - taken);
  const guards = r.units.filter((u) => !u.ours);
  c.guards = Math.max(
    1,
    Math.round((c.guards * guards.filter((u) => u.hp > 0).length) / Math.max(1, guards.length)),
  );
  return taken;
}
export function recoverCamp(c: Settlement, size: number, day: number) {
  const days = Math.max(0, day - c.day);
  c.food = Math.min(Math.min(4, Math.max(1, size * 0.3)), c.food + days * 0.5);
  c.guards = Math.min(Math.max(1, Math.round(size * 0.6)), c.guards + days);
  c.day = day;
}
export function campCentre(c: Settlement) {
  return onGround(c.site, cache);
}
export function tents(site: NonNullable<Raid["site"]>) {
  return [
    { x: 279, y: 61 },
    { x: 295, y: 210 },
    { x: 246, y: 42 },
  ].map((p) => onGround(site, p));
}
export function depart(
  r: Raid,
  base: Ground,
  pond: MeadowState["pond"],
  back?: string,
  scout = false,
) {
  const end = onGround(r.site!, back ? (r.units.find((u) => u.ours && u.hp > 0) ?? home) : home),
    path = [{ x: base.x, z: base.z }, end];
  if (pond) {
    const dx = end.x - base.x,
      dz = end.z - base.z,
      d = Math.hypot(dx, dz) || 1;
    const along = ((pond.x - base.x) * dx + (pond.z - base.z) * dz) / d;
    const side = ((pond.z - base.z) * dx - (pond.x - base.x) * dz) / d;
    if (along > 0 && along < d && Math.abs(side) < pond.r + 4) {
      const off = (side > 0 ? -1 : 1) * (pond.r + 6);
      for (const t of [-1, 1])
        path.splice(path.length - 1, 0, {
          x: Math.min(66, Math.max(-66, pond.x + (t * dx * (pond.r + 3) - dz * off) / d)),
          z: Math.min(41, Math.max(-41, pond.z + (t * dz * (pond.r + 3) + dx * off) / d)),
        });
    }
  }
  if (back) {
    path.reverse();
    r.loot = back === "won";
  }
  const length = path
    .slice(1)
    .reduce((n, p, i) => n + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z), 0);
  r.march = { path, length, distance: 0, back, scout };
  r.end = "";
}
export function metresLeft(r: Raid) {
  return r.march ? Math.ceil(r.march.length - r.march.distance) : 0;
}
function marching(r: Raid, i: number) {
  const m = r.march!;
  let distance = m.distance;
  for (let j = 1; ; j++) {
    const a = m.path[j - 1]!,
      b = m.path[j]!,
      dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz);
    if (distance <= len || j === m.path.length - 1) {
      const heading = Math.atan2(dx, dz),
        side = ((i % 3) - 1) * 1.9,
        forward = distance - Math.floor(i / 3) * 1.8;
      return {
        x: a.x + Math.sin(heading) * forward + Math.cos(heading) * side,
        z: a.z + Math.cos(heading) * forward - Math.sin(heading) * side,
        heading,
      };
    }
    distance -= len;
  }
}
function marchCamera(r: Raid) {
  const p = marching(r, 1),
    target = onGround(r.site!, { x: 156, y: 139 }),
    ease = r.march!.back ? 0 : Math.max(0, 1 - (r.march!.length - r.march!.distance) / 16);
  return { x: p.x + (target.x - p.x) * ease, z: p.z + (target.z - p.z) * ease };
}
