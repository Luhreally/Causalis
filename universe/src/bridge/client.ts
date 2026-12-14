// The page's handle on the simulation host: requests with promised replies,
// subscriptions, the latest frame of each view, and status.
import type {
  FrameMessage,
  Interest,
  JumpProgress,
  Port,
  Query,
  SaveMeta,
  SeedLife,
  SeedReading,
  Status,
  ToHost,
  ToMain,
} from "./protocol.ts";

export type CommandReceipt = { readonly id: string; readonly t: number };

export class HostClient {
  private readonly port: Port<ToMain, ToHost>;
  private nextId = 1;
  private readonly waiting = new Map<
    number,
    { resolve: (v: unknown) => void; reject: (e: Error) => void }
  >();
  private readonly subscribers = new Map<number, (value: unknown, t: number) => void>();
  private readonly frameListeners = new Set<(frame: FrameMessage) => void>();
  private readonly statusListeners = new Set<(status: Status) => void>();
  private readonly noticeListeners = new Set<(text: string, ref: string | null) => void>();
  private jumpListener: ((progress: JumpProgress) => void) | null = null;
  private readonly frames = new Map<string, FrameMessage>();
  status: Status | null = null;

  constructor(port: Port<ToMain, ToHost>) {
    this.port = port;
    port.onMessage((m) => this.receive(m));
  }

  private receive(m: ToMain): void {
    switch (m.kind) {
      case "reply": {
        const w = this.waiting.get(m.id);
        if (!w) return;
        this.waiting.delete(m.id);
        if (m.ok) w.resolve(m.value);
        else w.reject(new Error(m.error));
        return;
      }
      case "update":
        this.subscribers.get(m.id)?.(m.value, m.t);
        return;
      case "frame":
        this.frames.set(m.view, m);
        for (const l of this.frameListeners) l(m);
        return;
      case "status":
        this.status = m;
        for (const l of this.statusListeners) l(m);
        return;
      case "notice":
        for (const l of this.noticeListeners) l(m.text, m.ref);
        return;
      case "jumping":
        this.jumpListener?.(m);
        return;
    }
  }

  private request<T>(make: (id: number) => ToHost, transfer?: Transferable[]): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.port.post(make(id), transfer);
    });
  }

  start(universe: string, seed: string): Promise<{ ruleset: string }> {
    return this.request((id) => ({ kind: "start", id, universe, seed }));
  }
  command(type: string, args: unknown): Promise<CommandReceipt> {
    return this.request((id) => ({ kind: "command", id, type, args }));
  }
  query<T>(query: Query): Promise<T> {
    return this.request((id) => ({ kind: "query", id, query }));
  }
  advance(to: number): Promise<{ t: number }> {
    return this.request((id) => ({ kind: "advance", id, to }));
  }
  /**
   * Run the world to a far time a little at a time, told how far it has come as it goes. Answered
   * when it arrives, or where it stands when stopped (stopJump).
   */
  async jump(
    to: number,
    progress?: (progress: JumpProgress) => void,
  ): Promise<{ t: number; stopped: boolean }> {
    this.jumpListener = progress ?? null;
    try {
      return await this.request((id) => ({ kind: "jump", id, to }));
    } finally {
      this.jumpListener = null;
    }
  }
  stopJump(): void {
    this.port.post({ kind: "jumpStop" });
  }
  save(name: string): Promise<{ bytes: number }> {
    return this.request((id) => ({ kind: "save", id, name }));
  }
  load(name: string, universe?: string): Promise<{ t: number; fellBack: boolean }> {
    return this.request((id) => ({ kind: "load", id, name, ...(universe ? { universe } : {}) }));
  }
  /** The saves kept, newest first. */
  saves(): Promise<SaveMeta[]> {
    return this.request((id) => ({ kind: "saves", id }));
  }
  /** A kept world put away for good. */
  deleteSave(name: string): Promise<{ removed: boolean }> {
    return this.request((id) => ({ kind: "deleteSave", id, name }));
  }
  /** Whether life arises on a seed's world (its living things), and a people in time. */
  lifeOf(universe: string, seed: string): Promise<SeedLife> {
    return this.request((id) => ({ kind: "life", id, universe, seed }));
  }
  /** What a seed's world allows of each age, read from what it holds, with no history run. */
  readingOf(universe: string, seed: string): Promise<SeedReading> {
    return this.request((id) => ({ kind: "reading", id, universe, seed }));
  }
  /** Whether a seed is worth reading for an age: a glance, far cheaper than reading it. */
  glanceOf(universe: string, seed: string, target: string): Promise<boolean> {
    return this.request((id) => ({ kind: "glance", id, universe, seed, target }));
  }
  /** The rules a universe's worlds now run by. */
  rulesetOf(universe: string): Promise<string> {
    return this.request((id) => ({ kind: "ruleset", id, universe }));
  }
  exportSave(): Promise<Uint8Array> {
    return this.request((id) => ({ kind: "export", id }));
  }
  importSave(bytes: Uint8Array): Promise<{ t: number; universe: string; seed: string }> {
    const copy = bytes.slice();
    return this.request((id) => ({ kind: "import", id, bytes: copy }), [copy.buffer]);
  }

  /** Receive a query's value now and every `everyMs` while it changes; returns the unsubscriber. */
  subscribe<T>(query: Query, everyMs: number, listener: (value: T, t: number) => void): () => void {
    const id = this.nextId++;
    this.subscribers.set(id, listener as (v: unknown, t: number) => void);
    this.port.post({ kind: "subscribe", id, query, everyMs });
    return () => {
      this.subscribers.delete(id);
      this.port.post({ kind: "unsubscribe", id });
    };
  }

  setInterest(interest: Interest): void {
    this.port.post({ kind: "interest", interest });
  }
  setSpeed(secondsPerSecond: number): void {
    this.port.post({ kind: "speed", secondsPerSecond });
  }
  /** The page gone into the background (or back): a save under way, or asked while away, is finished at once. */
  setBackground(away: boolean): void {
    this.port.post({ kind: "background", away });
  }

  latestFrame(view: string): FrameMessage | undefined {
    return this.frames.get(view);
  }
  onFrame(listener: (frame: FrameMessage) => void): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }
  onStatus(listener: (status: Status) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }
  onNotice(listener: (text: string, ref: string | null) => void): () => void {
    this.noticeListeners.add(listener);
    return () => this.noticeListeners.delete(listener);
  }
  close(): void {
    this.port.close();
  }
}
