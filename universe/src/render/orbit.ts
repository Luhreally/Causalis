// An orbit camera for mouse, touch and keys, steered as a builder's camera is (asked for
// 2026-09-28: "like the Sims 3"). Over a flat land a drag takes hold of the ground and moves
// it (one finger, or the left button); the right or middle button (or Alt or Ctrl with the
// left) turns and tilts; two fingers pinch to zoom, twist to turn and move up or down
// together to tilt. About a globe a drag turns it, held as its face is held. W A S D (or the
// arrows) go, Q and E turn, R and F tilt, + and − (or Z and X) zoom, Shift hurries (view/
// steer.ts). A tap (a press that barely moves) picks. A zoom goes toward what is under the
// pointer (Phase 10 M95), and the zoom that goes on through to the next scale goes into it.
// It turns by itself when left alone only if asked to (its drift).
import * as pc from "playcanvas";
import {
  BEYOND,
  HANDED,
  STILL,
  asked,
  climbAt,
  ease,
  eyeAmongSpires,
  flightAt,
  globeDrag,
  grabbed,
  steerKey,
  steerView,
  still,
  towardOnFlat,
  towardOnGlobe,
  zoomStep,
  type OrbitView,
  type Steer,
  type SteerAction,
} from "../view/index.ts";
import type { Stage } from "./stage.ts";

export type OrbitOptions = {
  readonly distance: number;
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly pitch: number;
  /** Pitch limits in degrees (defaults: looking down at a table, -85 to -8). */
  readonly minPitch?: number;
  readonly maxPitch?: number;
  /** Degrees per second the camera drifts when left alone. */
  readonly drift?: number;
  readonly onTap: (x: number, y: number) => void;
};

/** A point of the scene. */
type Point = { readonly x: number; readonly y: number; readonly z: number };

/** How near the camera sees, as the stage sets it: all but where the rig cuts what stands in its way. */
const NEAR = 0.1;

/**
 * How long a finger rests before it is a hold (ms), and how far it may wander meanwhile (CSS px): a
 * finger held still on the scene is a phone's mouse at rest, its tip shown, and lifting it opens nothing.
 */
const HOLD_MS = 420,
  HOLD_SLOP = 10;

