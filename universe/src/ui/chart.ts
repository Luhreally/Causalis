// Time-series charts from the macro history (docs/architecture §31): a line over
// the years with its range and latest value in words. Plain SVG, sized by its
// container, coloured by the page's tokens so it follows light and dark.
import { el } from "./why.ts";
import { worthWords, type SeriesMark, type SeriesUnit } from "../bridge/index.ts";

const SVG = "http://www.w3.org/2000/svg";

export type ChartPoint = { readonly x: number; readonly y: number };

export type ChartOptions = {
  /** What the line is: "People". */
  readonly label: string;
  /** The value in words: 1234 → "1,234". */
  readonly format?: (y: number) => string;
  /** A line to draw across, such as "usual worth" at 1. */
  readonly guide?: number;
  /** Start the scale at zero (counts), or fit it to the line (ratios). */
  readonly zero?: boolean;
  /** Its own colour (a thing's), rather than the page's. */
  readonly color?: readonly [number, number, number];
  /** What a point's x is, said at the axis's ends and under the pointer (absent: its year, "year 1200"). */
  readonly x?: (x: number) => string;
  /** What is said where there are fewer than two points (absent: "Not enough years yet."). */
  readonly few?: string;
};
const yearWords = (x: number): string => `year ${x}`;
const capped = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** A small line chart of a series over the years. */
export function lineChart(points: readonly ChartPoint[], options: ChartOptions): HTMLElement {
  const box = el("figure", "chart"),
    format = options.format ?? ((y: number) => Math.round(y).toLocaleString()),
    xw = options.x ?? yearWords;
  const last = points.at(-1);
  const head = el("figcaption");
  head.append(
    el("span", undefined, options.label),
    el("strong", undefined, last ? format(last.y) : "—"),
  );
  box.append(head);
  if (points.length < 2) {
    box.append(el("p", "muted", options.few ?? "Not enough years yet."));
    return box;
  }
  const W = 300,
    H = 70,
    pad = 2,
    xs = points.map((p) => p.x),
    ys = points.map((p) => p.y).concat(options.guide !== undefined ? [options.guide] : []);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = options.zero ? 0 : Math.min(...ys),
    y1 = Math.max(...ys, y0 + 1e-9);
  const X = (x: number) => pad + ((x - x0) / Math.max(1e-9, x1 - x0)) * (W - 2 * pad),
    Y = (y: number) => H - pad - ((y - y0) / (y1 - y0)) * (H - 2 * pad);
  const chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", role: "img" });
  chart.setAttribute(
    "aria-label",
    options.x
      ? `${options.label}: from ${format(points[0]!.y)}, ${xw(x0)}, to ${format(last!.y)}, ${xw(x1)}`
      : `${options.label}: from ${format(points[0]!.y)} in year ${x0} to ${format(last!.y)} in year ${x1}`,
  );
  if (options.guide !== undefined)
    chart.append(
      svg("line", {
        x1: 0,
        x2: W,
        y1: Y(options.guide),
        y2: Y(options.guide),
        class: "chart-guide",
      }),
    );
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`)
    .join(" ");
  const area = svg("path", {
      d: `${d} L${X(x1).toFixed(1)} ${H} L${X(x0).toFixed(1)} ${H} Z`,
      class: "chart-area",
    }),
    line = svg("path", { d, class: "chart-line" });
  if (options.color) {
    const c = options.color.map((v) => Math.round(v * 255)).join(", ");
    area.style.fill = `rgb(${c})`;
    line.style.stroke = `rgb(${c})`;
  }
  chart.append(area, line);
  box.append(chart);
  const axis = el("div", "axis");
  axis.append(
    el("span", undefined, xw(x0)),
    el("span", undefined, `${format(y0)} – ${format(y1)}`),
    el("span", undefined, xw(x1)),
  );
  box.append(axis);
  return box;
}

type Rgb = readonly [number, number, number];

const rgb = (c: Rgb, a = 1) =>
  `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${a})`;

/** A thing's line on a chart of several: its name (as the key draws it), colour and points. */
export type Series = {
  readonly name: string;
  readonly color: Rgb;
  readonly points: readonly ChartPoint[];
};

/**
 * Several things' lines over the same years (Phase 10 M96b), each its own colour, with a key
 * of their names — `key` draws each (a name that opens its page) — and, under the pointer, the
 * year there and each line's value at it.
 */
export function linesChart(
  series: readonly Series[],
  options: ChartOptions & { readonly key: (s: Series, i: number) => HTMLElement },
): HTMLElement {
  const box = el("figure", "chart chart-lines"),
    format = options.format ?? ((y: number) => Math.round(y).toLocaleString("en-US")),
    xw = options.x ?? yearWords,
    drawn = series.filter((s) => s.points.length > 1);
  box.append(el("figcaption", undefined, options.label));
  if (!drawn.length) {
    box.append(el("p", "muted", options.few ?? "Not enough years yet."));
    return box;
  }
  const W = 300,
    H = 120,
    pad = 3,
    xs = drawn.flatMap((s) => s.points.map((p) => p.x)),
    ys = drawn.flatMap((s) => s.points.map((p) => p.y)),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = options.zero ? 0 : Math.min(...ys),
    y1 = Math.max(...ys, y0 + 1e-9),
    X = (x: number) => pad + ((x - x0) / Math.max(1e-9, x1 - x0)) * (W - 2 * pad),
    Y = (y: number) => H - pad - ((y - y0) / (y1 - y0)) * (H - 2 * pad);
  const chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", role: "img" });
  chart.setAttribute(
    "aria-label",
    `${options.label}: ${drawn.map((s) => `${s.name} ${format(s.points.at(-1)!.y)}`).join(", ")}`,
  );
  // The scale's quarters, faint.
  for (const k of [0.25, 0.5, 0.75])
    chart.append(
      svg("line", {
        x1: 0,
        x2: W,
        y1: Y(y0 + (y1 - y0) * k),
        y2: Y(y0 + (y1 - y0) * k),
        class: "chart-grid",
      }),
    );
  drawn.forEach((s) => {
    const d = s.points
      .map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`)
      .join(" ");
    const path = svg("path", { d, class: "chart-series" });
    path.style.stroke = rgb(s.color);
    chart.append(path);
  });
  const cursor = svg("line", { x1: 0, x2: 0, y1: 0, y2: H, class: "chart-cursor" });
  cursor.style.display = "none";
  chart.append(cursor);
  box.append(chart);
  const axis = el("div", "axis");
  axis.append(
    el("span", undefined, xw(x0)),
    el("span", undefined, `${format(y0)} – ${format(y1)}`),
    el("span", undefined, xw(x1)),
  );
  const readout = el("div", "chart-readout");
  const key = el("div", "chart-key");
  drawn.forEach((s, i) => {
    const k = el("span", "key"),
      dot = el("span", "swatch");
    dot.style.background = rgb(s.color);
    k.append(dot, options.key(s, i), el("span", "key-value", format(s.points.at(-1)!.y)));
    key.append(k);
  });
  box.append(axis, key, readout);
  // Under the pointer: the year there, each line's value at it.
  const at = (e: PointerEvent) => {
    const r = chart.getBoundingClientRect();
    if (!r.width) return;
    const year = Math.round(x0 + ((e.clientX - r.left) / r.width) * (x1 - x0));
    cursor.style.display = "";
    cursor.setAttribute("x1", String(X(year)));
    cursor.setAttribute("x2", String(X(year)));
    const values = drawn.map((s) => {
      let v: number | null = null;
      for (const p of s.points) {
        if (p.x > year) break;
        v = p.y;
      }
      return `${s.name} ${v === null ? "—" : format(v)}`;
    });
    readout.textContent = `${capped(xw(year))}: ${values.join(" · ")}`;
  };
  chart.addEventListener("pointermove", at);
  chart.addEventListener("pointerdown", at);
  chart.addEventListener("pointerleave", () => {
    cursor.style.display = "none";
    readout.textContent = "";
  });
  return box;
}

