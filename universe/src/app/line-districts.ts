import type { Council, CouncilKind } from "./line-realm.ts";
import { el } from "../ui/index.ts";

// Illustrated capital. Districts are handles for the current year's real council orders.
export function districts(
  c: Council,
  year: number,
  available: boolean,
  order: (text: string, i: number | "pass", can: boolean) => HTMLElement,
) {
  const box = el("div", "line-capital"),
    map = el("div", "line-districts"),
    canvas = document.createElement("canvas"),
    tray = el("div", "line-edict");
  canvas.width = 800;
  canvas.height = 560;
  const g = canvas.getContext("2d")!;
  g.scale(2, 2);
  const palette = ["#c46246", "#9568ad", "#228d83", "#4e729b", "#ce9149"];
  const sites: [CouncilKind, string, number, number][] = [
    ["build", "Works", 78, 93],
    ["law", "Hall", 202, 157],
    ["court", "Embassy", 306, 77],
    ["fight", "Barracks", 71, 216],
    ["peace", "Treaty", 330, 215],
  ];
  let current: CouncilKind = "build",
    index = 0;
  const ground = document.createElement("canvas");
  ground.width = 800;
  ground.height = 560;
  function oval(x: number, y: number, w: number, h: number, col: string) {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, 7);
    g.fill();
  }
  function path(points: number[], width: number, col: string) {
    g.strokeStyle = col;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = width;
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i]!, points[i + 1]!);
    g.stroke();
  }
  function house(x: number, y: number, r: number, col: string) {
    oval(x + 2, y + 2, r * 1.3, r * 0.49, "#29403765");
    g.fillStyle = "#ffe6ac";
    g.fillRect(x - r, y - r * 1.4, 2 * r, r * 1.4);
    g.fillStyle = "#b78c6f";
    g.fillRect(x + r * 0.4, y - r * 1.4, r * 0.6, r * 1.4);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - r * 1.23, y - r);
    g.lineTo(x, y - 2.3 * r);
    g.lineTo(x + r * 1.23, y - r);
    g.fill();
    path([x - r * 1.15, y - r, x, y - 2.3 * r], 0.12 * r, "#ffd68e");
    g.fillStyle = "#3e3850";
    g.fillRect(x - 0.4 * r, y - 0.68 * r, 0.46 * r, 0.68 * r);
  }
  const land = g.createLinearGradient(0, 0, 0, 280);
  land.addColorStop(0, "#406958");
  land.addColorStop(1, "#c8c369");
  g.fillStyle = land;
  g.fillRect(0, 0, 400, 280);
  for (let i = 0; i < 110; i++) {
    const x = (i * 197) % 400,
      y = (i * i * 17) % 278;
    oval(x, y, 7, 3, "#29473855");
    oval(x, y - 5, 5, 8, "#36674c");
    oval(x - 1, y - 8, 4, 5, "#77a64d");
  }
  const river = [123, -10, 155, 55, 137, 129, 187, 187, 277, 230, 244, 300];
  path(river, 39, "#dcd393");
  path(river, 31, "#3288a3");
  path(river, 20, "#56c2bf");
  for (const [, , x, y] of sites) {
    path([x, y, 202, 157], 12, "#946e54");
    path([x, y, 202, 157], 8, "#edca8d");
    oval(x, y, 52, 24, "#b3a567");
    oval(x, y, 44, 20, "#dac088");
  }
  const count = Math.min(65, Math.max(9, Math.floor(Math.log2(c.tally.people + 1) * 3)));
  for (let i = 0; i < count; i++) {
    const x = 15 + ((i * 83) % 365),
      y = 39 + ((i * 53) % 226);
    if (
      sites.every(([, , a, b]) => Math.hypot(a - x, b - y) > 50) &&
      Math.abs(x - (y < 130 ? 139 : 139 + (y - 130) * 1.1)) > 28
    )
      house(x, y, 4 + (i % 4), "#96534a");
  }
  sites.forEach(([, , x, y], i) => {
    const col = palette[i]!;
    house(x - 22, y, 10, col);
    house(x + 21, y - 4, 12, col);
    house(x, y + 7, i === 1 ? 23 : 17, col);
    path([x, y - 27, x, y - 54], 2, "#563f3b");
    path([x + 2, y - 51, x + 13, y - 50], 6, col);
  });
  ground.getContext("2d")!.drawImage(canvas, 0, 0);
  let last = 0;
  function draw(t: number) {
    if (!box.isConnected) return;
    if (t - last > 74 && !document.hidden) {
      last = t;
      g.drawImage(ground, 0, 0, 400, 280);
      for (let i = 0; i < Math.min(21, 5 + c.tally.lands); i++) {
        const [, , a, b] = sites[[0, 2, 3, 4][i % 4]!]!,
          f = 0.5 - 0.5 * Math.cos(t * 0.0006 + i * 12.4),
          x = 202 + (a - 202) * f,
          y = 157 + (b - 157) * f + 3 * Math.sin(i);
        oval(x, y, 4, 1.5, "#34293666");
        oval(x, y - 4, 2.6, 4, i % 4 === 2 ? "#46405e" : "#b15d39");
        oval(x, y - 8 + Math.sin(t * 0.015 + i), 2.4, 2.4, "#ffdeaa");
      }
      if (c.fronts?.length || c.tally.unrest > 0.5)
        for (let j = 0; j < 6; j++) {
          const f = (t * 0.00045 + j / 6) % 1;
          oval(52 + f * 9, 185 - f * 45, 2 + f * 6, 3 + f * 5, "#45324375");
        }
    }
    requestAnimationFrame(draw);
  }
  map.append(canvas);
  function show(kind: CouncilKind) {
    current = kind;
    const choices = c.choices.map((v, i) => ({ v, i })).filter((x) => x.v.kind === kind);
    const selected = choices[index],
      title = sites.find((x) => x[0] === kind)![1];
    for (const b of map.querySelectorAll("button"))
      b.setAttribute("aria-pressed", String(b.dataset.district === current));
    tray.replaceChildren();
    const prev = el("button", "", "‹"),
      next = el("button", "", "›"),
      row = el("div", "line-district-step");
    prev.ariaLabel = "Previous proposal";
    next.ariaLabel = "Next proposal";
    row.append(prev, el("strong", "", selected ? selected.v.label : title), next);
    prev.disabled = next.disabled = choices.length < 2;
    prev.onclick = () => {
      index = (index + choices.length - 1) % choices.length;
      show(kind);
    };
    next.onclick = () => {
      index = (index + 1) % choices.length;
      show(kind);
    };
    const t = c.tally;
    const situation = {
      build:
        t.people.toLocaleString() +
        " people · " +
        t.lands +
        " lands" +
        (c.wealth === undefined ? "" : " · Treasury " + c.wealth.toFixed(1)),
      law:
        "Unrest " +
        Math.round(t.unrest * 100) +
        "% · Standing " +
        Math.round(t.standing * 100) +
        "%",
      court: "Rank " + t.rank + " of " + t.of + " · " + (c.markets?.length ?? 0) + " neighbours",
      fight: t.host.toLocaleString() + " troops · " + (c.fronts?.join(" · ") || "No open fronts"),
      peace: c.fronts?.join(" · ") || "No open fronts",
    };
    tray.append(el("strong", "", situation[kind]));
    tray.append(row, el("p", "", selected?.v.words ?? "No proposals here this year."));
    if (selected)
      tray.append(
        order(available ? "Issue order" : "Orders spent", selected.i, available && selected.v.can),
      );
    tray.append(order("Next year ›", "pass", true));
  }
  for (const [kind, title, x, y] of sites) {
    const b = el("button", "", title);
    b.dataset.district = kind;
    b.style.left = x / 4 + "%";
    b.style.top = y / 2.8 + "%";
    b.onclick = () => {
      index = 0;
      show(kind);
    };
    map.append(b);
  }
  box.append(el("strong", "", c.name + " · Year " + year), map, tray);
  show(c.choices.find((x) => x.can)?.kind ?? "build");
  requestAnimationFrame(draw);
  return box;
}
