import type { LineStars } from "../host/line-story.ts";

export type Outpost = {
  sites: string[];
  ore: number;
  water: number;
  air: number;
  green: number;
  survey: number;
  landed: boolean;
  hull: number;
  rewarded?: boolean;
};
export function newPost(): Outpost {
  return {
    sites: Array(25).fill(""),
    ore: 2,
    water: 0,
    air: 0,
    green: 0,
    survey: 0,
    landed: false,
    hull: 0,
  };
}
const hulls = [
  { name: "Scout", thrust: 65, fuel: 65, drag: 0.8 },
  { name: "Freighter", thrust: 48, fuel: 95, drag: 1.3 },
  { name: "Glider", thrust: 53, fuel: 75, drag: 1.9 },
];
export const flight = () => ({ x: 45, y: 35, vx: 12, vy: 0, fuel: 100, done: "" });
export function fly(f: ReturnType<typeof flight>, h: number, dx: number, up: boolean, dt: number) {
  if (f.done) return;
  const spec = hulls[h]!,
    power = f.fuel > 0;
  f.vx += ((power ? dx * spec.thrust : 0) - f.vx * spec.drag) * dt;
  f.vy += (17 - (power && up ? spec.thrust : 0) - 0.24 * f.vy) * dt;
  if (power)
    f.fuel = Math.max(0, f.fuel - ((Math.abs(dx) * 6 + Number(up) * 12) * dt * 80) / spec.fuel);
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.x < 10 || f.x > 310) {
    f.x = Math.min(310, Math.max(10, f.x));
    f.vx *= -0.25;
  }
  if (f.y < 12) {
    f.y = 12;
    f.vy = Math.max(0, f.vy);
  }
  if (f.y >= 172)
    f.done =
      Math.abs(f.x - 220) > 36
        ? "Missed pad"
        : Math.abs(f.vx) > 22 || f.vy > 31
          ? "Hard landing"
          : "Landed";
}

export function develop(p: Outpost, i: number, tool: string, rich: boolean) {
  if (!p.landed || i < 0 || i >= 25 || !Number.isInteger(i)) return "Land first";
  const site = p.sites[i];
  if (!site) {
    p.sites[i] = rich ? "Vein" : "Ice";
    p.survey++;
    return rich ? "Mineral vein found" : "Ice deposit found";
  }
  if (site === "Vein" || site === "Ice") {
    if (site === "Vein") p.ore += 4;
    else p.water += 3;
    p.sites[i] = "Soil";
    return site === "Vein" ? "Mined 4 ore" : "Recovered 3 water";
  }
  if (site !== "Soil") return "This site already has a " + site;
  if (p.green && p.air && !p.rewarded && tool !== "Habitat")
    return "Build your first habitat before expanding";
  if (tool === "Air plant") {
    if (p.air && !p.rewarded) return "Build a grove next";
    if (p.ore < 2) return "Mine 2 ore first";
    p.ore -= 2;
    p.air++;
  } else if (tool === "Grove") {
    if (!p.air) return "Build an air plant first";
    if (p.water < 2) return "Recover 2 water first";
    p.water -= 2;
    p.green++;
  } else if (tool === "Habitat") {
    if (!p.green || !p.air) return "Grow a grove and build an air plant first";
    if (p.ore < 2 || p.water < 1) return "Need 2 ore and 1 water";
    p.ore -= 2;
    p.water--;
  } else return "Choose a building";
  p.sites[i] = tool;
  return tool + " built";
}