/** A bar of a chart of things side by side. */
export type Bar = {
  readonly label: HTMLElement;
  readonly value: number;
  readonly color?: Rgb;
  readonly open?: () => void;
};

/** Things side by side as bars (Phase 10 M96b): each its name, its bar and its amount. */
export function barsChart(
  bars: readonly Bar[],
  format?: (y: number) => string,
  wrap = false,
): HTMLElement {
  const box = el("div", wrap ? "bars wrap" : "bars"),
    f = format ?? ((y: number) => Math.round(y).toLocaleString("en-US")),
    most = Math.max(1e-9, ...bars.map((b) => b.value));
  for (const b of bars) {
    const row = el("div", b.open ? "bar-row entry" : "bar-row"),
      name = el("span", "bar-name"),
      track = el("span", "bar-track"),
      fill = el("span", "bar-fill");
    name.append(b.label);
    fill.style.width = `${Math.max(1.5, (b.value / most) * 100).toFixed(1)}%`;
    if (b.color) {
      const c = b.color,
        up = (x: number) => Math.min(1, x * 1.35 + 0.12),
        light = rgb([up(c[0]), up(c[1]), up(c[2])]),
        dark = rgb([c[0] * 0.72, c[1] * 0.72, c[2] * 0.72]);
      fill.style.background = `linear-gradient(180deg, ${light} 0%, ${rgb(c)} 55%, ${dark} 100%)`;
    }
    track.append(fill);
    row.append(name, track, el("span", "bar-value", f(b.value)));
    if (b.open) {
      const open = b.open;
      row.onclick = (e) => {
        if ((e.target as HTMLElement).closest(".ref-link")) return;
        open();
      };
    }
    box.append(row);
  }
  return box;
}