export class OrbitRig {
  yaw = 30;
  pitch: number;
  distance: number;
  readonly target = new pc.Vec3(0, 0, 0);
  private options: OrbitOptions;
  /** Each pointer down: where it was and began, and whether it turns (else it takes hold of the ground). */
  private readonly pointers = new Map<
    number,
    {
      x: number;
      y: number;
      startX: number;
      startY: number;
      turn: boolean;
      tap: boolean;
      paint: boolean;
      /** Held still long enough to be a hover (a touch only): it moves the tip, not the view. */
      hold: boolean;
    }
  >();
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  /**
   * Told of a finger held still on the scene (a phone's hover, 2026-11-15): where it rests in
   * client pixels as it begins, as it slides while held, and when it lifts.
   */
  onHold: ((x: number, y: number, phase: "start" | "move" | "end") => void) | null = null;
  /** Whether a finger is held as a hover now. */
  get holding(): boolean {
    for (const p of this.pointers.values()) if (p.hold) return true;
    return false;
  }
  private pinch = 0;
  /** Two fingers' angle and middle height, last seen (a twist turns; moved up or down together, a tilt). */
  private twist: { angle: number; midY: number } | null = null;
  /** The keys held (what each asks), whether Shift is, and the velocity eased toward them. */
  private readonly held = new Set<SteerAction>();
  private hurry = false;
  private velocity: Steer = STILL;
  /** Whether the keys steer it (a page may keep them for itself). */
  keys = true;
  /** An optional one-pointer tool. A second finger cancels its stroke and takes the camera. */
  brush: {
    start(x: number, y: number): boolean;
    move(x: number, y: number): void;
    end(): void;
    cancel(): void;
  } | null = null;
  /** Told when the viewer moves the view on (a person followed is let go). */
  onLetGo: (() => void) | null = null;
  /**
   * Whether a finger's drag over the land lets a person followed go and takes the ground, as it does with no one
   * followed (the town's eye, asked 2026-11-26: on a phone the drag turned about the one followed, and nothing but a key
   * let them go). Off: a drag turns about them (the god game's).
   */
  dragLetsGo = false;
  /** True once the viewer has zoomed by hand; fitting then leaves the distance alone. */
  userZoomed = false;
  /**
   * Called as the viewer pushes on past the nearest or the farthest view (M88): the zoom
   * goes through to the next scale in, or out.
   */
  onBeyond: ((way: "in" | "out") => void) | null = null;
  /** How far past an edge the viewer has pushed (the log of the zoom asked beyond it), and which. */
  private beyond = 0;
  private beyondWay: "in" | "out" = "out";
  /**
   * The point of the scene under a screen point (CSS pixels), for zooming toward it; null
   * where it has none (the sky past a globe's rim). Each scale sets its own.
   */
  anchor: ((x: number, y: number) => Point | null) | null = null;
  /** Whether the scene is a globe about the target (turned toward the point) or flat (slid). */
  round = false;
  /**
   * How far a globe's view leans back from looking straight down on its face (degrees; Phase 38
   * M195: a war watched low over the land, its hosts seen from the side, not from above). The eye
   * is tipped back about the point of the face under it (the globe's radius 1), as high over it,
   * that point still in the middle and the horizon level.
   */
  lean = 0;
  /**
   * A way along the globe's face that a leaning eye looks across (a host's march, M195: the two
   * hosts side by side on the screen, not one behind the other); null: it looks the way the
   * screen's top is. Swung to as it changes, from the side of it nearer where it looks already.
   */
  across: Point | null = null;
  /** Which way along the face the leaning eye looks now (swung toward what it is asked). */
  private looking: pc.Vec3 | null = null;
  /** How far from its middle the target may slide on a flat scene (x and z), if bounded. */
  bounds: { readonly x: number; readonly z: number; readonly reach: number } | null = null;
  /** Whether it looks into a town of spires: it comes in over them, what stands in its way cut (Phase 66). */
  spires = false;
  /**
   * Landed by a take-back among tall homes (takeBack's `tall`): what stands between the eye and the street cut away as
   * among spires, till the scale is left; a town of spires has it anyway.
   */
  private tallHere = false;
  /** Whether it has the camera (free roam takes it, Phase 10 M98: then it neither moves nor listens). */
  enabled = true;
  /** Something kept in the middle as it moves (a person followed, M94); null: nothing. */
  follow: (() => Point | null) | null = null;
  /** A flight under way (M94): from where to where, how far along, how long it takes. */
  private flight: {
    from: OrbitView;
    to: OrbitView;
    t: number;
    seconds: number;
    /** Taken back from an eye (takeBack): it climbs first, then is drawn across (view/zoom.ts climbAt). */
    climb?: boolean;
  } | null = null;
  /**
   * Taken back from an eye that held the camera (takeBack): its field of view eased back to the rig's, and the framing
   * below what covers the top let in, over the flight's time; a touch that ends the flight does not end these.
   */
  private settling: {
    t: number;
    k: number;
    /** How much of the eye's cut is held still: all while it climbs, let go as it is drawn across. */
    held: number;
    seconds: number;
    fov: { from: number; to: number } | null;
    near: number;
  } | null = null;
  /** How much of the framing below what covers the top is let in (1: all; less while settling). */
  private framing = 1;
  /**
   * Until when (performance.now(), ms) the wheel goes unheeded: a zoom carried through to the next
   * scale goes no further in it — what is left of the turn of the wheel is spent.
   */
  private hushed = 0;
  /** The point the last zoom went toward (in the scene), for going through into what is there. */
  aimed: Point | null = null;
  /** And where on the screen (CSS pixels) it was aimed from. */
  pointer: { readonly x: number; readonly y: number } | null = null;
  /**
   * The shares of the screen's height covered from the top (a bar of buttons) and from the
   * bottom (a sheet): the subject is framed in the band between, as a phone's screen is
   * mostly bar and sheet.
   */
  covered: () => { top: number; bottom: number } = () => ({ top: 0, bottom: 0 });
  private idle = 0;
  private readonly element: HTMLElement;
  private readonly listeners: [string, (e: Event) => void][] = [];

