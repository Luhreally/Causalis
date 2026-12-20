type Point = { x: number; y: number };
type Fighter = Point & {
  ours: boolean;
  hp: number;
  max: number;
  cool: number;
  face: number;
  walk: number;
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
export type Raid = ReturnType<typeof muster>;
export function advance(r: Raid, dt: number) {
  if (r.end) return;
  r.t += dt;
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
  if (!r.loot && dist(lead, cache) < 19) {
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
    const foes = u.ours ? guards : friends;
    let target = foes.reduce((a, b) => (dist(u, b) < dist(u, a) ? b : a));
    const focus = r.units[r.focus];
    if (u.ours && focus && focus.hp > 0) target = focus;
    const d = dist(u, target);
    if (!u.ours && d < (r.plan === "steal" ? 51 : 123)) r.alarm = true;
    const attack = u.ours ? r.order === "attack" : r.alarm;
    let dest: Point = attack ? target : u.ours ? r.goal : u;
    if (u.ours && !attack && u !== lead) dest = lead;
    u.cool = Math.max(0, u.cool - dt);
    if (d < 22 && u.cool === 0) {
      target.hp = Math.max(
        0,
        target.hp - 19 * (u.max / 100) * (target.ours && r.order === "guard" ? 0.45 : 1),
      );
      u.cool = 0.78;
      u.face = Math.sign(target.x - u.x) || 1;
      r.alarm = true;
    }
    const gap = dist(u, dest);
    if (gap > (attack ? 17 : 3) && (!u.ours || r.order !== "guard")) {
      const step = Math.min(gap, (u.ours ? (r.loot ? 44 : r.plan === "steal" ? 65 : 52) : 32) * dt);
      u.x += (step * (dest.x - u.x)) / gap;
      u.y += (step * (dest.y - u.y)) / gap;
      u.face = dest.x < u.x ? -1 : 1;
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
export function battlefield(r: Raid, name: string, save: () => void, finish: () => void) {
  const box = document.createElement("div");
  box.className = "line-card";
  box.style.cssText =
    "width:min(96vw,490px);max-height:88dvh;overflow:auto;padding:12px;box-sizing:border-box";
  const title = document.createElement("strong"),
    note = document.createElement("div"),
    c = document.createElement("canvas"),
    row = document.createElement("div");
  title.textContent = "Raid · " + name;
  c.width = 640;
  c.height = 520;
  c.style.cssText =
    "display:block;width:100%;max-height:50dvh;touch-action:none;border-radius:12px;margin:6px auto";
  const g = c.getContext("2d")!;
  g.scale(2, 2);
  row.className = "line-card-row";
  box.append(title, c, note, row);
  let paused = true,
    last = 0,
    saved = r.t;
  function key(label: string, go: () => void) {
    const b = document.createElement("button");
    b.className = "line-card-other";
    b.style.cssText = "min-height:44px;padding:6px 11px";
    b.textContent = label;
    b.onclick = go;
    row.append(b);
    return b;
  }
  const play = key("Begin", () => {
    paused = !paused;
    play.textContent = paused ? "Resume" : "Pause";
    save();
  });
  function order(mode: string) {
    r.order = mode;
    r.focus = -1;
    if (mode === "move") r.goal = { ...(r.loot ? home : cache) };
  }
  key("Attack", () => order("attack"));
  key("Brace", () => order("guard"));
  const grab = key("Take food", () => order("move"));
  key("Withdraw", () => {
    r.end = "retreat";
    finish();
  });
  c.onpointerdown = (e) => {
    if (r.end) return;
    const b = c.getBoundingClientRect(),
      p = { x: (320 * (e.clientX - b.left)) / b.width, y: (260 * (e.clientY - b.top)) / b.height };
    r.focus = r.units.findIndex((u) => !u.ours && u.hp > 0 && dist(p, { x: u.x, y: u.y - 7 }) < 15);
    r.order = r.focus < 0 ? "move" : "attack";
    r.goal = p;
  };
  function oval(x: number, y: number, w: number, h: number, color: string) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, 7);
    g.fill();
  }
  function stroke(points: number[], color: string, width: number) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = "round";
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!);
    g.stroke();
  }
  function paint() {
    const bg = g.createLinearGradient(0, 0, 320, 260);
    bg.addColorStop(0, "#355f53");
    bg.addColorStop(0.65, "#879457");
    bg.addColorStop(1, "#bf8750");
    g.fillStyle = bg;
    g.fillRect(0, 0, 320, 260);
    stroke([0, 147, 104, 127, 188, 160, 320, 137], "#dbc08865", 43);
    for (let i = 0; i < 92; i++) oval((i * 73) % 320, (i * i * 11) % 260, 3, 1, "#2f48374d");
    for (let i = 0; i < 14; i++) {
      const x = (i * 39) % 204,
        y = i % 2 ? 243 : 34;
      oval(x, y, 13, 5, "#283d37");
      oval(x, y - 10, 14, 15, "#235343");
      oval(x - 3, y - 16, 10, 9, "#508055");
    }
    for (const [x, y] of [
      [269, 63],
      [290, 212],
      [215, 51],
    ] as const) {
      oval(x, y + 5, 24, 8, "#48332266");
      g.fillStyle = "#ba754b";
      g.fillRect(x - 17, y - 17, 34, 19);
      g.fillStyle = "#412639";
      g.fillRect(x - 5, y - 12, 10, 14);
      for (let j = -20; j <= 20; j += 3)
        stroke([x, y - 37, x + j, y - 16], j < 1 ? "#f4b860" : "#d58b41", 4);
    }
    oval(home.x, home.y, 26, 19, "#33e5deb0");
    g.font = "bold 11px sans-serif";
    g.fillStyle = "#fff";
    g.fillText("HOME", 15, 148);
    if (!r.loot) {
      oval(285, 143, 19, 17, "#ffdf7666");
      g.fillStyle = "#693d2b";
      g.fillRect(273, 132, 24, 21);
      g.fillStyle = "#e59b43";
      g.fillRect(275, 134, 20, 17);
      stroke([276, 136, 293, 149], "#ffe7a1", 3);
      stroke([293, 136, 276, 149], "#ffe7a1", 3);
    }
    if (r.order === "move") {
      g.strokeStyle = "#fff";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(r.goal.x, r.goal.y, 9, 0, 7);
      g.stroke();
    }
    for (const u of [...r.units].sort((a, b) => a.y - b.y)) {
      const col = u.ours ? "#4ef3eb" : "#ff704e";
      g.save();
      g.translate(u.x, u.y);
      g.scale(u.face, 1);
      oval(0, 0, 9, 3, "#261f344a");
      if (u.hp <= 0) {
        oval(0, -2, 7, 3, col);
        g.restore();
        continue;
      }
      if (r.units[r.focus] === u) oval(0, 0, 12, 5, "#ffe562");
      const foot = 3 * Math.sin(u.walk),
        hit = u.cool > 0.57;
      stroke([-4 - foot, 0, 0, -9, 4 + foot, 0], "#352b3d", 3);
      oval(0, -10, 5, 6, col);
      oval(0, -17, 5, 5, "#f8b887");
      oval(-1, -20, 6, 3, "#442d35");
      stroke([0, -17, 4, -17], "#422b2a", 1.5);
      stroke([2, -11, hit ? 18 : 9, hit ? -11 : -21], "#563124", 2);
      oval(hit ? 18 : 9, hit ? -11 : -21, 3, 2, hit ? "#fff391" : "#e2e9eb");
      if (r.order === "guard" && u.ours) oval(5, -10, 4, 7, "#234268");
      if (r.loot && u === r.units.find((v) => v.ours && v.hp > 0)) {
        g.fillStyle = "#ffd04b";
        g.fillRect(-10, -14, 8, 9);
      }
      g.fillStyle = "#402234";
      g.fillRect(-8, -27, 16, 3);
      g.fillStyle = col;
      g.fillRect(-8, -27, (16 * u.hp) / u.max, 3);
      g.restore();
    }
    const count = (ours: boolean) => r.units.filter((u) => u.ours === ours && u.hp > 0).length;
    g.fillStyle = "#071832cf";
    g.fillRect(0, 0, 320, 21);
    g.font = "bold 12px sans-serif";
    g.fillStyle = "#77fffa";
    g.fillText("You " + count(true), 10, 15);
    g.fillStyle = "#fff";
    g.fillText(r.loot ? "Bring food home" : r.alarm ? "Alarm raised" : "Undetected", 105, 15);
    g.fillStyle = "#ffb9ac";
    g.fillText("Guards " + count(false), 254, 15);
    grab.textContent = r.loot ? "Run home" : "Take food";
    const text =
      (paused
        ? "Paused"
        : r.order === "guard"
          ? "Braced"
          : r.order === "attack"
            ? "Attacking"
            : "Moving") +
      " · Tap ground to move or a guard to focus. Defeat the guards or bring the crate home.";
    if (note.textContent !== text) note.textContent = text;
  }
  function frame(now: number) {
    if (!box.isConnected || document.hidden) {
      last = now;
      if (box.isConnected) requestAnimationFrame(frame);
      return;
    }
    if (now - last < 32) {
      requestAnimationFrame(frame);
      return;
    }
    if (!paused) advance(r, Math.min(0.06, (now - last) / 1000));
    last = now;
    paint();
    if (r.end) {
      row.replaceChildren();
      note.textContent =
        r.end === "won" ? "Victory · Supplies secured" : "Your party was driven back";
      key("Return to camp", finish);
      save();
      return;
    }
    if (r.t - saved > 5) {
      save();
      saved = r.t;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return box;
}