/**
 * Two sides pulled against each other (Phase 11 M103): each row's two amounts in one bar, the
 * first side's share from the left in its colour, the second's from the right in its own, the
 * row's words over it and each side's amount at its end; the two sides named above.
 */
export function tallyChart(
  sides: readonly [
    { readonly name: HTMLElement; readonly color: Rgb },
    { readonly name: HTMLElement; readonly color: Rgb },
  ],
  rows: readonly {
    readonly label: string;
    readonly a: number;
    readonly b: number;
    readonly words: readonly [string, string];
  }[],
): HTMLElement {
  const box = el("div", "tally"),
    head = el("div", "tally-head"),
    gloss = (c: Rgb) => {
      const up = (x: number) => Math.min(1, x * 1.35 + 0.12);
      return `linear-gradient(180deg, ${rgb([up(c[0]), up(c[1]), up(c[2])])} 0%, ${rgb(c)} 55%, ${rgb([c[0] * 0.72, c[1] * 0.72, c[2] * 0.72])} 100%)`;
    };
  for (const [i, s] of sides.entries()) {
    const name = el("span", i ? "tally-side tally-b" : "tally-side tally-a");
    name.append(s.name);
    name.style.borderColor = rgb(s.color);
    head.append(name);
  }
  box.append(head);
  for (const r of rows) {
    const whole = Math.max(0, r.a) + Math.max(0, r.b),
      left = whole > 0 ? (Math.max(0, r.a) / whole) * 100 : 50,
      row = el("div", "tally-row"),
      bar = el("div", "tally-bar"),
      a = el("span", "tally-fill tally-fill-a"),
      b = el("span", "tally-fill tally-fill-b");
    a.style.width = `${left.toFixed(1)}%`;
    b.style.width = `${(100 - left).toFixed(1)}%`;
    a.style.background = gloss(sides[0].color);
    b.style.background = gloss(sides[1].color);
    bar.append(a, b, el("span", "tally-label", r.label));
    row.append(
      el("span", "tally-value tally-a", r.words[0]),
      bar,
      el("span", "tally-value tally-b", r.words[1]),
    );
    box.append(row);
  }
  return box;
}

/** A thing's span on a timeline. */
export type Span = {
  readonly label: HTMLElement;
  readonly from: number;
  /** Its end, or null while it lasts. */
  readonly to: number | null;
  readonly color?: Rgb;
  readonly words?: string;
  readonly open?: () => void;
};

/**
 * Things through the years (Phase 10 M96b): each a bar from its beginning to its end, one
 * still lasting running on to now, over a scale of the years with its centuries marked.
 */
export function timelineChart(
  spans: readonly Span[],
  from: number,
  to: number,
  wrap = false,
): HTMLElement {
  const box = el("div", wrap ? "timeline wrap" : "timeline"),
    width = Math.max(1, to - from),
    at = (y: number) => `${(((Math.min(to, Math.max(from, y)) - from) / width) * 100).toFixed(2)}%`;
  // The centuries (or decades, on a short span) as faint marks.
  const step = width > 600 ? 200 : width > 250 ? 100 : width > 60 ? 25 : 10,
    marks = el("div", "timeline-marks");
  for (let y = Math.ceil(from / step) * step; y <= to; y += step) {
    const m = el("span", "timeline-mark", String(y));
    m.style.left = at(y);
    marks.append(m);
  }
  for (const s of spans) {
    const row = el("div", s.open ? "timeline-row entry" : "timeline-row"),
      name = el("span", "timeline-name"),
      track = el("span", "timeline-track"),
      bar = el("span", s.to === null ? "timeline-bar lasting" : "timeline-bar");
    name.append(s.label);
    const end = s.to ?? to;
    bar.style.left = at(s.from);
    bar.style.width = `max(3px, ${(((Math.min(to, end) - Math.max(from, s.from)) / width) * 100).toFixed(2)}%)`;
    if (s.color) bar.style.setProperty("--bar", rgb(s.color));
    bar.title = `year ${s.from} – ${s.to === null ? "now" : `year ${s.to}`} (${end - s.from} years)${s.words ? `, ${s.words}` : ""}`;
    track.append(bar);
    // Its words beside it: after its end, or before its start when it ends near now.
    if (s.words) {
      const words = el("span", "timeline-words", s.words),
        start = (Math.max(from, s.from) - from) / width,
        stop = (Math.min(to, end) - from) / width;
      if (stop < 0.66) words.style.left = `calc(${(stop * 100).toFixed(2)}% + 5px)`;
      else if (start > 0.34) words.style.right = `calc(${((1 - start) * 100).toFixed(2)}% + 5px)`;
      else {
        // (A bar across most of the years has no room beside it: its words lie on it, never over the name before it.)
        words.classList.add("on-bar");
        words.style.left = `calc(${(start * 100).toFixed(2)}% + 5px)`;
        words.style.maxWidth = `calc(${((stop - start) * 100).toFixed(2)}% - 10px)`;
      }
      track.append(words);
    }
    row.append(name, track);
    if (s.open) {
      const open = s.open;
      row.onclick = (e) => {
        if ((e.target as HTMLElement).closest(".ref-link")) return;
        open();
      };
    }
    box.append(row);
  }
  const axis = el("div", "timeline-axis");
  axis.append(el("span", "timeline-name"), marks);
  box.append(axis);
  return box;
}