export function claimHabitat(p: Outpost) {
  if (p.rewarded || !p.sites.includes("Habitat")) return false;
  p.rewarded = true;
  return true;
}
export function outpost(
  sh: LineStars["ships"][number],
  p: Outpost,
  save: (reward: boolean) => void,
) {
  const box = document.createElement("details");
  box.className = "line-post";
  const title = document.createElement("summary");
  title.textContent = "Surface expedition · " + sh.words;
  const body = document.createElement("div");
  box.append(title, body);
  const button = (name: string, run: () => void) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = run;
    return b;
  };
  let tool = "Air plant",
    note = "",
    stop = () => {};
  function draw() {
    stop();
    body.replaceChildren();
    const status = document.createElement("p");
    status.setAttribute("aria-live", "polite");
    if (!p.landed) {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 400;
      const ctx = c.getContext("2d")!;
      ctx.scale(2, 2);
      const f = flight(),
        keys = new Set<string>();
      let running = false,
        frame = 0,
        last = 0;
      const row = document.createElement("div");
      row.className = "post-controls";
      const spec = hulls[p.hull]!;
      const start = button("Launch", () => {
        if (running) return;
        Object.assign(f, flight());
        running = true;
        last = performance.now();
        frame = requestAnimationFrame(tick);
      });
      const craft = button(spec.name + " ↻", () => {
        if (running) return;
        p.hull = (p.hull + 1) % 3;
        save(false);
        draw();
      });
      row.append(craft, start);
      for (const k of ["◀", "Thrust", "▶"]) {
        const b = button(k, () => {});
        b.onpointerdown = (e) => {
          e.preventDefault();
          b.setPointerCapture(e.pointerId);
          keys.add(k);
        };
        b.onlostpointercapture =
          b.onpointercancel =
          b.onpointerup =
            () => {
              keys.delete(k);
            };
        b.onkeydown = (e) => {
          if (e.key === " " || e.key === "Enter") keys.add(k);
        };
        b.onkeyup = () => keys.delete(k);
        b.onblur = () => keys.delete(k);
        row.append(b);
      }
      const paint = () => {
        const grad = ctx.createLinearGradient(0, 0, 0, 200);
        grad.addColorStop(0, "#070e2c");
        grad.addColorStop(1, "#805c99");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 320, 200);
        ctx.fillStyle = "#efe9ff";
        for (let j = 0; j < 50; j++) ctx.fillRect((j * 73) % 320, (j * j * 17) % 145, 1, 1);
        ctx.fillStyle = "#dc9b78";
        ctx.beginPath();
        ctx.arc(267, 47, 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#30254c";
        for (let x = 0; x < 320; x += 2)
          ctx.fillRect(x, 164 - 12 * Math.sin(x * 0.06) - 7 * Math.cos(x * 0.14), 2, 55);
        ctx.fillStyle = "#171630";
        ctx.fillRect(0, 182, 320, 18);
        ctx.fillStyle = "#6dffbf";
        ctx.fillRect(184, 180, 72, 4);
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.vx * 0.008);
        if (keys.has("Thrust") && f.fuel > 0) {
          ctx.fillStyle = "#ffb04d";
          ctx.fillRect(-2, 7, 4, 10);
        }
        ctx.fillStyle = ["#49dcff", "#ffc067", "#bd9cff"][p.hull]!;
        const span = [9, 12, 16][p.hull]!;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(span, 8);
        ctx.lineTo(-span, 8);
        ctx.fill();
        ctx.fillStyle = "white";
        ctx.fillRect(-3, -3, 6, 5);
        ctx.restore();
        ctx.fillStyle = "white";
        ctx.font = "bold 11px system-ui";
        ctx.fillText(
          "Fuel " +
            Math.ceil(f.fuel) +
            "   Drift " +
            Math.round(f.vx) +
            "   Descent " +
            Math.round(f.vy),
          8,
          16,
        );
      };
      function tick(t: number) {
        if (!box.isConnected || !box.open) {
          stop();
          return;
        }
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        fly(f, p.hull, Number(keys.has("▶")) - Number(keys.has("◀")), keys.has("Thrust"), dt);
        paint();
        if (!f.done) {
          frame = requestAnimationFrame(tick);
          return;
        }
        running = false;
        if (f.done === "Landed") {
          p.landed = true;
          save(false);
          draw();
        } else {
          status.textContent = f.done + " · retry with slower descent and less drift";
          start.textContent = "Retry";
        }
      }
      stop = () => {
        cancelAnimationFrame(frame);
        running = false;
        keys.clear();
      };
      status.textContent =
        "Hold ▶ toward the green pad and pulse Thrust to brake. Land below 31 descent and 22 drift. " +
        spec.name +
        " · thrust " +
        spec.thrust +
        " · fuel efficiency " +
        spec.fuel;
      body.append(
        status,
        c,
        row,
        button("Automatic landing", () => {
          p.landed = true;
          save(false);
          draw();
        }),
      );
      paint();
      return;
    }
    const grid = document.createElement("div");
    grid.className = "post-grid";
    const tools = document.createElement("div");
    tools.className = "post-controls";
    for (const name of ["Air plant", "Grove", "Habitat"]) {
      const b = button(name, () => {
        tool = name;
        draw();
      });
      b.setAttribute("aria-pressed", String(name === tool));
      tools.append(b);
    }
    const seed = Array.from(sh.star).reduce((v, c) => (v * 31 + c.charCodeAt(0)) >>> 0, 0);
    const icons: Record<string, string> = {
      "": "?",
      Ice: "🧊",
      Vein: "💎",
      Soil: "＋",
      "Air plant": "🌬️",
      Grove: "🌳",
      Habitat: "🏘️",
    };
    p.sites.forEach((site, i) => {
      const b = button(icons[site]!, () => {
        const before = JSON.stringify(p);
        note = develop(p, i, tool, (i * 7 + seed) % 11 < 6);
        const earned = claimHabitat(p);
        if (JSON.stringify(p) !== before) save(earned);
        draw();
        (grid.parentElement ?? body)
          .querySelectorAll<HTMLButtonElement>(".post-grid button")
          [i]?.focus({ preventScroll: true });
      });
      b.setAttribute("aria-label", "Site " + (i + 1) + " · " + (site || "Survey"));
      b.title = site || "Survey";
      grid.append(b);
    });
    status.textContent =
      "Surveyed " +
      p.survey +
      "/25 · ore " +
      p.ore +
      " · water " +
      p.water +
      " · air plants " +
      p.air +
      " · groves " +
      p.green +
      " · habitats " +
      p.sites.filter((s) => s === "Habitat").length;
    const hint = document.createElement("p");
    hint.textContent =
      (p.rewarded ? "Habitat established · spark earned. " : "First habitat earns a spark. ") +
      "Tap ? to survey, a deposit to extract, then ＋ to build. Air plant costs 2 ore, grove 2 water, habitat 2 ore and 1 water. Changes apply to this outpost only.";
    const msg = document.createElement("strong");
    msg.textContent = note;
    body.append(status, tools, grid, msg, hint);
  }
  box.ontoggle = () => {
    if (box.open) draw();
    else {
      stop();
      body.replaceChildren();
    }
  };
  return box;
}
