// The allowed areas page (town mode, U16; host/placeareas.ts reads it): each area with its lots lit on the town, who keeps
// to it with Let go, and its keys (Change lots, Keep a group to it, Let go of it); the ready-made Indoors; a new area named
// and picked; and, while a fire burns or a siege lies, the young kept indoors for as long as it lasts.
//
// Picking an area's lots is the page's own until Done: each tap on the town puts a lot in or out of it (lit at once by
// the page that owns the view, app/townplace.ts), and Done gives one order with them all, so the ledger writes one line.
import type { PlaceInspectAreas } from "../bridge/index.ts";
import { el } from "./why.ts";

/** Each area's shade on the town (by its number, round again past the last), and the lots being picked. */
export const AREA_SHADES: readonly (readonly [number, number, number])[] = [
  [0.3, 0.9, 0.45],
  [0.35, 0.65, 1],
  [1, 0.72, 0.2],
  [0.85, 0.45, 1],
  [1, 0.45, 0.5],
  [0.3, 0.9, 0.9],
];
export const AREA_PICKING: readonly [number, number, number] = [1, 1, 0.55];
/** The town's square, as a lot of an area (bridge PLACE_AT.square). */
const SQUARE = -3;
const css = (c: readonly [number, number, number]): string =>
  `rgb(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)})`;
const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;

/** The lots being picked for an area (its number; -1: a new one, named `name`). */
export type AreaPicking = { readonly k: number; readonly name: string; readonly lots: Set<number> };

export class PlaceAreasPage {
  /** The area whose lots are being picked on the town (null: none). */
  picking: AreaPicking | null = null;
  /** The area whose "Keep…" choices are open, and the one whose Let go waits on its Yes (null: none). */
  private keepFor: number | null = null;
  private dropping: number | null = null;
  /** A new area's name as it is typed; and what the last order or tap came to. */
  private naming = "";
  private said = "";
  /** An order given (its result: null given, else why not). */
  onOrder: (type: string, args: Record<string, unknown>) => Promise<string | null> = () =>
    Promise.resolve("no town is entered");
  /** The lots to light on the town: each area's, and those being picked (null: put away). */
  onLights: (x: PlaceInspectAreas | null, picking: AreaPicking | null) => void = () => {};
  /** The page drawn again (its owner's). */
  redraw: () => void = () => {};
  private last: PlaceInspectAreas | null = null;

  /** Its page left: what was being picked let go of, its lights put away. */
  leave(): void {
    this.picking = null;
    this.keepFor = this.dropping = null;
    this.said = "";
    this.last = null;
    this.onLights(null, null);
  }
  /** What its owner keys its drawing by: the page drawn again where any of it changed. */
  state(): string {
    return JSON.stringify([
      this.picking ? [this.picking.k, [...this.picking.lots]] : null,
      this.keepFor,
      this.dropping,
      this.said,
    ]);
  }
  /** A tap on the town's lot while its lots are picked: put in or out (false: nothing is being picked). */
  toggle(lot: number): boolean {
    const p = this.picking;
    if (!p) return false;
    if (p.lots.has(lot)) p.lots.delete(lot);
    else p.lots.add(lot);
    this.said = `Lot ${lot} ${p.lots.has(lot) ? "put in" : "taken out"}: ${many(p.lots.size, "lot")} picked.`;
    this.onLights(this.last, p);
    this.redraw();
    return true;
  }
  /** What a tap off the town's lots says, while picking. */
  missed(): void {
    if (!this.picking) return;
    this.said = "Not a lot of the town: tap a lot, or use The square below.";
    this.redraw();
  }

  private give(type: string, args: Record<string, unknown>, done: string): void {
    void this.onOrder(type, args).then((why) => {
      this.said = why ? `Not given: ${why}.` : done;
      this.redraw();
    });
  }
  private key(cls: string, words: string, label: string, act: () => void): HTMLButtonElement {
    const b = el("button", `place-order place-area-key ${cls}`, words);
    b.setAttribute("aria-label", label);
    b.onclick = act;
    return b;
  }