/** A series' numbers in words, by how they are written (SeriesUnit). */
export function seriesFormat(unit: SeriesUnit): (y: number) => string {
  switch (unit) {
    case "share":
      return (y) => `${Math.round(y * 100)}%`;
    case "worth":
      return (y) => worthWords(y);
    case "price":
      return (y) => y.toFixed(2);
    case "months":
      return (y) => (y >= 100 ? Math.round(y).toLocaleString("en-US") : y.toFixed(1));
    case "kw":
      return (y) => (y >= 10 ? Math.round(y).toLocaleString("en-US") : y.toFixed(2));
    default:
      return (y) => Math.round(y).toLocaleString("en-US");
  }
}

/** A mark's colour on a series, by its kind. */
const MARK_COLORS: Readonly<Record<SeriesMark["kind"], string>> = {
  war: "#ff5a4a",
  ruler: "#ffd84a",
  curse: "#c77dff",
  bless: "#7dffb0",
  realm: "#6fe7ff",
  join: "#7dffb0",
  leave: "#ff9a4a",
};
const MARK_WORDS: Readonly<Record<SeriesMark["kind"], string>> = {
  war: "wars",
  ruler: "rulers",
  curse: "curses",
  bless: "blessings",
  realm: "realms",
  join: "joined",
  leave: "left",
};

/** A series as a page gives it (the bridge's series block). */
export type SeriesBlock = {
  readonly title: string;
  readonly units: string;
  readonly unit: SeriesUnit;
  readonly points: readonly ChartPoint[];
  readonly latest: string;
  readonly note?: string;
  readonly marks?: readonly SeriesMark[];
  readonly color?: Rgb;
};

/**
 * A thing's number through the years (asked 2026-11-13: "graphs over time"): its title and its latest in words over it, the
 * years along it and its range in its units under it, what befell it marked along its foot, and a finger's tap anywhere on it
 * (or a pointer over it) tells the year there and its number then, with what befell it near that year. The year picked is
 * kept by `picked` as the page is read again.
 */
