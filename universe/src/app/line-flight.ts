import type { LineStars } from "../host/line-story.ts";
export type Position = { x: number; y: number; z: number };
type Star = Position & { ref: string; spectral: string };
type SystemInfo = {
  taken: boolean;
  landing: number;
  planets: {
    kind: string;
    index: number;
    share: number;
    air: string;
    gravity: number;
    temperature: number;
    water: string;
  }[];
};
const origin = { x: 0, y: 0, z: 0 };
const range = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function flightDeck(
  st: LineStars,
  position: Position,
  query: <T>(star?: string) => Promise<T>,
  save: () => void,
  redirect: (ship: LineStars["ships"][number], ref: string) => Promise<boolean>,
) {
  const panel = document.createElement("details");
  panel.className = "line-post";
  panel.dataset.chart = "yes";
  const head = document.createElement("summary");
  head.textContent = "Free flight · Scout and redirect ships";
  const c = document.createElement("canvas"),
    read = document.createElement("div"),
    info = document.createElement("div"),
    controls = document.createElement("div");
  c.width = 640;
  c.height = 500;
  c.style.touchAction = "none";
  const g = c.getContext("2d")!;
  g.scale(2, 2);
  const hint = document.createElement("p");
  hint.textContent =
    "Tap a star to inspect it, or empty space to steer. Drag for continuous thrust. Your scout flies independently of the colony ships and world clock.";
  panel.append(head, c, read, controls, info, hint);
  let stars: Star[] = [],
    zoom = 4,
    radius = 1,
    selected: Star | null = null,
    target: Position | null = null,
    last = 0,
    anim = 0,
    drag: Position | null = null,
    down: Position | null = null,
    loading = false,
    angle = 0;
  const scale = () => (106 * zoom) / radius;
  function key(box: HTMLElement, label: string, click: () => void) {
    const b = document.createElement("button");
    b.className = "line-card-other";
    b.textContent = label;
    b.onclick = click;
    box.append(b);
    return b;
  }

  let system: SystemInfo | null = null,
    orbit = false,
    planet = 0;
  const orbitKey = key(controls, "Orbit", () => {
    if (!system || !selected) return;
    if (orbit) {
      orbit = false;
      paint();
    } else if (range(position, selected) < 0.01) {
      orbit = true;
      paint();
    } else fly(selected);
  });
  orbitKey.hidden = true;
  function orbitalView(sys: SystemInfo) {
    const sun = g.createRadialGradient(14, 126, 10, 14, 126, 120);
    sun.addColorStop(0, "#fff7ad");
    sun.addColorStop(0.24, "#ff9e45");
    sun.addColorStop(0.31, "#ff7c3540");
    sun.addColorStop(1, "#ff7c3500");
    g.fillStyle = sun;
    g.fillRect(0, 0, 320, 250);
    const n = sys.planets.length;
    g.fillStyle = "#eefaff";
    g.font = "bold 13px sans-serif";
    g.fillText((selected?.spectral ?? "") + " system · " + n + " worlds", 12, 21);
    sys.planets.forEach((p, i) => {
      const r = 55 + (240 * (i + 0.5)) / n;
      g.beginPath();
      g.ellipse(12, 126, r, r * 0.68, 0, 0, 7);
      g.strokeStyle = i === planet ? "#80fff5" : "#7fa3c34a";
      g.lineWidth = 1;
      g.stroke();
      const x = 12 + r,
        y = 126;
      const size = Math.min(17, 93 / n) * (p.kind.includes("giant") ? 1.3 : 0.9);
      const ball = g.createRadialGradient(x - size * 0.6, y - size * 0.35, 1, x, y, size * 1.2);
      ball.addColorStop(0, "#faffdf");
      ball.addColorStop(
        0.5,
        p.share > 0.2
          ? "#57cb88"
          : p.water === "seas"
            ? "#449cef"
            : p.temperature < 0
              ? "#a8c8ea"
              : "#d4865b",
      );
      ball.addColorStop(1, "#070c23");
      g.fillStyle = ball;
      g.beginPath();
      g.arc(x, y, size, 0, 7);
      g.fill();
      g.fillStyle = i === planet ? "#81ffcf" : "#fff";
      g.fillText(String(p.index + 1), x - 4, 155);
    });
    const p = sys.planets[planet];
    if (p) {
      g.fillStyle = "#0a182deb";
      g.fillRect(7, 188, 306, 54);
      g.fillStyle = "#9affe9";
      g.fillText(
        "World " +
          (p.index + 1) +
          " · " +
          p.kind +
          (sys.landing === p.index ? " · Colony site" : ""),
        16,
        208,
      );
      g.fillStyle = "#fff";
      g.fillText(
        Math.round(p.temperature) +
          " °C · " +
          p.gravity.toFixed(1) +
          " g · " +
          p.water +
          " · " +
          p.air,
        16,
        228,
      );
    }
    read.textContent = "In orbit · Tap a world to scan it";
  }
  function paint() {
    const k = scale();
    g.fillStyle = "#070e25";
    g.fillRect(0, 0, 320, 250);
    const nebula = g.createRadialGradient(135, 123, 4, 135, 123, 185);
    nebula.addColorStop(0, "#16405a");
    nebula.addColorStop(1, "#38245200");
    g.fillStyle = nebula;
    g.fillRect(0, 0, 320, 250);
    for (let i = 1; i < 120; i++) {
      g.fillStyle = "#ccddff70";
      g.fillRect(
        (((i * 151 - position.x * 2) % 320) + 320) % 320,
        (((i * i * 7 - position.y * 2) % 250) + 250) % 250,
        0.9,
        0.9,
      );
    }
    orbitKey.textContent = orbit ? "Star chart" : "Orbit";
    if (orbit && system) {
      orbitalView(system);
      return;
    }
    function mark(p: Position, color: string, size: number) {
      const x = 160 + (p.x - position.x) * k,
        y = 125 + (p.y - position.y) * k;
      if (x < -10 || x > 330 || y < -10 || y > 260) return;
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, size, 0, 7);
      g.fill();
    }
    mark(origin, "#ffe38c", 5);
    for (const s of stars) {
      const color = /^[OBFA]/.test(s.spectral)
        ? "#91dcff"
        : /^M/.test(s.spectral)
          ? "#ff886b"
          : "#fff1bd";
      const depth = Math.abs(s.z - position.z) / radius;
      const size = Math.max(0.56, Math.min(1.95, zoom * 0.45) - depth * 1.55);
      if (size > 1.2) mark(s, color + "29", size * 2.5);
      mark(s, depth > 0.5 ? color + "85" : color, size);
    }
    if (selected) mark(selected, "#68ffe97a", 10);
    if (target) {
      g.strokeStyle = "#7affde";
      g.setLineDash([4, 4]);
      g.beginPath();
      g.moveTo(160, 125);
      g.lineTo(160 + (target.x - position.x) * k, 125 + (target.y - position.y) * k);
      g.stroke();
      g.setLineDash([]);
    }
    g.save();
    g.translate(160, 125);
    g.rotate(angle);
    g.fillStyle = "#82bdff";
    g.beginPath();
    g.moveTo(-9, -10);
    g.lineTo(3, 0);
    g.lineTo(-9, 10);
    g.lineTo(-5, 0);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(14, 0);
    g.lineTo(-7, 7);
    g.lineTo(-3, 0);
    g.lineTo(-7, -7);
    g.fill();
    g.fillStyle = "#239bba";
    g.beginPath();
    g.ellipse(3, 0, 4, 2, 0, 0, 7);
    g.fill();
    if (target || drag) {
      g.fillStyle = "#58fff2";
      g.beginPath();
      g.moveTo(-6, -3);
      g.lineTo(-16, 0);
      g.lineTo(-6, 3);
      g.fill();
    }
    g.restore();
    g.fillStyle = "#a7e9ff";
    g.font = "12px sans-serif";
    g.fillText((106 / k).toFixed(1) + " ly · " + stars.length + " stars", 10, 18);
    read.textContent =
      "Scout · " +
      [position.x, position.y, position.z].map((x) => x.toFixed(1)).join(" / ") +
      " ly" +
      (target ? " · " + range(position, target).toFixed(1) + " to go" : "");
  }
  function frame(now: number) {
    anim = 0;
    if (!panel.isConnected || !panel.open) return;
    const dt = Math.min(0.055, (now - last) / 1000);
    last = now;
    if (target || drag) {
      const to = target ?? { x: position.x + drag!.x, y: position.y + drag!.y, z: position.z },
        d = range(position, to),
        f = Math.min(1, (radius * 0.43 * pace * dt) / (drag ? zoom : 1) / Math.max(d, 0.00001));
      angle = Math.atan2(to.y - position.y, to.x - position.x);
      for (const axis of ["x", "y", "z"] as const)
        position[axis] += (to[axis] - position[axis]) * f;
      if (target && f === 1) {
        orbit = target === selected && !!system;
        target = null;
        save();
      }
    }
    paint();
    if (target || drag) anim = requestAnimationFrame(frame);
  }
  function fly(p: Position) {
    orbit = false;
    target = p;
    drag = null;
    if (!anim) anim = requestAnimationFrame(frame);
  }
  async function inspect(s: Star) {
    orbit = false;
    system = null;
    orbitKey.hidden = true;
    selected = s;
    paint();
    info.replaceChildren();
    key(info, "Fly to " + s.spectral + " · " + range(position, s).toFixed(1) + " ly", () => fly(s));
    const sys = await query<SystemInfo>(s.ref).catch(() => null);
    if (selected !== s) return;
    if (!sys) {
      info.append(" Chart unavailable");
      return;
    }
    system = sys;
    if (range(position, s) < 0.01) {
      orbit = true;
      paint();
    }
    orbitKey.hidden = false;
    planet = Math.max(
      0,
      sys.planets.findIndex((p) => p.index === sys.landing),
    );
    const label = document.createElement("p");
    label.textContent = sys.taken
      ? "Occupied system"
      : sys.landing < 0
        ? "No viable colony site"
        : "Colony site · world " + (sys.landing + 1);
    info.append(label);
    if (!sys.taken && sys.landing >= 0)
      for (const ship of st.ships.filter((x) => !x.far && !x.arrived)) {
        const b = key(info, "Divert " + ship.people + " aboard · " + ship.words, async () => {
          b.disabled = true;
          if (!(await redirect(ship, s.ref))) {
            b.disabled = false;
            label.textContent = "Course unavailable. Reopen Its stars.";
          }
        });
      }
    for (const p of sys.planets) {
      const row = document.createElement("p");
      row.textContent =
        p.index +
        1 +
        " · " +
        p.kind +
        " · " +
        p.gravity.toFixed(1) +
        " g · " +
        Math.round(p.temperature) +
        " °C · " +
        p.water +
        " · " +
        p.air +
        (p.share ? " · " + Math.round(p.share * 100) + "% terraformed" : "");
      info.append(row);
    }
  }
  function point(e: PointerEvent) {
    const b = c.getBoundingClientRect();
    return {
      x: ((320 * (e.clientX - b.left)) / b.width - 160) / scale(),
      y: ((250 * (e.clientY - b.top)) / b.height - 125) / scale(),
      z: 0,
    };
  }
  c.onpointerdown = (e) => {
    if (down) return;
    c.setPointerCapture(e.pointerId);
    down = point(e);
  };
  c.onpointermove = (e) => {
    if (!down || !c.hasPointerCapture(e.pointerId)) return;
    const p = point(e);
    if (orbit) return;
    if (range(down, p) * scale() > 6 || drag) {
      drag = p;
      target = null;
      if (!anim) anim = requestAnimationFrame(frame);
    }
  };
  c.onpointerup = (e) => {
    if (!down || !c.hasPointerCapture(e.pointerId)) return;
    down = null;
    if (orbit && system) {
      const x =
        ((e.clientX - c.getBoundingClientRect().left) * 320) / c.getBoundingClientRect().width;
      planet = Math.min(
        system.planets.length - 1,
        Math.max(0, Math.floor(((x - 67) * system.planets.length) / 240)),
      );
      paint();
      return;
    }
    if (drag) {
      drag = null;
      save();
      return;
    }
    const p = point(e);
    p.x += position.x;
    p.y += position.y;
    p.z = position.z;
    let best: Star | null = null,
      d = 11;
    for (const s of stars) {
      const v = Math.hypot(p.x - s.x, p.y - s.y) * scale() + (Math.abs(p.z - s.z) / radius) * 3;
      if (v < d) {
        best = s;
        d = v;
      }
    }
    if (best) void inspect(best);
    else fly(p);
  };
  c.onpointercancel = () => {
    down = drag = null;
    save();
  };
  key(controls, "−", () => {
    orbit = false;
    zoom = Math.max(0.33, zoom / 2);
    paint();
  });
  key(controls, "+", () => {
    orbit = false;
    zoom = Math.min(64, zoom * 2);
    paint();
  });
  key(controls, "Home", () => fly(origin));
  key(controls, "Stop", () => {
    target = drag = null;
    save();
    paint();
  });
  for (const dir of [-1, 1])
    key(controls, dir < 0 ? "Dive" : "Climb", () =>
      fly({ ...position, z: position.z + (dir * radius * 0.25) / zoom }),
    );
  key(controls, "Home", () => fly({ ...origin }));
  key(controls, "Stop", () => {
    drag = target = down = null;
    save();
    paint();
  });
  let pace = 1;
  const speed = key(controls, "1× speed", () => {
    pace = pace === 1 ? 3 : pace === 3 ? 0.35 : 1;
    speed.textContent = pace + "× speed";
  });
  key(controls, "Next star", () => {
    if (stars.length)
      void inspect(stars[(stars.findIndex((x) => x === selected) + 1) % stars.length]!);
  });
  panel.ontoggle = async () => {
    if (!panel.open) {
      drag = target = down = null;
      save();
      return;
    }
    if (!stars.length && !loading) {
      loading = true;
      read.textContent = "Charting the sky…";
      try {
        stars = await query<Star[]>();
        for (const s of stars) radius = Math.max(radius, range(origin, s));
      } catch {
        read.textContent = "Chart unavailable. Reopen to retry.";
        return;
      } finally {
        loading = false;
      }
    }
    paint();
  };
  panel.open = true;
  return panel;
}
