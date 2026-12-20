import type { Council } from "./line-realm.ts";
export type Caravan = {
  cash: number;
  body: number;
  load: number;
  profit: number;
  rewarded?: boolean;
  route?: { to: string; year: number; income: number; cost: number };
};
const frames = [
  { name: "Courier", cost: 1, years: 1, capacity: 1 },
  { name: "Wagon", cost: 2, years: 2, capacity: 3 },
  { name: "Convoy", cost: 3, years: 3, capacity: 5 },
];
export function quote(c: Council, p: Caravan, i: number) {
  const m = c.markets![i]!,
    frame = frames[p.body]!,
    units = Math.min(frame.capacity, p.load + 1);
  const demand = Math.max(0, Math.min(1, (m.head - (c.wealth ?? 0)) / Math.max(1, c.wealth ?? 0)));
  const cost = frame.cost + units;
  const income =
    cost +
    Math.max(
      1,
      Math.floor(
        units * (1 + demand) * (1 - Math.min(0.95, c.tally.unrest)) * (1 - (c.tithe ?? 0) / 100),
      ),
    );
  return { income, cost, years: frame.years, to: m.short };
}
export function settle(p: Caravan, year: number) {
  const r = p.route;
  if (!r || year < r.year) return false;
  p.cash += r.income;
  p.profit += r.income - r.cost;
  delete p.route;
  if (p.profit >= 6 && !p.rewarded) {
    p.rewarded = true;
    return true;
  }
  return false;
}
export function tradePanel(c: Council, year: number, p: Caravan, save: (reward: boolean) => void) {
  const box = document.createElement("details");
  box.className = "line-post";
  const summary = document.createElement("summary");
  summary.textContent =
    "Trade routes · " +
    p.cash +
    " credits" +
    (p.route ? " · " + (p.route.year <= year ? "collect cargo" : "due " + p.route.year) : "");
  const body = document.createElement("div");
  box.append(summary, body);
  let dest = 0;
  const draw = () => {
    body.replaceChildren();
    const text = (s: string) => {
      const para = document.createElement("p");
      para.textContent = s;
      body.append(para);
    };
    const button = (name: string, run: () => void) => {
      const el = document.createElement("button");
      el.textContent = name;
      el.onclick = run;
      body.append(el);
      return el;
    };
    const cv = document.createElement("canvas");
    cv.width = 660;
    cv.height = 160;
    body.append(cv);
    const ctx = cv.getContext("2d")!;
    ctx.scale(2, 2);
    ctx.fillStyle = "#3b6690";
    ctx.fillRect(0, 0, 330, 80);
    ctx.fillStyle = "#233957";
    for (let x = 0; x < 330; x += 8) ctx.fillRect(x, 25 + 10 * Math.sin(x * 0.1), 8, 56);
    ctx.fillStyle = "#ae7850";
    ctx.fillRect(0, 60, 330, 20);
    const frame = frames[p.body]!,
      r = p.route;
    const x = r ? 65 + 215 * Math.max(0, Math.min(1, 1 - (r.year - year) / frame.years)) : 130;
    const carts = p.body + 1;
    for (let j = 0; j < carts; j++) {
      const a = x - j * 28;
      ctx.fillStyle = "#bd8150";
      ctx.fillRect(a, 46, 26, 10);
      ctx.fillStyle = "#ffca63";
      for (let k = j; k <= p.load; k += carts)
        ctx.fillRect(a + 2 + ((k - j) / carts) * 8, 38, 7, 8);
      for (const i of [5, 21]) {
        ctx.fillStyle = "#172435";
        ctx.beginPath();
        ctx.arc(a + i, 57, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px system-ui";
    ctx.fillText(frame.name + " · " + (p.load + 1) + " cargo", 10, 17);
    text(
      "Lineage trading account · " +
        p.cash +
        " credits · profit " +
        p.profit +
        (p.rewarded ? " · spark earned" : " / 6 to earn a spark"),
    );
    if (r) {
      text(
        "Bound for " +
          r.to +
          " · " +
          r.income +
          " credits on return in year " +
          r.year +
          ". Advance the council clock to travel.",
      );
      button("Collect " + r.income + " credits", () => {
        if (p.route && year >= p.route.year) {
          const earned = settle(p, year);
          save(earned);
          summary.textContent = "Trade routes · " + p.cash + " credits";
          draw();
        }
      }).disabled = year < r.year;
      return;
    }
    const select = (name: string, labels: string[], at: number, change: (i: number) => void) => {
      const s = document.createElement("select");
      s.className = "line-graft";
      s.setAttribute("aria-label", name);
      labels.forEach((l) => s.add(new Option(l)));
      s.selectedIndex = at;
      s.onchange = () => {
        change(s.selectedIndex);
        draw();
      };
      body.append(s);
    };
    select(
      "Market",
      c.markets!.map((m) => m.short + " · " + m.head.toLocaleString("en") + " per person"),
      dest,
      (i) => (dest = i),
    );
    select(
      "Vehicle",
      frames.map((f) => f.name + " · " + f.years + " yr · holds " + f.capacity),
      p.body,
      (i) => {
        p.body = i;
        p.load = frames[i]!.capacity - 1;
      },
    );
    select(
      "Cargo",
      Array.from({ length: frame.capacity }, (_, i) => i + 1 + " cargo"),
      p.load,
      (i) => (p.load = i),
    );
    const q = quote(c, p, dest);
    text(
      "Home wealth per person " +
        (c.wealth ?? 0).toLocaleString("en") +
        " · tithe " +
        c.tithe +
        "%. Richer markets pay more. Unrest and tithes reduce the margin. Expected return " +
        q.income +
        " credits.",
    );
    button("Dispatch · " + q.cost + " credits", () => {
      if (p.route || p.cash < q.cost) return;
      p.cash -= q.cost;
      p.route = { ...q, year: year + q.years };
      summary.textContent = "Trade routes · due " + p.route.year;
      save(false);
      draw();
    }).disabled = p.cash < q.cost;
  };
  box.ontoggle = () => {
    if (box.open) draw();
  };
  return box;
}
