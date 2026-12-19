// The chrome of a line lived (Live a Line), phone first: along the top, the cell's name (pressed: its page), when in its
// world's dawn it is, a ? that tells what this mode is, the guide, and Wake; under them the deep clock's way to the first
// bodies, the cell's strip (its size, its speed, how thick its world's liquid is to it, and how near it is to dividing),
// what the last thing done came to, and the guide's lesson now. A stick that floats up where the left thumb lands; four
// round acts under the right thumb; What now? beside the stick. Nothing lies over anything: the top's parts are a column,
// and whatever opens over the drop (a page, the daughters, a card, the guide) opens under it and puts the foot away.
// On a desk: W A S D or the arrows, Space, E, F and R the four acts, Esc to close what is open. Comes with the mode's chunk.
import { el } from "./why.ts";

const STICK_R = 52;
/** How far past the stick's rim a thumb drags to run (of its radius). */
const RUN_PAST = 1.6;
const AHEAD: Readonly<Record<string, readonly [number, number]>> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
const ACT_KEYS = ["Space", "KeyE", "KeyF", "KeyR"];

/** Words set only where they change (the chrome is set many times a second). */
export const put = (e: HTMLElement, text: string): void => {
  if (e.textContent !== text) e.textContent = text;
};

export type HudOffer = { icon: string; label: string; can: boolean; words: string };
/** A goal on the top's checklist: its icon, its count in a few characters, met or not, the generation's dare or not. */
export type HudGoal = {
  icon: string;
  text: string;
  done: boolean;
  dare?: boolean;
  missed?: boolean;
  title: string;
};

export class LineHud {
  readonly element = el("div", "line-hud");
  readonly top = el("div", "line-top");
  readonly bar = el("div", "line-bar");
  readonly name = el("button", "line-name");
  readonly when = el("span", "line-when");
  readonly help = el("button", "line-help", "?");
  readonly guideButton = el("button", "line-guide-button", "📘 Guide");
  readonly wake = el("button", "line-wake", "☀️ Wake");
  /** The stage's way on: its bar (the share of the stage earned), the step it earns, and its goals as a checklist. */
  readonly clock = el("button", "line-clock");
  private readonly clockFill = el("span", "line-clock-fill");
  private readonly clockWords = el("span", "line-clock-words");
  private readonly chips = el("span", "line-chips");
  /** On a phone, the latest told words in the bar's own line a while (the checklist and the told line folded into it). */
  private readonly clockTold = el("span", "line-clock-told");
  private toldTimer = 0;
  /** On a phone, the bar's fold: its checklist and the told line opened under it, or folded into its one line. */
  readonly fold = el("button", "line-fold", "▾");
  private readonly clockRow = el("div", "line-clock-row");
  /** A goal of the step that is a place to go: an arrow at the drop's edge, pointing the way. */
  private readonly towardEl = el("div", "line-toward");
  private chipsSaid = "";
  readonly strip = el("div", "line-strip");
  private readonly stripWords = el("span", "line-strip-words");
  private readonly full = el("span", "line-full");
  private readonly fullFill = el("span", "line-full-fill");
  /** How much of the cell is left to a hunter's grip (shown only while it is gripped), and the hurt's red flash. */
  private readonly grip = el("span", "line-grip");
  private readonly gripFill = el("span", "line-grip-fill");
  private readonly flash = el("div", "line-flash");
  readonly stripHelp = el("button", "line-help line-strip-help", "?");
  readonly told = el("div", "line-told");
  /** The guide's lesson now, in the top's column (ui/line-guide.ts fills it). */
  readonly coach = el("div", "line-coach");
  readonly foot = el("div", "line-foot");
  readonly zone = el("div", "line-stick-zone");
  private readonly hint = el("span", "line-stick-hint", "Drag here to swim");
  readonly now = el("button", "line-now", "💡 What now?");
  readonly nowSaid = el("div", "line-now-said");
  private readonly base = el("div", "line-stick");
  private readonly knob = el("span", "line-knob");
  readonly acts: HTMLButtonElement[] = [];
  private readonly actsBox = el("div", "line-acts");
  /** Whatever opens over the drop: a page, the daughters, a card, the guide's list. */
  readonly layer = el("div", "line-layer");
  private push = { x: 0, y: 0 };
  /**
   * Whether the hand runs: the thumb dragged well past the stick's rim (RUN_PAST of its radius), or Shift held with the
   * keys. A beast walks to get about and runs to chase or flee, at three times the food (view/meadow.ts): a stick that
   * ran at any full push, and keys that always did, starved the bodies played (2026-11-29).
   */
  private dash = false;
  private shift = false;
  private held: { id: number; x0: number; y0: number } | null = null;
  private readonly keys = new Set<string>();
  private pressed: number[] = [];
  private pinch = 1;
  /** The fingers on the scene now (a phone's), and the pinch begun when a second came down: their spread then, the eye's. */
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private pinchFrom: { d: number; z: number } | null = null;
  onSceneTap: (x: number, y: number) => void = () => {};
  onWake: () => void = () => {};
  onHelp: () => void = () => {};
  onName: () => void = () => {};
  onGuide: () => void = () => {};
  onNow: () => void = () => {};
  onStripHelp: () => void = () => {};
  /** The stage's bar pressed: its goals' page. */
  onGoals: () => void = () => {};
  /** A key while the mode is on that is not the stick's or an act's (Escape, a ? …): true if taken. */
  onKey: (code: string) => boolean = () => false;
  private readonly key = (e: KeyboardEvent) => {
    if (this.element.hidden) return;
    // (Nothing of the god game's keys while a line is lived: its clock and its scales wait as they were.)
    e.stopImmediatePropagation();
    // (Typed into a field of the mode's, a name: the letters are the field's, not the stick's or an act's.)
    const at = e.target as HTMLElement | null;
    if (at && (at.tagName === "INPUT" || at.tagName === "TEXTAREA")) return;
    const down = e.type === "keydown";
    this.shift = e.shiftKey;
    if (AHEAD[e.code]) {
      e.preventDefault();
      if (down) this.keys.add(e.code);
      else this.keys.delete(e.code);
      return;
    }
    if (!down) return;
    const slot = ACT_KEYS.indexOf(e.code);
    if (slot >= 0) {
      e.preventDefault();
      if (!e.repeat && !this.element.classList.contains("modal")) this.strike(slot);
      return;
    }
    if (this.onKey(e.code)) e.preventDefault();
  };
  private readonly blur = () => {
    this.keys.clear();
    this.fingers.clear();
    this.pinchFrom = null;
    this.shift = false;
    this.release();
  };