  constructor(stage: Stage, element: HTMLElement, options: OrbitOptions) {
    this.options = options;
    this.pitch = options.pitch;
    this.distance = options.distance;
    this.element = element;
    element.style.touchAction = "none";
    const on = <E extends Event>(type: string, fn: (e: E) => void) => {
      const f = (e: Event) => {
        if (this.enabled) (fn as (e: Event) => void)(e);
      };
      element.addEventListener(type, f, { passive: false });
      this.listeners.push([type, f]);
    };
    on<PointerEvent>("pointerdown", (e) => {
      this.flight = null;
      element.setPointerCapture(e.pointerId);
      // (Over a flat land a first finger or the left button takes hold of the ground; the
      // right or middle button, Alt or Ctrl with the left, or a person followed, turns.)
      const turn =
        !this.bounds ||
        e.button === 1 ||
        e.button === 2 ||
        e.altKey ||
        e.ctrlKey ||
        (this.follow !== null && !this.dragLetsGo);
      const rect = element.getBoundingClientRect(),
        paint =
          this.pointers.size === 0 &&
          e.button === 0 &&
          !e.altKey &&
          !e.ctrlKey &&
          (this.brush?.start(e.clientX - rect.left, e.clientY - rect.top) ?? false);
      this.pointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        turn,
        tap: true,
        paint,
        hold: false,
      });
      this.stopHold();
      // A finger alone, not painting, held still a moment: a hover.
      if (e.pointerType !== "mouse" && this.pointers.size === 1 && !paint && this.onHold) {
        const id = e.pointerId;
        this.holdTimer = setTimeout(() => {
          this.holdTimer = null;
          const p = this.pointers.get(id);
          if (
            !p ||
            this.pointers.size !== 1 ||
            Math.hypot(p.x - p.startX, p.y - p.startY) >= HOLD_SLOP
          )
            return;
          p.hold = true;
          p.tap = false;
          navigator.vibrate?.(8);
          this.onHold?.(p.x, p.y, "start");
        }, HOLD_MS);
      }
      // A pinch or twist never becomes a tap when the last finger comes up.
      if (this.pointers.size > 1) {
        this.endHolds();
        if ([...this.pointers.values()].some((p) => p.paint)) this.brush?.cancel();
        for (const p of this.pointers.values()) {
          p.tap = false;
          p.paint = false;
        }
      }
      this.pinch = this.spread();
      this.twist = this.fingers();
      this.idle = 0;
    });
    // (The middle button would scroll the page by itself; the right, open a menu.)
    on<MouseEvent>("mousedown", (e) => {
      if (e.button === 1) e.preventDefault();
    });
    on<MouseEvent>("contextmenu", (e) => e.preventDefault());
    on<PointerEvent>("pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const fromX = p.x,
        fromY = p.y,
        dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (p.hold) {
        this.onHold?.(p.x, p.y, "move");
        return;
      }
      if (p.paint) {
        const rect = element.getBoundingClientRect();
        this.brush?.move(p.x - rect.left, p.y - rect.top);
        return;
      }
      if (Math.hypot(p.x - p.startX, p.y - p.startY) >= 6) p.tap = false;
      if (this.pointers.size === 1) {
        // (A drag, not a tap, over the land: one followed is let go, where a drag may.)
        if (!p.turn && !p.tap && this.follow && this.dragLetsGo) {
          this.follow = null;
          this.onLetGo?.();
        }
        if (p.turn) this.turnBy(dx, dy);
        else this.grab(fromX, fromY, e.clientX, e.clientY);
      } else if (this.pointers.size === 2) {
        const spread = this.spread(),
          [a, b] = [...this.pointers.values()],
          rect = element.getBoundingClientRect();
        if (this.pinch > 0)
          this.zoom(
            this.pinch / spread,
            (a!.x + b!.x) / 2 - rect.left,
            (a!.y + b!.y) / 2 - rect.top,
          );
        // A twist turns the view with the fingers; both moved up or down (the fingers not
        // spreading) tilt a flat land's.
        const f = this.fingers();
        if (f && this.twist) {
          let turned = f.angle - this.twist.angle;
          if (turned > Math.PI) turned -= 2 * Math.PI;
          else if (turned < -Math.PI) turned += 2 * Math.PI;
          this.yaw -= (turned * 180) / Math.PI;
          const rise = f.midY - this.twist.midY;
          if (this.bounds && Math.abs(spread - this.pinch) < Math.abs(rise) * 0.5)
            this.pitch = this.tilted(this.pitch - rise * 0.3);
        }
        this.twist = f;
        this.pinch = spread;
      }
      this.idle = 0;
    });
    const up = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      this.stopHold();
      if (p?.hold) this.onHold?.(e.clientX, e.clientY, "end");
      this.pointers.delete(e.pointerId);
      if (p?.paint) this.brush?.end();
      if (
        p &&
        !p.paint &&
        p.tap &&
        this.pointers.size === 0 &&
        Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < 6
      ) {
        const rect = element.getBoundingClientRect();
        this.options.onTap(e.clientX - rect.left, e.clientY - rect.top);
      }
      this.pinch = this.spread();
      this.twist = this.fingers();
    };
    on<PointerEvent>("pointerup", up);
    on<PointerEvent>("pointercancel", (e) => {
      if (this.pointers.get(e.pointerId)?.paint) this.brush?.cancel();
      this.stopHold();
      if (this.pointers.get(e.pointerId)?.hold) this.onHold?.(e.clientX, e.clientY, "end");
      this.pointers.delete(e.pointerId);
      this.pinch = this.spread();
      this.twist = this.fingers();
    });
    on<PointerEvent>("lostpointercapture", (e) => {
      if (this.pointers.get(e.pointerId)?.paint) {
        // WebKit can release a completed touch's capture before delivering its pointerup
        // to the canvas. Preserve that completed stroke; a capture lost while still pressed
        // is a cancellation, as is an explicit pointercancel.
        if (e.buttons === 0) this.brush?.end();
        else this.brush?.cancel();
      }
      if (this.pointers.get(e.pointerId)?.hold) this.onHold?.(e.clientX, e.clientY, "end");
      this.pointers.delete(e.pointerId);
      this.pinch = this.spread();
      this.twist = this.fingers();
    });
    on<WheelEvent>("wheel", (e) => {
      e.preventDefault();
      if (performance.now() < this.hushed) return;
      this.flight = null;
      const rect = element.getBoundingClientRect();
      this.zoom(Math.exp(e.deltaY * 0.001), e.clientX - rect.left, e.clientY - rect.top);
      this.idle = 0;
    });
    // The keys: held, each asks a way; Shift hurries. (Not while a field is typed in, nor with
    // Ctrl or the command key — those are the browser's — nor the arrows over a page read.)
    const key = (e: KeyboardEvent, down: boolean) => {
      const a = steerKey(e);
      this.hurry = e.shiftKey;
      if (!a) return;
      if (!down) {
        this.held.delete(a);
        return;
      }
      if (!this.enabled || !this.keys || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (/^(Arrow|Page)/.test(e.code) && t?.closest?.(".inspector, .page-window, .palette"))
        return;
      this.held.add(a);
      this.flight = null;
      this.idle = 0;
      e.preventDefault();
    };
    const down = (e: Event) => key(e as KeyboardEvent, true),
      lift = (e: Event) => key(e as KeyboardEvent, false),
      blur = () => this.held.clear();
    addEventListener("keydown", down);
    addEventListener("keyup", lift);
    addEventListener("blur", blur);
    this.windowListeners.push(["keydown", down], ["keyup", lift], ["blur", blur]);
    stage.onUpdate((dt) => this.update(stage, dt));
  }

  private readonly windowListeners: [string, EventListener][] = [];

  /** Turn and tilt by a drag of so many pixels (about a globe, less the nearer its face). */
  private turnBy(dx: number, dy: number): void {
    const k = this.round ? globeDrag(this.distance) : 0.3;
    this.yaw -= dx * k;
    this.pitch = this.tilted(this.pitch - dy * k * (this.round ? 1 : 0.83));
  }

  private tilted(pitch: number): number {
    return Math.max(this.options.minPitch ?? -85, Math.min(this.options.maxPitch ?? -8, pitch));
  }

  /** No hold is waiting to begin. */
  private stopHold(): void {
    if (this.holdTimer) clearTimeout(this.holdTimer);
    this.holdTimer = null;
  }

  /** Each finger held as a hover is let go (a second finger takes the view). */
  private endHolds(): void {
    this.stopHold();
    for (const p of this.pointers.values())
      if (p.hold) {
        p.hold = false;
        this.onHold?.(p.x, p.y, "end");
      }
  }

  /**
   * The ground under a pointer taken hold of, moved from one screen point to another: the
   * point that was under it comes under it again (past the horizon, where nothing is under
   * it, the land slides by the screen's own measure).
   */
  private grab(fromX: number, fromY: number, toX: number, toY: number): void {
    const rect = this.element.getBoundingClientRect(),
      a = this.anchor?.(fromX - rect.left, fromY - rect.top) ?? null,
      b = this.anchor?.(toX - rect.left, toY - rect.top) ?? null;
    let t: { x: number; y: number; z: number };
    if (a && b) t = grabbed(this.target, a, b, this.bounds);
    else {
      const k = (this.distance * 1.4) / Math.max(1, rect.height),
        yaw = (this.yaw * Math.PI) / 180,
        dx = (toX - fromX) * k,
        dy = (toY - fromY) * k;
      // (Dragged right, the land goes right: the middle goes left; dragged down, it comes near.)
      t = grabbed(
        this.target,
        { x: 0, y: 0, z: 0 },
        {
          x: Math.cos(yaw) * dx - Math.sin(yaw) * dy,
          y: 0,
          z: -Math.sin(yaw) * dx - Math.cos(yaw) * dy,
        },
        this.bounds,
      );
    }
    this.target.set(t.x, t.y, t.z);
  }

  /** Two fingers' angle and the height of their middle (null: not two). */
  private fingers(): { angle: number; midY: number } | null {
    const ps = [...this.pointers.values()];
    if (ps.length !== 2) return null;
    const [a, b] = ps as [(typeof ps)[number], (typeof ps)[number]];
    return { angle: Math.atan2(b.y - a.y, b.x - a.x), midY: (a.y + b.y) / 2 };
  }

  /** Move to another scale: new limits, a new target and distance, zoom state reset. */
  configure(options: Partial<OrbitOptions> & { target?: [number, number, number] }): void {
    this.options = { ...this.options, ...options };
    if (options.distance !== undefined) this.distance = options.distance;
    if (options.pitch !== undefined) this.pitch = options.pitch;
    if (options.target) this.target.set(options.target[0], options.target[1], options.target[2]);
    this.userZoomed = false;
    this.idle = 0;
    this.aimed = null;
    this.pointer = null;
    // (A flight of the scale left behind ends with it.)
    this.flight = null;
    this.tallHere = false;
  }

  /** End a flight under way (the view is being set outright). */
  halt(): void {
    this.flight = null;
  }

  /** Turn to face a direction from the target (for a globe: a place by its latitude and longitude). */
  face(latDeg: number, lonDeg: number): void {
    this.yaw = lonDeg;
    this.pitch = Math.max(
      this.options.minPitch ?? -85,
      Math.min(this.options.maxPitch ?? -8, -latDeg),
    );
    this.idle = 0;
  }

  private spread(): number {
    const ps = [...this.pointers.values()];
    return ps.length < 2 ? 0 : Math.hypot(ps[0]!.x - ps[1]!.x, ps[0]!.y - ps[1]!.y);
  }

  /**
   * How near its edges the view stands: -1 at its nearest, 1 at its farthest, 0 between
   * (by the log of the distance, over the last fifth of the range at each end).
   */
  get edge(): number {
    const lo = Math.log(this.options.minDistance),
      hi = Math.log(this.options.maxDistance),
      at = (Math.log(this.distance) - lo) / Math.max(1e-6, hi - lo);
    return at > 0.8 ? (at - 0.8) / 0.2 : at < 0.2 ? -(0.2 - at) / 0.2 : 0;
  }

  /** How far past the edge the viewer is pushing now (0 … 1: at one, it goes through). */
  get pushing(): number {
    return Math.min(1, this.beyond / BEYOND);
  }

  /** Heed no wheel for `ms` (Infinity: until told again). */
  hush(ms: number): void {
    this.hushed = performance.now() + ms;
  }

  /** Zoom by `factor`, toward what is under a screen point (CSS pixels) when one is given. */
  zoom(factor: number, x?: number, y?: number): void {
    this.userZoomed = true;
    const lo = this.options.minDistance,
      hi = this.options.maxDistance,
      before = this.distance,
      at = x !== undefined && y !== undefined && this.anchor ? this.anchor(x, y) : null;
    this.aimed = at;
    this.pointer = x !== undefined && y !== undefined ? { x, y } : null;
    if (!this.onBeyond) {
      this.distance = Math.max(lo, Math.min(hi, this.distance * factor));
      this.toward(at, this.distance / before);
      return;
    }
    // Pushing on past an edge gathers, and goes through to the next scale (view/zoom.ts).
    const next = zoomStep(
      { distance: this.distance, beyond: this.beyond, way: this.beyondWay },
      factor,
      lo,
      hi,
    );
    this.distance = next.distance;
    this.beyond = next.beyond;
    this.beyondWay = next.way;
    this.toward(at, this.distance / before);
    if (next.through) this.onBeyond(next.through);
  }

  /** Move the view toward (or, drawing back, away from) a point as the distance goes by `k`. */
  private toward(at: Point | null, k: number): void {
    if (!at || k === 1) return;
    if (this.round) {
      const turned = towardOnGlobe(this.yaw, this.pitch, at, k);
      this.yaw = turned.yaw;
      this.pitch = Math.max(
        this.options.minPitch ?? -85,
        Math.min(this.options.maxPitch ?? -8, turned.pitch),
      );
      return;
    }
    const slid = towardOnFlat(this.target, at, k, this.bounds);
    this.target.x = slid.x;
    this.target.z = slid.z;
  }

  /** Where it stands now: its target, turn, tilt and distance. */
  get view(): OrbitView {
    return {
      target: { x: this.target.x, y: this.target.y, z: this.target.z },
      yaw: this.yaw,
      pitch: this.pitch,
      distance: this.distance,
    };
  }

  /**
   * Fly to a view (M94) over `seconds`: eased, turning the short way, drawing back and in
   * again on a long way (view/zoom.ts flightAt). What is not asked stays as it is; the
   * viewer's touch ends it.
   */
  flyTo(to: Partial<OrbitView>, seconds = 1.1): void {
    const from = this.view,
      l = this.limits;
    this.flight = {
      from,
      to: {
        target: to.target ?? from.target,
        yaw: to.yaw ?? from.yaw,
        pitch: Math.max(l.minPitch, Math.min(l.maxPitch, to.pitch ?? from.pitch)),
        distance: Math.max(l.min, Math.min(l.max, to.distance ?? from.distance)),
      },
      t: 0,
      seconds,
    };
    this.userZoomed = true;
    this.idle = 0;
  }

  /**
   * The camera taken back from an eye that held it (a body let go): first exactly as that eye had it (`from`, its field of
   * view `fov.from`, what it cut away nearer than `near` still cut, let in as the flight goes), then flown to `to` over
   * `seconds`. The viewer's touch ends the flight at once, as any flight's.
   */
  takeBack(
    from: OrbitView,
    to: Partial<OrbitView>,
    seconds: number,
    fov: { from: number; to: number } | null,
    near = NEAR,
    tall = false,
  ): void {
    this.tallHere = tall;
    this.enabled = true;
    this.target.set(from.target.x, from.target.y, from.target.z);
    this.yaw = from.yaw;
    this.pitch = from.pitch;
    this.distance = from.distance;
    this.flyTo(to, seconds);
    this.flight!.climb = true;
    this.settling = { t: 0, k: 0, held: 1, seconds, fov, near };
    this.framing = 0;
  }

  /** Whether the keys are steering it now (or it is coming to rest from them). */
  get steering(): boolean {
    return !still(this.velocity);
  }

  /** Whether a flight is under way. */
  get flying(): boolean {
    return this.flight !== null;
  }

  /** A tap at a point of the screen, as if pressed there (free roam's taps pick as the orbit's do). */
  tap(x: number, y: number): void {
    this.options.onTap(x, y);
  }

  /** How near and far it goes, and how low and high it tilts. */
  /** How much longer the wheel goes unheeded (ms; Infinity: until told; the look tools). */
  get hushedFor(): number {
    return Math.max(0, this.hushed - performance.now());
  }

  get limits(): { min: number; max: number; minPitch: number; maxPitch: number } {
    return {
      min: this.options.minDistance,
      max: this.options.maxDistance,
      minPitch: this.options.minPitch ?? -85,
      maxPitch: this.options.maxPitch ?? -8,
    };
  }

  /** Settling after a take-back, `t` of the way (eased): its field of view and its framing; done at 1. */
  private settled(stage: Stage, t: number): void {
    const s = this.settling;
    if (!s) return;
    s.t = Math.min(1, t);
    const k = (s.k = s.t * s.t * (3 - 2 * s.t)),
      u = Math.max(0, Math.min(1, (s.t - HANDED.climb) / (1 - HANDED.climb))),
      lens = stage.camera.camera;
    if (s.fov && lens) lens.fov = s.fov.from + (s.fov.to - s.fov.from) * k;
    this.framing = k;
    s.held = 1 - u * u * (3 - 2 * u);
    if (s.t >= 1) this.settling = null;
  }

  private nearAt(stage: Stage, near: number): void {
    const camera = stage.camera.camera!;
    if (camera.nearClip !== near) camera.nearClip = near;
  }

  private update(stage: Stage, dt: number): void {
    // (Its camera taken, a flight under way ends: it would fly on from where it was, later.)
    if (!this.enabled) {
      this.flight = null;
      this.settled(stage, 1);
      this.nearAt(stage, NEAR);
      return;
    }
    this.idle += dt;
    if (this.settling) this.settled(stage, this.settling.t + dt / this.settling.seconds);
    const f = this.flight;
    if (f) {
      // (One taken back from an eye shows where it is before it goes on: its first frame is the eye's own.)
      const shown = f.climb ? f.t : Math.min(1, f.t + dt / f.seconds);
      f.t = Math.min(1, f.t + dt / f.seconds);
      const v = f.climb ? climbAt(f.from, f.to, shown) : flightAt(f.from, f.to, shown);
      this.target.set(v.target.x, v.target.y, v.target.z);
      this.yaw = v.yaw;
      this.pitch = v.pitch;
      this.distance = v.distance;
      this.idle = 0;
      if (shown >= 1) this.flight = null;
    } else if (this.follow) {
      // Kept in the middle: the view eases after it, a little behind, as a camera follows.
      const p = this.follow();
      if (p) {
        const k = 1 - Math.exp(-dt * 4);
        this.target.set(
          this.target.x + (p.x - this.target.x) * k,
          this.target.y + (p.y - this.target.y) * k,
          this.target.z + (p.z - this.target.z) * k,
        );
      }
    }
    // The keys: the view steered by the velocity eased toward what they ask. (Going on over
    // the land lets a person followed go; zooming toward the middle of the screen.)
    this.velocity = ease(this.velocity, asked(this.held), dt);
    if (!still(this.velocity)) {
      if (this.follow && (this.velocity.ahead || this.velocity.aside)) {
        this.follow = null;
        this.onLetGo?.();
      }
      const scene = this.round ? "round" : this.bounds ? "flat" : "space",
        next = steerView(this.view, this.velocity, dt, scene, this.hurry, this.limits, this.bounds);
      this.target.set(next.target.x, next.target.y, next.target.z);
      this.yaw = next.yaw;
      this.pitch = next.pitch;
      if (next.zoom !== 1) {
        const rect = this.element.getBoundingClientRect();
        this.zoom(next.zoom, rect.width / 2, rect.height / 2);
      }
      this.idle = 0;
    }
    // (A push past the edge let go of eases off.)
    this.beyond *= Math.exp(-dt * 1.5);
    if (this.idle > 4 && this.pointers.size === 0) this.yaw += dt * (this.options.drift ?? 2.5);
    const among = this.spires || this.tallHere ? eyeAmongSpires(this.distance, this.pitch) : null,
      yaw = (this.yaw * Math.PI) / 180,
      pitch = ((among?.pitch ?? this.pitch) * Math.PI) / 180,
      d = this.distance;
    // (Taken back from an eye: what it cut away still cut as the flight sets out, let in as it goes.)
    const held = this.settling ? this.settling.near * this.settling.held : 0;
    this.nearAt(stage, Math.max(among?.near ?? NEAR, held));
    stage.camera.setPosition(
      this.target.x + d * Math.cos(pitch) * Math.sin(yaw),
      this.target.y - d * Math.sin(pitch),
      this.target.z + d * Math.cos(pitch) * Math.cos(yaw),
    );
    stage.camera.lookAt(this.target);
    if (this.round && this.lean > 0 && d > 1) {
      const at = stage.camera.getPosition(),
        up = new pc.Vec3(
          at.x - this.target.x,
          at.y - this.target.y,
          at.z - this.target.z,
        ).normalize(),
        a = (Math.min(80, this.lean) * Math.PI) / 180,
        h = d - 1,
        face = new pc.Vec3(this.target.x + up.x, this.target.y + up.y, this.target.z + up.z),
        // (A direction along the face there: less what of it is up.)
        flat = (v: Point) => {
          const t = new pc.Vec3(v.x, v.y, v.z);
          return t.sub(up.clone().mulScalar(t.dot(up)));
        };
      // Which way it looks along the face: across what it is asked to (of its two sides, the
      // one nearer where it looks already), else toward the screen's top; swung, not jumped.
      let want = stage.camera.up.clone();
      if (this.across) {
        const w = new pc.Vec3().cross(up, flat(this.across));
        if (w.length() > 1e-6) {
          w.normalize();
          want = w.dot(this.looking ?? want) >= 0 ? w : w.mulScalar(-1);
        }
      }
      const ahead = this.looking ? flat(this.looking) : want.clone();
      ahead.lerp(ahead, want, 1 - Math.exp(-Math.min(dt, 0.1) * 2));
      if (ahead.length() < 1e-3) ahead.copy(want);
      ahead.normalize();
      this.looking = ahead.clone();
      stage.camera.setPosition(
        face.x + (up.x * Math.cos(a) - ahead.x * Math.sin(a)) * h,
        face.y + (up.y * Math.cos(a) - ahead.y * Math.sin(a)) * h,
        face.z + (up.z * Math.cos(a) - ahead.z * Math.sin(a)) * h,
      );
      stage.camera.lookAt(
        face,
        new pc.Vec3(
          up.x * Math.sin(a) + ahead.x * Math.cos(a),
          up.y * Math.sin(a) + ahead.y * Math.cos(a),
          up.z * Math.sin(a) + ahead.z * Math.cos(a),
        ),
      );
    } else this.looking = null;
    // Framed below what covers the top: the camera lifted, looking on, so the subject sits
    // in the middle of what is left (the camera itself moves, so picking stays true).
    const c = this.covered(),
      shift = Math.max(-0.6, Math.min(0.6, c.top - c.bottom)) * this.framing;
    if (shift) {
      const half = Math.tan(((stage.camera.camera!.fov / 2) * Math.PI) / 180) * d;
      stage.camera.translateLocal(0, half * shift, 0);
    }
  }

  destroy(): void {
    for (const [type, f] of this.listeners) this.element.removeEventListener(type, f);
    for (const [type, f] of this.windowListeners) removeEventListener(type, f);
  }
}

/** Whether a key goes to a field being typed in (not to the camera). */
function typing(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return (
    !!t &&
    (t.tagName === "INPUT" ||
      t.tagName === "TEXTAREA" ||
      t.tagName === "SELECT" ||
      t.isContentEditable)
  );
}