  /** The page's body, as it reads now; `orders` false in a town watched (nothing can be set). */
  body(x: PlaceInspectAreas, orders: boolean): HTMLElement[] {
    this.last = x;
    this.onLights(x, this.picking);
    const out: HTMLElement[] = [el("p", "place-insp-now place-area-words", x.words)];
    if (x.head) out.push(el("p", "place-insp-why place-area-head", x.head));
    if (this.picking) return [...out, ...this.pickingBox(x)];
    if (x.danger && orders) {
      const box = el("div", "place-area-danger");
      box.append(
        el("p", "place-insp-why", x.danger.words),
        this.key(
          "place-area-indoors",
          "🏠 Keep the young indoors",
          `Keep the young indoors ${x.danger.key === "fire" ? "while the fire burns" : x.danger.key === "raid" ? "while raiders are at the gate" : "while the siege lies"}`,
          () =>
            this.give(
              "place.keep",
              { who: "young", area: -1, while: x.danger!.key },
              "The young are kept indoors till it is over.",
            ),
        ),
      );
      out.push(box);
    }
    if (this.said) {
      const s = el("p", "place-insp-why place-area-said", this.said);
      s.setAttribute("role", "status");
      out.push(s);
    }
    for (const a of x.areas) out.push(this.card(x, a, orders));
    if (orders) out.push(this.newBox(x));
    return out;
  }

  private card(
    x: PlaceInspectAreas,
    a: PlaceInspectAreas["areas"][number],
    orders: boolean,
  ): HTMLElement {
    const card = el("div", "place-area-card"),
      head = el("div", "place-area-head"),
      swatch = el("span", "place-area-swatch");
    card.dataset.area = String(a.k);
    if (a.k >= 0) swatch.style.background = css(AREA_SHADES[a.k % AREA_SHADES.length]!);
    else swatch.textContent = "🏠";
    head.append(swatch, el("strong", "place-area-name", a.name));
    card.append(
      head,
      el(
        "p",
        "place-insp-why place-area-lots",
        a.k >= 0 ? `${many(a.lots.length, "lot")}: ${a.lotsWords}` : a.lotsWords,
      ),
    );
    if (a.kept.length) {
      const list = el("div", "place-area-kept");
      for (const w of a.kept) {
        const row = el("div", "place-area-row");
        row.append(el("span", "place-area-who", `${w.words}${w.while ? `, ${w.while}` : ""}`));
        if (orders)
          row.append(
            this.key("place-area-letgo", "Let go", `Let ${w.words} go from ${a.name}`, () =>
              this.give(
                "place.keep",
                { who: w.who, area: null, ...(w.danger ? { while: w.danger } : {}) },
                `${w.words}: let go, they go where they would.`,
              ),
            ),
          );
        list.append(row);
      }
      card.append(list);
    } else card.append(el("p", "place-insp-why place-area-none", "No one is kept to it."));
    if (!orders) return card;
    const keys = el("div", "place-area-keys");
    if (a.k >= 0)
      keys.append(
        this.key("place-area-change", "✏️ Change lots", `Change the lots of ${a.name}`, () => {
          this.picking = { k: a.k, name: a.name, lots: new Set(a.lots) };
          this.said = "";
          this.redraw();
        }),
      );
    keys.append(
      this.key(
        `place-area-keepkey${this.keepFor === a.k ? " on" : ""}`,
        this.keepFor === a.k ? "Keep… ▴" : "Keep… ▾",
        `Keep a group of the town to ${a.name}`,
        () => {
          this.keepFor = this.keepFor === a.k ? null : a.k;
          this.redraw();
        },
      ),
    );
    if (a.k >= 0)
      keys.append(
        this.key(
          "place-area-drop",
          "Let go of it",
          `Let go of ${a.name} and who keeps to it`,
          () => {
            this.dropping = this.dropping === a.k ? null : a.k;
            this.redraw();
          },
        ),
      );
    card.append(keys);
    if (this.keepFor === a.k) {
      const box = el("div", "place-area-groups");
      for (const g of x.groups) {
        const b = this.key(
          "place-area-group",
          `${g.name} (${g.n})`,
          `Keep ${g.name.toLowerCase()} to ${a.name}`,
          () => {
            this.keepFor = null;
            this.give(
              "place.keep",
              { who: g.who, area: a.k },
              `${g.name} kept ${a.k < 0 ? "indoors" : `to ${a.name}`}.`,
            );
          },
        );
        b.dataset.who = g.who;
        box.append(b);
      }
      box.append(
        el(
          "p",
          "place-insp-why",
          "A household, or anyone by name: pick them on the People sheet, then 📍 Area.",
        ),
      );
      card.append(box);
    }
    if (this.dropping === a.k) {
      const box = el("div", "place-area-confirm");
      box.append(
        el(
          "p",
          "place-insp-why",
          `Let go of ${a.name}? ${a.kept.length ? "Who keeps to it goes where they would again." : "No one keeps to it."}`,
        ),
        this.key("place-area-yes", "Let go", `Let go of ${a.name}`, () => {
          this.dropping = null;
          this.give("place.area", { area: a.k, lots: null, name: a.name }, `${a.name}: let go of.`);
        }),
        this.key("place-area-no", "Keep it", "Keep the area", () => {
          this.dropping = null;
          this.redraw();
        }),
      );
      card.append(box);
    }
    return card;
  }

