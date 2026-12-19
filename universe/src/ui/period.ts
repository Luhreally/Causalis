import type { YearTold, ToldItem } from "../bridge/index.ts";
import type { ToolContext } from "./tools.ts";
import { el, type WhyNode } from "./why.ts";
import { claimWords, roleWords } from "./words.ts";
import { yearOfMoment } from "../kernel/index.ts";

const topics: Record<string, string> = {
  power: "Power",
  money: "Economy",
  war: "Conflict",
  people: "Population",
  nature: "Environment",
  minds: "Ideas",
  far: "Space",
  bodies: "Institutions",
  networks: "Cartels & crime",
  bloc: "Alliances",
};

// Keep the path flat even on a phone. Ask for one generation at a time, including
// decisions and conditions that the newspaper's event-only list omits.
export function tracePanel(ref: string, ctx: ToolContext) {
  const box = el("details", "period-trace"),
    title = el("summary", undefined, "Trace the causes"),
    path = el("div", "period-path"),
    choices = el("div", "period-options"),
    back = el("button", undefined, "Back one step"),
    history: WhyNode[] = [];
  const walk = el("button", "period-walk", "Follow strongest causes");
  box.append(title, walk, path, choices, back);
  let busy = false,
    walking = false;
  const draw = () => {
    path.replaceChildren();
    choices.replaceChildren();
    const node = history.at(-1);
    back.hidden = history.length < 2;
    walk.hidden = !node?.causes.some((e) => !history.some((n) => n.ref === e.ref));
    if (!node) return;
    for (const [i, n] of history.entries()) {
      const edge = history[i - 1]?.causes.find((c) => c.ref === n.ref);
      const row = el("div", "period-node");
      if (edge) row.append(el("small", undefined, roleWords(edge.role)));
      const b = el(
        "button",
        undefined,
        (n.t === null ? "" : "Year " + yearOfMoment(n.t) + " · ") + claimWords(n.claim, n.ref),
      );
      b.onclick = () => ctx.open(n.ref);
      row.append(b);
      path.append(row);
    }
    const edges = [...node.causes].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
    if (!edges.length)
      choices.append(
        el(
          "p",
          undefined,
          node.basis === "forgotten"
            ? "The earlier record was lost."
            : node.basis === "generated"
              ? "This condition was set when the world formed."
              : "No earlier cause is recorded.",
        ),
      );
    let cursor = 0;
    const more = el("button", undefined, "More causes");
    const batch = () => {
      more.remove();
      for (const edge of edges.slice(cursor, cursor + 5)) {
        const visited = history.some((n) => n.ref === edge.ref);
        const label = edge.node ? claimWords(edge.node.claim, edge.ref) : edge.ref;
        const b = el(
          "button",
          undefined,
          roleWords(edge.role) + " · " + label + (visited ? " (already shown)" : ""),
        );
        b.disabled = visited;
        b.onclick = () => void follow(edge.ref);
        choices.append(b);
      }
      cursor += 5;
      if (cursor < edges.length) choices.append(more);
    };
    more.onclick = batch;
    batch();
  };
  const follow = async (next: string) => {
    if (busy) return;
    busy = true;
    back.disabled = true;
    choices.replaceChildren(el("p", undefined, "Reading causes…"));
    try {
      const node = await ctx.client.query<WhyNode>({ type: "why", args: { ref: next, depth: 1 } });
      if (!box.isConnected) return;
      history.push(node);
      draw();
    } catch {
      const retry = el("button", undefined, "Could not read causes. Retry");
      retry.onclick = () => void follow(next);
      choices.replaceChildren(retry);
    } finally {
      busy = false;
      back.disabled = false;
    }
  };
  walk.hidden = true;
  walk.onclick = async () => {
    if (walking || busy) return;
    walking = true;
    walk.disabled = true;
    try {
      for (let i = 0; i < 6 && box.isConnected && box.open; i++) {
        const current = history.at(-1);
        const edge = current?.causes
          .filter((c) => !history.some((n) => n.ref === c.ref))
          .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))[0];
        if (!edge) break;
        await follow(edge.ref);
        if (current === history.at(-1)) break;
      }
    } finally {
      walking = false;
      walk.disabled = false;
      walk.textContent = "Follow more causes";
    }
  };
  back.onclick = () => {
    history.pop();
    draw();
  };
  back.hidden = true;
  box.ontoggle = () => {
    if (box.open && !history.length) void follow(ref);
  };
  return box;
}