export function seriesChart(
  b: SeriesBlock,
  keep: { readonly picked?: number; readonly pick?: (year: number | undefined) => void } = {},
): HTMLElement {
  const box = el("figure", "chart chart-over"),
    format = seriesFormat(b.unit),
    points = b.points,
    head = el("figcaption");
  head.append(el("span", "series-title", b.title), el("strong", "series-latest", b.latest));
  box.append(head);
  if (points.length < 2) {
    box.append(el("p", "muted", "Not enough years yet."));
    return box;
  }
  const W = 300,
    H = 100,
    pad = 4,
    xs = points.map((p) => p.x),
    ys = points.map((p) => p.y),
    x0 = xs[0]!,
    x1 = xs.at(-1)!,
    zero = b.unit !== "price" && b.unit !== "months",
    y0 = zero ? Math.min(0, ...ys) : Math.min(...ys),
    y1 = Math.max(...ys, y0 + (b.unit === "share" ? 0.01 : 1)),
    X = (x: number) => pad + ((x - x0) / Math.max(1e-9, x1 - x0)) * (W - 2 * pad),
    // (Its foot, below the line, a strip of its own for what befell it.)
    Y = (y: number) => H - pad - 8 - ((y - y0) / (y1 - y0)) * (H - 2 * pad - 8);
  const plot = el("div", "series-plot"),
    chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", role: "img" });
  chart.setAttribute(
    "aria-label",
    `${b.title}: ${format(points[0]!.y)} ${b.units} in year ${x0}, ${b.latest} in year ${x1}`,
  );
  for (const k of [0.25, 0.5, 0.75])
    chart.append(
      svg("line", {
        x1: 0,
        x2: W,
        y1: Y(y0 + (y1 - y0) * k),
        y2: Y(y0 + (y1 - y0) * k),
        class: "chart-grid",
      }),
    );
  // What befell it, as ticks along its foot.
  const marks = (b.marks ?? []).filter((m) => m.x >= x0 && m.x <= x1);
  for (const m of marks) {
    const tick = svg("line", { x1: X(m.x), x2: X(m.x), y1: H - 9, y2: H, class: "series-mark" });
    tick.style.stroke = MARK_COLORS[m.kind];
    chart.append(tick);
  }
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`)
    .join(" ");
  const area = svg("path", {
      d: `${d} L${X(x1).toFixed(1)} ${Y(y0)} L${X(x0).toFixed(1)} ${Y(y0)} Z`,
      class: "chart-area",
    }),
    line = svg("path", { d, class: "chart-series" });
  if (b.color) {
    // (Its line its colour lightened, to stand out on the dark plot however deep its colour; its area its own.)
    const c = b.color;
    area.style.fill = rgb(c);
    line.style.stroke = rgb([0.45 + c[0] * 0.55, 0.45 + c[1] * 0.55, 0.45 + c[2] * 0.55]);
  }
  const cursor = svg("line", { x1: 0, x2: 0, y1: 0, y2: H, class: "chart-cursor" });
  cursor.style.display = "none";
  chart.append(area, line, cursor);
  // (A dot, not a circle of the stretched drawing: it stays round.)
  const dot = el("span", "series-dot");
  dot.hidden = true;
  plot.append(chart, dot);
  box.append(plot);
  const axis = el("div", "axis");
  axis.append(
    el("span", undefined, `year ${x0}`),
    el("span", "series-range", `${format(y0)} – ${format(y1)} ${b.units}`),
    el("span", undefined, `year ${x1}`),
  );
  const readout = el("div", "chart-readout series-readout", "Tap the line: a year and its number");
  readout.classList.add("muted");
  box.append(axis, readout);
  if (marks.length) {
    const key = el("div", "chart-key series-key");
    for (const kind of [...new Set(marks.map((m) => m.kind))]) {
      const k = el("span", "key"),
        sw = el("span", "swatch");
      sw.style.background = MARK_COLORS[kind];
      k.append(sw, el("span", "key-name", MARK_WORDS[kind]));
      key.append(k);
    }
    box.append(key);
  }
  if (b.note) box.append(el("p", "series-note", b.note));
  // A year picked: the point nearest it, its number, and what befell it near then.
  const near = Math.max(1, (x1 - x0) / 60);
  const show = (year: number | undefined) => {
    if (year === undefined) {
      cursor.style.display = "none";
      dot.hidden = true;
      readout.textContent = "Tap the line: a year and its number";
      readout.classList.add("muted");
      return;
    }
    let p = points[0]!;
    for (const q of points) if (Math.abs(q.x - year) < Math.abs(p.x - year)) p = q;
    cursor.style.display = "";
    cursor.setAttribute("x1", String(X(p.x)));
    cursor.setAttribute("x2", String(X(p.x)));
    dot.hidden = false;
    dot.style.left = `${(X(p.x) / W) * 100}%`;
    dot.style.top = `${(Y(p.y) / H) * 100}%`;
    const befell = marks
      .filter((m) => Math.abs(m.x - p.x) <= near)
      .sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))
      .slice(0, 2)
      .map((m) => `${m.label} (year ${m.x})`);
    readout.classList.remove("muted");
    readout.textContent = [`Year ${p.x}: ${format(p.y)} ${b.units}`, ...befell].join(" · ");
  };
  const yearAt = (e: PointerEvent) => {
    const r = chart.getBoundingClientRect();
    return r.width ? x0 + ((e.clientX - r.left) / r.width) * (x1 - x0) : undefined;
  };
  let picked = keep.picked;
  show(picked);
  chart.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") show(yearAt(e));
  });
  chart.addEventListener("pointerdown", (e) => {
    picked = yearAt(e);
    keep.pick?.(picked);
    show(picked);
  });
  chart.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") show(picked);
  });
  return box;
}
