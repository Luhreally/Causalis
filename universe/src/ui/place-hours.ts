// One's hours as you set them (town mode, U10), drawn the same on a person's Work tab and for many at once on the People
// sheet: a brush of four keys (Work, Free, Sleep, As they would), and the day's 24 hours under it, three rows of eight from
// midnight, each a fingertip's size. A tap paints an hour with the brush; a finger drawn across paints every hour it
// passes; the day so painted is given once the finger is lifted (`onSet`). Nothing here reckons what comes of it: the
// order is the town's own (place.hours), kept in the town only.
import { PLACE_HOUR_SIGNS } from "../bridge/index.ts";
import { el } from "./why.ts";

/** Each brush: its sign, its word on the key, and what it means, said. */
const BRUSHES: readonly (readonly [string, string, string])[] = [
  ["w", "Work", "at work, where their work is worth going to"],
  ["f", "Free", "no work: at games or among others"],
  ["s", "Sleep", "abed at home, rested or not"],
  [".", "As they would", "as the town's day has them"],
];
/** An hour's sign in a word under its number. */
const SAID: Readonly<Record<string, string>> = { w: "work", f: "free", s: "sleep", ".": "·" };
const NAMED: Readonly<Record<string, string>> = {
  w: "at work",
  f: "free",
  s: "asleep",
  ".": "as they would",
};
/** The brush last chosen, kept for the page while it is open (a day painted again is painted with it). */
let brushNow = "w";

/**
 * A day of hours to paint: `hours` as it stands (24 of PLACE_HOUR_SIGNS), `who` for its keys' words, `onSet` given the
 * day painted each time a finger is lifted from it, and `hold` asked while a finger is on it (so the page holds still).
 */
export function hoursStrip(opts: {
  readonly hours: string;
  readonly who: string;
  readonly onSet: (hours: string) => void;
  readonly hold?: () => void;
  readonly disabled?: boolean;
}): HTMLElement {
  const box = el("div", "place-hours"),
    brushes = el("div", "place-hours-brushes"),
    grid = el("div", "place-hours-grid"),
    day = [...opts.hours];
  brushes.setAttribute("role", "radiogroup");
  brushes.setAttribute("aria-label", "Paint the hours with");
  const keys: HTMLButtonElement[] = [];
  const lit = (): void => {
    BRUSHES.forEach(([sign], k) => {
      const on = sign === brushNow;
      keys[k]!.classList.toggle("on", on);
      keys[k]!.setAttribute("aria-checked", String(on));
    });
  };
  for (const [sign, words, means] of BRUSHES) {
    const b = el("button", `place-hours-brush hours-${sign === "." ? "as" : sign}`, words);
    b.setAttribute("role", "radio");
    b.title = `Paint hours ${words === "As they would" ? "back to as they would" : `${words.toLowerCase()}`}: ${means}`;
    b.setAttribute("aria-label", b.title);
    b.disabled = !!opts.disabled;
    b.onclick = () => {
      brushNow = sign;
      lit();
    };
    keys.push(b);
    brushes.append(b);
  }
  lit();
  const cells: HTMLButtonElement[] = [];
  const draw = (h: number): void => {
    const c = cells[h]!,
      sign = day[h]!;
    c.className = `place-hours-cell hours-${sign === "." ? "as" : sign}`;
    c.querySelector(".place-hours-said")!.textContent = SAID[sign] ?? "·";
    const words = `${String(h).padStart(2, "0")}:00 to ${String((h + 1) % 24).padStart(2, "0")}:00, ${NAMED[sign]}`;
    c.title = `${opts.who}: ${words}`;
    c.setAttribute("aria-label", c.title);
  };
  for (let h = 0; h < 24; h++) {
    const c = el("button", "place-hours-cell");
    c.dataset.hour = String(h);
    c.disabled = !!opts.disabled;
    c.append(
      el("span", "place-hours-num", String(h).padStart(2, "0")),
      el("span", "place-hours-said"),
    );
    cells.push(c);
    grid.append(c);
    draw(h);
  }
  // (Painted by a finger, down and across: each hour it passes takes the brush, and the day is given once it is lifted.
  // A key pressed without a pointer, from a keyboard, paints its one hour and gives the day at once.)
  let painting = false,
    changed = false;
  const paint = (h: number): void => {
    if (day[h] === brushNow) return;
    day[h] = brushNow;
    changed = true;
    draw(h);
  };
  const hourUnder = (x: number, y: number): number => {
    const at = document.elementFromPoint(x, y)?.closest<HTMLElement>(".place-hours-cell");
    return at && grid.contains(at) ? Number(at.dataset.hour) : -1;
  };
  const done = (): void => {
    if (!painting) return;
    painting = false;
    grid.classList.remove("painting");
    if (changed) opts.onSet(day.join(""));
    changed = false;
  };
  grid.addEventListener("pointerdown", (e) => {
    if (opts.disabled) return;
    const h = hourUnder(e.clientX, e.clientY);
    if (h < 0) return;
    e.preventDefault();
    painting = true;
    changed = false;
    grid.classList.add("painting");
    grid.setPointerCapture?.(e.pointerId);
    opts.hold?.();
    paint(h);
  });
  grid.addEventListener("pointermove", (e) => {
    if (!painting) return;
    opts.hold?.();
    const h = hourUnder(e.clientX, e.clientY);
    if (h >= 0) paint(h);
  });
  grid.addEventListener("pointerup", done);
  grid.addEventListener("pointercancel", done);
  grid.addEventListener("lostpointercapture", done);
  grid.addEventListener("click", (e) => {
    // (A click a pointer made was painted at its press.)
    if ((e as MouseEvent).detail !== 0 || opts.disabled) return;
    const at = (e.target as HTMLElement).closest<HTMLElement>(".place-hours-cell");
    if (!at) return;
    const h = Number(at.dataset.hour);
    if (day[h] === brushNow) return;
    day[h] = brushNow;
    draw(h);
    opts.onSet(day.join(""));
  });
  const marks = el(
    "p",
    "place-hours-marks",
    "Three rows of eight hours from midnight: 00–07, 08–15, 16–23.",
  );
  box.append(brushes, grid, marks);
  return box;
}

/** A day with no hours set: as they would, every hour. */
export const NO_HOURS = PLACE_HOUR_SIGNS[0]!.repeat(24);