  constructor(parent: HTMLElement) {
    this.element.hidden = true;
    this.name.title = "Your cell's page";
    this.help.title = "What this mode is";
    this.help.setAttribute("aria-label", "What this mode is");
    this.guideButton.title = "The guide: what to do, step by step";
    this.wake.title = "Wake: back to your world, exactly as you left it";
    this.stripHelp.title = "What these numbers mean";
    this.stripHelp.setAttribute("aria-label", "What these numbers mean");
    const right = el("span", "line-bar-keys");
    right.append(this.help, this.guideButton, this.wake);
    const who = el("span", "line-who");
    who.append(this.name, this.when);
    this.bar.append(who, right);
    this.clock.title = "Your line's way on: what it must do to earn its next step";
    this.chips.hidden = true;
    this.clock.append(this.clockFill, this.clockWords, this.clockTold, this.chips);
    this.fold.title = "Open the checklist and what was last told";
    this.fold.setAttribute("aria-label", "Open the checklist and what was last told");
    this.fold.setAttribute("aria-expanded", "false");
    this.fold.onclick = () => {
      const open = !this.top.classList.contains("open");
      this.top.classList.toggle("open", open);
      put(this.fold, open ? "▴" : "▾");
      this.fold.setAttribute("aria-expanded", String(open));
    };
    this.clockRow.append(this.clock, this.fold);
    this.towardEl.hidden = true;
    this.full.append(this.fullFill);
    this.grip.append(this.gripFill);
    this.grip.hidden = true;
    const stripLine = el("span", "line-strip-line");
    stripLine.append(this.stripWords, this.full, this.grip);
    this.strip.append(stripLine, this.stripHelp);
    this.coach.hidden = true;
    this.element.append(this.flash);
    this.top.append(this.bar, this.clockRow, this.strip, this.told, this.coach);
    for (let slot = 0; slot < 4; slot++) {
      const b = el("button", `line-act line-act-${slot}`);
      b.append(el("span", "line-act-icon"), el("span", "line-act-label"));
      // Wait for the completed tap. Opening the picker on pointerdown lets
      // Chromium send the same tap’s click to a daughter underneath.
      b.addEventListener("pointerdown", (e) => e.stopPropagation());
      b.addEventListener("click", () => this.strike(slot));
      this.acts.push(b);
      this.actsBox.append(b);
    }
    this.base.append(this.knob);
    this.base.hidden = true;
    this.zone.append(this.hint);
    this.nowSaid.hidden = true;
    this.foot.append(this.zone, this.now, this.nowSaid, this.actsBox, this.base);
    this.layer.hidden = true;
    this.element.append(this.top, this.towardEl, this.foot, this.layer);
    this.wake.onclick = () => this.onWake();
    this.help.onclick = () => this.onHelp();
    this.name.onclick = () => this.onName();
    this.guideButton.onclick = () => this.onGuide();
    this.now.onclick = () => this.onNow();
    this.stripHelp.onclick = () => this.onStripHelp();
    this.clock.onclick = () => this.onGoals();
    // The stick: where the thumb comes down in its zone, a knob pushed as far as it is dragged.
    let tap = false;
    this.zone.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (this.held || this.fingers.size > 1 || e.button !== 0) return;
      if (e.isTrusted) this.zone.setPointerCapture(e.pointerId);
      tap = true;
      this.held = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
      this.base.hidden = false;
      this.base.style.transform = `translate(${e.clientX - STICK_R}px, ${e.clientY - STICK_R}px)`;
      this.knob.style.transform = "";
      this.hint.hidden = true;
    });
    const move = (e: PointerEvent) => {
      if (!this.held || e.pointerId !== this.held.id) return;
      const dx = e.clientX - this.held.x0,
        dy = e.clientY - this.held.y0,
        l = Math.hypot(dx, dy),
        k = l > STICK_R ? STICK_R / l : 1;
      if (l > 8) tap = false;
      this.push = { x: (dx * k) / STICK_R, y: (dy * k) / STICK_R };
      this.dash = l > STICK_R * RUN_PAST;
      this.knob.classList.toggle("run", this.dash);
      this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    };
    const up = (e: PointerEvent) => {
      if (this.held && e.pointerId === this.held.id) {
        const hit =
          tap &&
          e.type === "pointerup" &&
          Math.hypot(e.clientX - this.held.x0, e.clientY - this.held.y0) < 9;
        this.release();
        if (hit) this.onSceneTap(e.clientX, e.clientY);
      }
    };
    this.zone.addEventListener("lostpointercapture", up);
    this.element.addEventListener("pointermove", move);
    for (const end of ["pointerup", "pointercancel"])
      this.element.addEventListener(end, (e) => up(e as PointerEvent));
    // (A wheel, or two fingers, stand the eye off or draw it near. Read on the window: over the scene beside the stick's
    // zone the wheel reaches the canvas, not the HUD, and a desktop's wheel did nothing there, 2026-12-01, the play tool.)
    addEventListener(
      "wheel",
      (e) => {
        if (this.element.hidden || (e.target as HTMLElement | null)?.closest?.(".line-layer"))
          return;
        e.preventDefault();
        this.pinch = Math.max(
          0.55,
          Math.min(1.8, this.pinch * Math.exp(Math.sign(e.deltaY) * 0.12)),
        );
      },
      { passive: false },
    );
    // (Two fingers on the scene: spread to draw the eye near, pinched to stand it off. A finger that was on the stick
    // lets the stick go. Read on the window, since the scene beside the stick's zone takes no touch of the HUD's own.)
    const finger = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || this.element.hidden) return false;
      const t = e.target as HTMLElement | null;
      return !t?.closest?.(".line-layer, .line-hud button");
    };
    const spread = () => {
      const [a, b] = [...this.fingers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) || 1 : 1;
    };
    addEventListener(
      "pointerdown",
      (e) => {
        if (!finger(e)) return;
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.fingers.size === 2) {
          if (this.held) this.release();
          this.pinchFrom = { d: spread(), z: this.pinch };
        }
      },
      true,
    );
    addEventListener(
      "pointermove",
      (e) => {
        if (!this.fingers.has(e.pointerId)) return;
        this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.pinchFrom && this.fingers.size >= 2)
          this.pinch = Math.max(
            0.55,
            Math.min(1.8, (this.pinchFrom.z * this.pinchFrom.d) / spread()),
          );
      },
      true,
    );
    for (const end of ["pointerup", "pointercancel"])
      addEventListener(
        end,
        (e) => {
          this.fingers.delete((e as PointerEvent).pointerId);
          if (this.fingers.size < 2) this.pinchFrom = null;
        },
        true,
      );
    this.element.addEventListener("contextmenu", (e) => e.preventDefault());
    parent.append(this.element);
    // (How tall the top's column stands: what opens over the drop opens under it.)
    if (typeof ResizeObserver !== "undefined")
      new ResizeObserver(() =>
        this.element.style.setProperty(
          "--line-top",
          `${Math.ceil(this.top.getBoundingClientRect().bottom)}px`,
        ),
      ).observe(this.top);
  }

  private strike(slot: number): void {
    this.pressed.push(slot);
    const b = this.acts[slot]!;
    b.classList.remove("struck");
    void b.offsetWidth;
    b.classList.add("struck");
  }

  private release(): void {
    this.held = null;
    this.push = { x: 0, y: 0 };
    this.dash = false;
    this.knob.classList.remove("run");
    this.base.hidden = true;
  }

  show(): void {
    this.element.hidden = false;
    addEventListener("keydown", this.key, true);
    addEventListener("keyup", this.key, true);
    addEventListener("blur", this.blur);
  }

  hide(): void {
    this.element.hidden = true;
    removeEventListener("keydown", this.key, true);
    removeEventListener("keyup", this.key, true);
    removeEventListener("blur", this.blur);
    this.blur();
    this.pressed = [];
    this.layerOpen(null);
    this.toward(null);
  }

  /** How far the eye is stood off, by the wheel (1: as it was set). */
  get zoom(): number {
    return this.pinch;
  }

  /** The stick's push now (x to the right, y down the screen, each -1 … 1): the thumb's, else the keys'. */
  stick(): { x: number; y: number; run: boolean } {
    let { x, y } = this.push,
      run = this.dash;
    if (!x && !y) {
      for (const k of this.keys) {
        const a = AHEAD[k]!;
        x += a[0];
        y += a[1];
      }
      run = this.shift && this.keys.size > 0;
    }
    const l = Math.hypot(x, y);
    return l > 1 ? { x: x / l, y: y / l, run } : { x, y, run };
  }

  /** The acts pressed since last asked (their places), the first first. */
  takePressed(): number[] {
    const p = this.pressed;
    this.pressed = [];
    return p;
  }

  /** The four acts as they stand: each its icon, label, whether it can be done, and what it would do or why not. */
  offers(list: readonly HudOffer[]): void {
    list.forEach((o, i) => {
      const b = this.acts[i];
      if (!b) return;
      put(b.firstElementChild as HTMLElement, o.icon);
      put(b.lastElementChild as HTMLElement, o.label);
      if (b.title !== o.words) b.title = o.words;
      b.setAttribute("aria-label", `${o.label}: ${o.words}`);
      b.classList.toggle("cannot", !o.can);
    });
  }

  /** Held by a later stage's top (far): the stage under it does not write over it. */
  private far = false;
  /**
   * The top as a later stage tells it (the realm's year, its stars; null: given back to the stage under it): its name, when,
   * its bar (0 … 1) and its words, its strip's words and meter (0 … 1) and what the meter is.
   */
  farTop(
    top: {
      name: string;
      when: string;
      through: number;
      words: string;
      strip: string;
      full: number;
      meter: string;
      goals?: readonly HudGoal[];
    } | null,
  ): void {
    this.far = false;
    if (!top) return;
    this.toward(null);
    this.head(top.name, top.when, top.through, top.words);
    this.goals(top.goals ?? []);
    this.cell(top.strip, top.full);
    this.full.classList.remove("ready");
    this.full.title = top.meter;
    this.far = true;
  }

  /** The top's words: the cell's name, when it is, the clock's way (0 … 1) to the first bodies and its words. */
  head(name: string, when: string, through: number, clockWords: string): void {
    if (this.far) return;
    // (Its › kept with its last word: a name wrapped on a phone does not leave it alone on a line.)
    put(this.name, `🧬 ${name} ›`);
    put(this.when, when);
    const w = `${Math.round(Math.max(0, Math.min(1, through)) * 1000) / 10}%`;
    if (this.clockFill.style.width !== w) this.clockFill.style.width = w;
    put(this.clockWords, clockWords);
  }

  /**
   * The step's goals as a checklist under its bar: each its icon and its count, ticked when met; the generation's dare
   * last, marked as its own. Drawn only when it changes.
   */
  goals(list: readonly HudGoal[]): void {
    if (this.far) return;
    const said = JSON.stringify(list);
    if (said === this.chipsSaid) return;
    this.chipsSaid = said;
    this.chips.hidden = !list.length;
    this.chips.replaceChildren(
      ...list.map((g) => {
        const c = el(
          "span",
          `line-chip${g.done ? " done" : ""}${g.dare ? " dare" : ""}${g.missed ? " missed" : ""}`,
          `${g.done ? "✓" : g.missed ? "✗" : g.icon} ${g.text}`,
        );
        c.title = g.title;
        return c;
      }),
    );
  }

  /** The strip: its words, and how near it is to dividing (0 … 1). */
  cell(words: string, full: number): void {
    if (this.far) return;
    put(this.stripWords, words);
    const w = `${Math.round(Math.max(0, Math.min(1, full)) * 100)}%`;
    if (this.fullFill.style.width !== w) this.fullFill.style.width = w;
    this.full.classList.toggle("ready", full >= 1);
    this.full.title = full >= 1 ? "Full: you can divide" : `${w} of the way to dividing`;
  }

  /** How whole the cell is in a hunter's grip (1: free, hidden), and how fresh its hurt is (0 … 1): the screen flashes red. */
  health(whole: number, hurt: number): void {
    const gripped = whole < 0.999;
    if (this.grip.hidden === gripped) this.grip.hidden = !gripped;
    if (gripped) this.gripFill.style.width = `${Math.round(Math.max(0, whole) * 100)}%`;
    const o = (Math.round(hurt * 20) / 20).toString();
    if (this.flash.style.opacity !== o) this.flash.style.opacity = o;
  }

  /** The meter filled: it pops. */
  pop(): void {
    this.full.classList.remove("pop");
    void this.full.offsetWidth;
    this.full.classList.add("pop");
  }

  say(words: string, good = true): void {
    put(this.told, words);
    this.told.classList.toggle("bad", !good);
    // (On a phone, folded: told in the bar's own line for five seconds, then its goal again.)
    put(this.clockTold, words);
    this.clockTold.classList.toggle("bad", !good);
    this.clock.classList.toggle("telling", !!words);
    clearTimeout(this.toldTimer);
    if (words)
      this.toldTimer = window.setTimeout(() => this.clock.classList.remove("telling"), 5000);
  }

  /**
   * The arrow at the drop's edge toward a goal that is a place to go (null: none): at its top edge for a place above, its
   * foot for one below, its words beside it.
   */
  toward(t: { words: string; dx: number; dy: number } | null): void {
    this.towardEl.hidden = !t;
    if (!t) return;
    // (At the screen's edge it points across: the top or the foot, or a side where it lies more across than up.)
    const across = Math.abs(t.dx) > Math.abs(t.dy) * 1.2,
      side = across ? (t.dx > 0 ? "right" : "left") : t.dy < 0 ? "up" : "down",
      arrows = ["➡", "↘", "⬇", "↙", "⬅", "↖", "⬆", "↗"],
      glyph = arrows[(Math.round(Math.atan2(t.dy, t.dx) / (Math.PI / 4)) + 8) % 8]!;
    this.towardEl.classList.toggle("down", side === "down");
    this.towardEl.classList.toggle("left", side === "left");
    this.towardEl.classList.toggle("right", side === "right");
    put(this.towardEl, side === "right" ? `${t.words} ${glyph}` : `${glyph} ${t.words}`);
  }

  /** What What now? said (null: put away). */
  nowWords(words: string | null): void {
    this.nowSaid.hidden = words === null;
    if (words !== null) put(this.nowSaid, words);
  }

  /** Something opened over the drop (null: closed): the foot put away while it stands. */
  layerOpen(e: HTMLElement | null): void {
    this.layer.hidden = !e;
    this.layer.replaceChildren(...(e ? [e] : []));
    this.element.classList.toggle("modal", !!e);
    if (e) this.release();
  }

  get modal(): boolean {
    return !this.layer.hidden;
  }

  /** Words under the stick's zone (empty: none, once it has been used). */
  hintWords(words: string): void {
    put(this.hint, words);
    this.hint.hidden = !words;
  }
}
