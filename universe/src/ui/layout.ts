// The layout of the god game's chrome (asked 2026-11-30: "no redundant tabs; nothing confusing to get to … keep both
// views or versions so i can easily switch if its bad"): Classic, the chrome as it stood, every button and tab where
// it was; or New, the same content regrouped — one Menu on the corner's rail at every scale in place of the bar's row
// of fifteen signs, settings and help in it, a long page's tabs in named groups with a field to find one by name.
// Nothing is taken away by either: the choice is kept in this browser and flips at once, no reload, the page and the
// place looked at left as they were. Only the chrome reads it; the world never does.
//
// Which one a player meets first: a new player the New (they have nothing to unlearn, and it is the one laid out for a
// thumb); one who has played here before keeps Classic until they choose (what they know stays where it was). A
// machine driving the page (the gates) reads Classic unless it asks, so every gate reads what it always read.

export type Layout = "new" | "classic";

const KEY = "causalis.layout";
/** What a browser that has played here before holds: any of these kept says this is no first visit. */
const PLAYED = ["causalis.welcomed", "causalis.walked", "causalis.quality", "causalis.barOpen"];

const heard: ((l: Layout) => void)[] = [];
let now: Layout | null = null;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function keep(l: Layout): void {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    // Nowhere to remember it: it holds for this visit.
  }
}

/** The layout first met, where none was ever chosen: asked in the address, else by who is looking. */
function first(): Layout {
  const asked =
    typeof location === "undefined" ? null : new URLSearchParams(location.search).get("layout");
  if (asked === "new" || asked === "classic") return asked;
  const kept = read(KEY);
  if (kept === "new" || kept === "classic") return kept;
  if (typeof navigator !== "undefined" && (navigator as { webdriver?: boolean }).webdriver)
    return "classic";
  return PLAYED.some((k) => read(k) !== null) ? "classic" : "new";
}

function mark(l: Layout): void {
  if (typeof document === "undefined" || !document.body) return;
  document.body.classList.toggle("layout-new", l === "new");
  document.body.classList.toggle("layout-classic", l === "classic");
}

/** The layout now. (Settled on first asking, and kept then, so a new player's second visit is as their first.) */
export function layoutNow(): Layout {
  if (now === null) {
    now = first();
    // (A machine's is not kept: the next page it drives starts as every one of its pages does.)
    if (typeof navigator === "undefined" || !(navigator as { webdriver?: boolean }).webdriver)
      keep(now);
    mark(now);
  }
  return now;
}

/** Choose a layout: kept, marked on the page, and told to whatever draws by it. */
export function setLayout(l: Layout): void {
  if (layoutNow() === l) return;
  now = l;
  keep(l);
  mark(l);
  for (const h of heard) h(l);
}

/** Be told when the layout changes. */
export function onLayout(h: (l: Layout) => void): void {
  heard.push(h);
}

/**
 * The switch itself, wherever it is shown (the Menu, the settings): two buttons side by side, the one in use lit, and
 * a line under them saying what each is.
 */
export function layoutSwitch(): HTMLElement {
  const box = document.createElement("div"),
    row = document.createElement("div"),
    words = document.createElement("p");
  box.className = "layout-switch";
  row.className = "layout-switch-row";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "Layout");
  words.className = "muted";
  const buttons = (["new", "classic"] as const).map((l) => {
    const b = document.createElement("button");
    b.className = "layout-choice";
    b.dataset.layout = l;
    b.textContent = l === "new" ? "New" : "Classic";
    b.onclick = () => setLayout(l);
    return b;
  });
  const draw = () => {
    const l = layoutNow();
    for (const b of buttons) {
      const on = b.dataset.layout === l;
      b.classList.toggle("chosen", on);
      b.setAttribute("aria-pressed", String(on));
    }
    words.textContent =
      l === "new"
        ? "New: one ☰ Menu at every scale, with settings and help in it; long pages' tabs in groups, found by name. Classic puts every button and tab back where it was."
        : "Classic: every button and tab where it has always been. New gathers them into one ☰ Menu and groups long pages' tabs; nothing is taken away by either.";
  };
  onLayout(() => {
    if (box.isConnected) draw();
  });
  draw();
  row.append(...buttons);
  box.append(row, words);
  return box;
}