  /** A new area: named, then its lots picked on the town. */
  private newBox(x: PlaceInspectAreas): HTMLElement {
    const box = el("div", "place-area-new"),
      input = el("input", "place-area-input");
    input.type = "text";
    input.maxLength = 32;
    input.placeholder = "Its name, as The Hall's yard";
    input.value = this.naming;
    input.setAttribute("aria-label", "A new area's name");
    input.oninput = () => (this.naming = input.value);
    const make = this.key(
      "place-area-make",
      "➕ New area",
      "Name a new area and pick its lots",
      () => {
        const name = this.naming.trim() || `Area ${x.areas.length}`;
        this.picking = { k: -1, name, lots: new Set() };
        this.naming = "";
        this.said = "";
        this.redraw();
      },
    );
    make.disabled = !!x.full;
    box.append(el("p", "place-insp-label", "A new area"), input, make);
    if (x.full) box.append(el("p", "place-insp-why", x.full));
    return box;
  }

  /** Picking an area's lots: what a tap does, how many are picked, the square, and Done or Cancel. */
  private pickingBox(x: PlaceInspectAreas): HTMLElement[] {
    const p = this.picking!,
      box = el("div", "place-area-picking"),
      square = p.lots.has(SQUARE);
    box.append(
      el("strong", "place-area-name", `Picking the lots of ${p.name}`),
      el(
        "p",
        "place-insp-now place-area-how",
        "Tap a lot on the town to put it in; tap it again to take it out. Lit pale: picked. Done keeps them.",
      ),
      el("p", "place-insp-why place-area-count", `${many(p.lots.size, "lot")} picked`),
    );
    if (this.said) {
      const s = el("p", "place-insp-why place-area-said", this.said);
      s.setAttribute("role", "status");
      box.append(s);
    }
    const keys = el("div", "place-area-keys");
    keys.append(
      this.key(
        `place-area-square${square ? " on" : ""}`,
        square ? "The square: in" : "The square: out",
        square ? "Take the square out of the area" : "Put the square in the area",
        () => {
          if (square) p.lots.delete(SQUARE);
          else p.lots.add(SQUARE);
          this.onLights(x, p);
          this.redraw();
        },
      ),
      this.key("place-area-done", "✔ Done", `Keep these lots for ${p.name}`, () => {
        const lots = [...p.lots].sort((a, b) => a - b);
        this.picking = null;
        this.give(
          "place.area",
          p.k < 0 ? { name: p.name, lots } : { area: p.k, name: p.name, lots },
          `${p.name}: ${many(lots.length, "lot")}.`,
        );
      }),
      this.key("place-area-cancel", "Cancel", "Put the picking away, nothing changed", () => {
        this.picking = null;
        this.said = "";
        this.redraw();
      }),
    );
    box.append(keys);
    return [box];
  }
}