export function periodPanel(
  t: YearTold,
  ctx: ToolContext,
  line: (x: ToldItem, c: string) => HTMLElement,
  go: (year: number) => void,
) {
  const groups = t.pulse ?? [],
    first = groups[0];
  if (!first) return null;
  const box = el("section", "told-part period-brief"),
    tabs = el("div", "period-topics"),
    detail = el("div", "period-detail");
  box.dataset.part = "brief";
  const changes = t.figures
    .filter((f) => f.year1?.way && (t.year === t.to || f.id !== "fallen"))
    .slice(0, 2);
  const scope = t.subject?.name ?? "The world";
  const name = (id: string) => topics[id] ?? id;
  const span = t.year === t.to ? "Year " + t.year : t.year + "–" + t.to;
  const count = (n: number) => n.toLocaleString("en-US");
  const heading = el("h3", undefined, scope + " · " + span);
  const change = (id: string) => t.figures.find((f) => f.id === id)?.year1?.way;
  const people = change("people"),
    land = change("lands"),
    wars = change("wars"),
    fed = change("fed");
  const toll = t.figures.find((f) => f.id === "fallen");
  const turning = t.leads[0]?.headline;
  const story =
    people && land && people !== land
      ? people > 0
        ? "The population grew even as the territory shrank."
        : "Territory expanded while the population fell."
      : people && fed && people !== fed
        ? people > 0
          ? "More people lived here, but fewer were fed in the leanest month as a share of the population."
          : "The population fell while food reached a larger share of the people."
        : wars && wars > 0
          ? "More wars were being fought by the end of this period."
          : wars && wars < 0
            ? "Fewer wars were being fought by the end of this period."
            : people
              ? people > 0
                ? "The population grew."
                : "The population declined."
              : "";
  box.append(heading);
  if (turning) box.append(el("p", "period-turn", turning));
  if (story || (toll && Number.parseFloat(toll.value) > 0))
    box.append(
      el(
        "p",
        undefined,
        [
          story,
          toll && Number.parseFloat(toll.value) > 0
            ? toll.value + " fell in recorded battles."
            : "",
        ]
          .filter(Boolean)
          .join(" "),
      ),
    );
  if (changes.length)
    box.append(
      el(
        "p",
        "period-change",
        changes.map((f) => f.label + " " + f.value + " (" + f.year1!.words + ")").join(" · "),
      ),
    );
  box.append(el("small", undefined, "Explore recorded events by topic"));
  const buttons = groups.map((g) => {
    const b = el("button", undefined, name(g.id) + " · " + count(g.n));
    b.style.setProperty("--share", (100 * g.n) / first.n + "%");
    b.onclick = () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === b));
      detail.replaceChildren();
      if (g.context) detail.append(el("p", undefined, g.context));
      if (g.trend.length > 1) {
        const strip = el("div", "period-trend");
        strip.setAttribute("aria-hidden", "true");
        for (const [i, n] of g.trend.entries()) {
          const bar = el("i");
          bar.style.height = (n ? Math.max(4, (n / g.high) * 100) : 0) + "%";
          bar.title = t.year + i + " · " + count(n);
          if (n === g.high) bar.className = "peak";
          strip.append(bar);
        }
        const slider = el("input", "period-scrub") as HTMLInputElement;
        slider.type = "range";
        slider.min = "0";
        slider.max = String(g.trend.length - 1);
        slider.step = "1";
        slider.setAttribute("aria-label", "Explore " + name(g.id) + " by year");
        const pick = el("button", "period-peak");
        const select = (i: number) => {
          slider.value = String(i);
          strip.querySelector(".selected")?.classList.remove("selected");
          strip.children[i]?.classList.add("selected");
          const year = t.year + i,
            events = g.trend[i] ?? 0;
          slider.setAttribute("aria-valuetext", "Year " + year + ", " + count(events) + " events");
          pick.textContent =
            "Open " + year + " · " + count(events) + (events === 1 ? " event" : " events");
          pick.onclick = () => go(year);
        };
        slider.oninput = () => select(Number(slider.value));
        strip.onclick = (e) => {
          const bounds = strip.getBoundingClientRect();
          select(
            Math.max(
              0,
              Math.min(
                g.trend.length - 1,
                Math.floor(((e.clientX - bounds.left) * g.trend.length) / bounds.width),
              ),
            ),
          );
        };
        select(Math.max(0, Math.min(g.trend.length - 1, g.peak - t.year)));
        detail.append(
          strip,
          slider,
          el("small", undefined, "Year " + t.year + " → " + t.to + " · peak in " + g.peak),
          pick,
        );
      }
      if (g.reason)
        detail.append(el("small", undefined, "Recorded cause"), line(g.reason, "told-lead-line"));
      detail.append(
        el("small", undefined, g.reason ? "Contributed to" : "Key event"),
        line(g.sample, "told-lead-line"),
      );
      if (g.sample.ref) detail.append(tracePanel(g.sample.ref, ctx));
      if (t.year !== t.to && g.trend.length <= 1) {
        const link = el(
          "button",
          "period-peak",
          "Open peak year " + g.peak + " · " + count(g.high) + " events",
        );
        link.onclick = () => go(g.peak);
        detail.append(link);
      }
    };
    tabs.append(b);
    return b;
  });
  box.append(tabs, detail);
  const active = groups.findIndex((g) => g.sample.ref === t.leads[0]?.ways?.ref);
  buttons[active >= 0 ? active : 0]!.click();
  return box;
}
