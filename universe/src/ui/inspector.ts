// The inspector (Phase 10 M92, docs/architecture §31): one window for every thing's page —
// Y2K chrome over a grand strategy game's window.
//
// Its title bar carries the thing's icon and name, back and forward through everything
// looked at, and the fold and close boxes. Under it come "go to it" and follow, the
// thing's headline numbers (a tap shows what makes each one and why), its tabs, and the
// blocks of the open tab. Every name in them is a link to its own page. On a phone it is a
// sheet at the foot of the screen, which grows tall at a tap; on a desk it is a window at
// the side.
//
// It follows the world as it runs without rebuilding under the pointer: the tab, the
// scroll, the whys and breakdowns opened stay as they were.
import { PHONE_QUERY, phoneSized } from "./keys.ts";
import { layoutNow, onLayout } from "./layout.ts";
import { FIND_FROM, groupedTabs } from "./tab-groups.ts";
import type {
  Block,
  HostClient,
  Item,
  Line,
  PageModel,
  Place,
  Portrait,
  Row,
  Stat,
  Leader,
} from "../bridge/index.ts";
import { el, WhyTree } from "./why.ts";
import { folder } from "./window.ts";
import {
  barsChart,
  lineChart,
  linesChart,
  seriesChart,
  tallyChart,
  timelineChart,
} from "./chart.ts";
import type { Tidings } from "./tidings.ts";
import type { HoverTips } from "./hovertip.ts";
import type { ArmsBook } from "./arms.ts";
import { drawTool } from "./tools.ts";
import type { ToolContext } from "./tools.ts";
import { drawAnatomy, drawPortrait, moves } from "./portrait.ts";
import { bodyView } from "./body.ts";
import { lazyThumb, openZoom } from "./thumbs.ts";
import { lineupStrip, phyloChart } from "./phylo.ts";
import { dropView } from "./drop.ts";
import { namesThings, type NamesSwitch } from "./names.ts";
import { bannerCanvas, glyphCanvas, glyphOf, paletteOf, sectionGlyph } from "./page-art.ts";
import { beliefsChart, evidenceChart, taughtChart } from "./learned.ts";
import { pinButton } from "./people-bar.ts";
import { PageHistory, type Visit } from "./page-history.ts";

/** How often an open page is read again while the world runs (ms). */
const REFRESH_MS = 2000;
/** The most lines of a list a page draws; the rest are counted under it. */
const LIST_MOST = 1000;
/** A specimen's small picture (Phase 54 M223): beside a list item, or at the start of a table row. */
function thumbOf(p: Portrait): HTMLCanvasElement {
  // (Drawn once it is on screen, and kept: ui/thumbs.ts.)
  return lazyThumb(p, 28);
}

/** The rows a table shows before "show all". */
const TABLE_ROWS = 60;
/** How many pages back the history reaches. */
const HISTORY = 64;
/** How long a page come back to is held where it was left, as what it draws late comes in (ms). */
const HOLD_MS = 4000;

/** A table's sorting, whether it shows every row, and the word it is filtered by. */
type TableState = {
  by: number;
  down: boolean;
  all: boolean;
  only?: string | number;
  /** (Found wider than its page when last drawn, and scrolled sideways: drawn so again at once, not a frame late.) */
  over?: boolean;
  slid?: boolean;
};
/** What a block drew, and what it said (to keep what is unchanged). */
type Drawn = Map<string, { same: string; element: HTMLElement }>;
/** A part of the page scrolled within itself (a wide table): which element of the window, and how far. */
interface InnerScroll {
  readonly at: number;
  readonly tag: string;
  readonly top: number;
  readonly left: number;
}
/**
 * How a page stood when it was left (asked 2026-11-19): what back and forward bring back. Its tab, how far down it was
 * read, whether its sheet stood tall, the number opened, the whys opened, each table's sorting, each chart's year, and
 * what each tool of its open tab said of itself (the Years: its filter, its order, the year under the eye). What it drew
 * is not kept: a tool taken out of the page stops reading the world, and the page's small pictures are lent on.
 */
export interface PageView {
  readonly tab: string;
  readonly scroll: number;
  readonly inner: readonly InnerScroll[];
  readonly tall: boolean;
  readonly openStat: string | null;
  readonly opened: Set<string>;
  readonly sorts: Map<string, TableState>;
  readonly picks: Map<string, number>;
  readonly tools: Map<string, unknown>;
}
/** What following a thing is said as, by its kind. */
const FOLLOW_WORDS: Readonly<Record<string, string>> = {
  land: "this land",
  colony: "these halls",
  town: "this town",
  realm: "this realm",
  person: "this life",
  agent: "this life",
  family: "this family",
};
/** The pages whose follow is said short, beside a pin (its title says what it follows). */
const FOLLOW_SHORT: ReadonlySet<string> = new Set(["person", "agent", "family"]);

/** A number in words for a chart's unit. */
function unitFormat(unit: string | undefined): (y: number) => string {
  switch (unit) {
    case "share":
      return (y) => `${Math.round(y * 100)}%`;
    case "price":
      return (y) => y.toFixed(2);
    default:
      return (y) => Math.round(y).toLocaleString("en-US");
  }
}

export class PageWindow {
  /** The panel it stands in (so the scales' framing and label culling see it as theirs do). */
  readonly element: HTMLElement;
  readonly inspector: HTMLElement;
  private readonly client: HostClient;
  private readonly why: WhyTree;
  private readonly icon = el("span", "page-icon");
  private readonly name = el("span", "page-title");
  private readonly heading: HTMLElement;
  private readonly backButton = el("button", "nav-back", "◀");
  private readonly forwardButton = el("button", "nav-forward", "▶");
  private readonly tallButton = el("button", "tall", "⤢");
  private readonly portrait = el("canvas", "portrait");
  private readonly sub = el("div", "page-sub");
  private readonly crumbs = el("nav", "page-crumbs");
  private readonly live = el("div", "page-live");
  /** Under the live line, more of it as the scale shows it (a person's day, Phase 45 M207): emptied as a page is opened. */
  readonly liveMore = el("div", "page-live-more");
  private readonly actions = el("div", "page-actions");
  /** Under the actions, what one that cannot be pressed to an end says when pressed (a phone shows no title). */
  private readonly actionNote = el("div", "page-action-note");
  private noteTimer = 0;
  /** The switch between things as the people here call them and as they are (Phase 58), and what it last said. */
  private readonly namesBar = el("div", "page-names");
  private namesSaid = "";
  private readonly stats = el("div", "stats");
  private readonly statDetail = el("div", "stat-detail");
  private readonly tabs = el("nav", "tabs");
  /** Over the tabs, where a page's tabs stand in sections (the ledger's): a chooser of its sections. */
  private readonly sections = el("nav", "tab-sections");
  /** Its banner, where its art draws one (ui/page-art.ts). */
  private readonly banner = el("div", "page-banner-box");
  /** Whether pages are drawn with their art (a gate turns it off to weigh what it costs). */
  artOn = true;
  /** How long the last drawing of a page took (ms), its art and all. */
  drawMs = 0;
  private readonly body = el("div", "page-body page");
  private readonly history = new PageHistory<PageView>(HISTORY);
  /** The visit whose page stands drawn (none while one is being read: there is nothing of it to keep yet). */
  private drawn: Visit<PageView> | null = null;
  /** The hold on a page come back to, let go by the first touch. */
  private letGo: (() => void) | null = null;
  private page: PageModel | null = null;
  private tab = "";
  private token = 0;
  private seen = "";
  /** The page's scene actions as last asked for, and what its buttons last said. */
  private acts: { label: string; title: string; on: boolean; run: () => void }[] = [];
  private actsSaid = "";
  /** What the tabs last said (which is open, and each one's words). */
  private tabsSaid = "";
  /** The New layout's field over a long page's tabs: any tab of any group found by its name. */
  private readonly tabFind = el("input", "tab-find");
  private opened = new Set<string>();
  private openStat: string | null = null;
  /** The blocks drawn, by their tab and place, with what each said (to keep what is unchanged). */
  private blocks: Drawn = new Map();
  /** Each table's sorting and whether it shows every row, kept as the page is read again. */
  private sorts = new Map<string, TableState>();
  /** Each series' year picked by a tap, kept as the page is read again. */
  private picks = new Map<string, number>();
  /** How each tool drawn says it stands (asked as the page is left), and what each said when the page was last left. */
  private toolReads = new Map<string, () => unknown>();
  private toolKept = new Map<string, unknown>();
  private readAt = 0;
  private pressing = false;
  tidings: Tidings | null = null;
  /** The tooltips that tell of a name or break a number down, on a desk (M97). */
  hoverTips: HoverTips | null = null;
  /** Realms' arms, borne beside their names (Phase 11 M102). */
  arms: ArmsBook | null = null;
  /** Whether things are told as the people where the eye stands call them, or as they are (Phase 58). */
  names: NamesSwitch | null = null;
  /** Go to where a thing is to be seen. */
  onGoTo: (place: Place, ref: string) => void = () => {};
  /** Go down to a town's land and watch it grow (Phase 26 M154). */
  onWatch: ((cell: number, town: string) => void) | null = null;
  /** A colony's landing played again (Phase 64). */
  onLanding: ((cell: number) => void) | null = null;
  /** A fight among the stars played again (Phase 67). */
  onStarFight: ((id: string) => void) | null = null;
  /** A realm among the stars coming apart, watched (Phase 72). */
  onNationFall: ((ref: string) => void) | null = null;
  onRaid: ((event: string) => void) | null = null;
  /** A fight of the underworld played again in its town (2026-11-16). */
  onFight: ((event: string) => void) | null = null;
  /** Down among a band of a land's camp (Phase 29 M160). */
  onNear: ((cell: number, camp: number) => void) | null = null;
  /** Down to a people on its own world; their first meeting (Phase 69). */
  onFolk: ((star: string, index: number) => void) | null = null;
  onEnter: ((star: string, index: number) => void) | null = null;
  onMeeting: ((star: string, index: number) => void) | null = null;
  onFolkLandfall: ((star: string, index: number, n: number) => void) | null = null;
  /** The first jump watched (Phase 68). */
  onJump: (() => void) | null = null;
  /** What fell on a world of another star, played again (W6). */
  onFar: ((event: string) => void) | null = null;
  /** A battle watched fought (Phase 37 M186). */
  onBattle: ((event: string) => void) | null = null;
  /** A war watched unfolding on the globe (Phase 38 M193). */
  onWar: ((ref: string) => void) | null = null;
  /** The world's wars of an age watched unfolding together (M194). */
  onWars: ((from: number, to: number) => void) | null = null;
  /** One of a town's people touched by the god's hand, now one of its people (Phase 54). */
  onTouched: ((agent: string) => void) | null = null;
  /** One under the hand possessed (Phase 60): why they cannot be (null: taken). */
  onPossess: ((agent: number) => Promise<string | null>) | null = null;
  /** One under the hand lived as, in their town (Lives L3). */
  onLive: ((agent: number, town: string) => Promise<string | null>) | null = null;
  /** To a key figure's home (Lives L1). */
  onLeaderHome: ((leader: Leader) => void) | null = null;
  onLeaderRule: ((leader: Leader) => void) | null = null;
  /** A home looked into (Lives L6). */
  onHomeLook: NonNullable<ToolContext["homeLook"]> | null = null;
  /** A realm's music played aloud (its Culture tab's ▶ Hear it). */
  onHear: NonNullable<ToolContext["hear"]> | null = null;
  /** Told as each page opens (the scales mark what it is). */
  onOpen: (page: PageModel) => void = () => {};
  onClose: () => void = () => {};
  /** Told when the viewer asks why (a fact's why, a number's parts). */
  onAsked: () => void = () => {};
  /**
   * The scene's own actions for a page (M94): keep a person in view, while they are in the
   * scene shown. Each its words, whether it is on, and what it does.
   */
  sceneActions: (
    page: PageModel,
  ) => { label: string; title: string; on: boolean; run: () => void }[] = () => [];

  constructor(parent: HTMLElement, client: HostClient) {
    this.client = client;
    this.why = new WhyTree(client);
    this.why.onOpen = (ref) => void this.open(ref);
    this.element = el("div", "panel page-panel");
    this.element.hidden = true;
    this.inspector = el("section", "inspector page-window");
    this.inspector.hidden = true;
    this.live.hidden = true;
    this.actionNote.hidden = true;
    this.heading = el("h2");
    this.heading.append(this.icon, this.name);
    const close = el("button", "close", "×");
    close.setAttribute("aria-label", "Close");
    close.onclick = () => this.close();
    this.backButton.title = "Back";
    this.backButton.onclick = () => void this.step(-1);
    this.forwardButton.title = "Forward";
    this.forwardButton.onclick = () => void this.step(1);
    this.tallButton.title = "Taller";
    this.tallButton.onclick = () => this.inspector.classList.toggle("tall");
    // Under the title: its picture beside its words, its doings, its numbers.
    const head = el("div", "page-head"),
      words = el("div", "page-head-words");
    words.append(
      this.crumbs,
      this.sub,
      this.live,
      this.liveMore,
      this.actions,
      this.actionNote,
      this.namesBar,
      this.stats,
    );
    head.append(this.portrait, words);
    this.portrait.hidden = true;
    // (The New layout's field over a long page's tabs, and the tabs drawn again as the layout is changed.)
    this.tabFind.type = "search";
    this.tabFind.placeholder = "Find a tab…";
    this.tabFind.setAttribute("aria-label", "Find a tab of this page by its name");
    this.tabFind.hidden = true;
    this.tabFind.oninput = () => {
      if (this.page) this.drawTabs(this.page);
    };
    this.tabFind.onkeydown = (e) => {
      if (e.key === "Enter") this.tabs.querySelector<HTMLButtonElement>(".tab")?.click();
      if (e.key === "Escape" && this.tabFind.value) {
        e.stopPropagation();
        this.tabFind.value = "";
        if (this.page) this.drawTabs(this.page);
      }
    };
    onLayout(() => {
      this.tabFind.value = "";
      if (this.page) this.drawTabs(this.page);
    });
    // The title bar: back and forward, the thing's icon and name, and the window's boxes.
    const boxes = el("span", "page-boxes");
    boxes.append(this.tallButton, folder(this.inspector, this.name), close);
    this.heading.replaceChildren(this.backButton, this.forwardButton, this.icon, this.name, boxes);
    this.banner.hidden = true;
    this.inspector.append(
      this.heading,
      this.banner,
      head,
      this.statDetail,
      this.tabFind,
      this.sections,
      this.tabs,
      this.body,
    );
    // (On a phone its actions take the whole width under the portrait and its words: Go to, follow, pin and keep in view on
    // one line, none over another. On a desk they stand under its words.)
    const phone = typeof matchMedia === "function" ? matchMedia(PHONE_QUERY) : null,
      placeActions = () => {
        if (phone?.matches) head.after(this.actions, this.actionNote);
        else this.namesBar.before(this.actions, this.actionNote);
      };
    phone?.addEventListener?.("change", placeActions);
    placeActions();
    this.element.append(this.inspector);
    parent.append(this.element);
    // (Its title stays at its top as it scrolls: what sticks or is scrolled to under it is told how tall it stands.)
    if (typeof ResizeObserver === "function")
      new ResizeObserver(() => {
        const h = this.heading.offsetHeight;
        if (h) this.inspector.style.setProperty("--page-title-h", `${h}px`);
      }).observe(this.heading);
    // (Not rebuilt while a finger or the pointer is down on it.)
    this.inspector.addEventListener("pointerdown", () => (this.pressing = true));
    addEventListener("pointerup", () => (this.pressing = false));
    addEventListener("pointercancel", () => (this.pressing = false));
    setInterval(() => void this.follow(), REFRESH_MS);
  }

  get visible(): boolean {
    return !this.inspector.hidden;
  }

  /** What the thing is doing now, as the scale shows it (a person at work), or nothing. */
  setLive(text: string | null): void {
    if ((this.live.textContent || null) === text) return;
    this.live.textContent = text ?? "";
    this.live.hidden = !text;
  }

  /** The ref of the page open, if one is. */
  get current(): string | null {
    return this.visible ? (this.history.current?.ref ?? null) : null;
  }

  /** Open a thing's page (`ref#tab` opens a tab), after what is open now. */
  async open(ref: string): Promise<void> {
    const shut = !this.visible,
      { visit, again } = this.history.open(ref, this.viewNow());
    // (The page closed and asked for again opens on the tab it was left on, with what was opened on it, from its top;
    // one asked for by a tab of its own opens on that tab.)
    const view = again && shut && !ref.includes("#") ? visit.view : null;
    await this.show(ref, true, view ? { ...view, scroll: 0, inner: [] } : null);
  }

  /** Back (-1) or forward (+1) through what has been looked at: each page as it was left. */
  private async step(way: -1 | 1): Promise<void> {
    const visit = this.history.step(way, this.viewNow());
    if (!visit) return;
    await this.show(visit.ref, true, visit.view);
  }

  /** How the open page stands now, to be kept as it is left: nothing while it is still being read. */
  private viewNow(): PageView | null {
    if (!this.page || !this.drawn || this.drawn !== this.history.current) return null;
    const inner: InnerScroll[] = [];
    this.inspector.querySelectorAll<HTMLElement>("*").forEach((x, at) => {
      if (x.scrollTop > 0 || x.scrollLeft > 0)
        inner.push({ at, tag: x.tagName, top: x.scrollTop, left: x.scrollLeft });
    });
    // (What the open tab's tools say of themselves; one that cannot say leaves nothing.)
    const tools = new Map<string, unknown>();
    for (const [key, read] of this.toolReads) {
      if (!this.blocks.has(key)) continue;
      try {
        const said = read();
        if (said !== undefined && said !== null) tools.set(key, said);
      } catch {
        // (Nothing kept of it.)
      }
    }
    return {
      tab: this.tab,
      scroll: this.inspector.scrollTop,
      inner,
      tall: this.inspector.classList.contains("tall"),
      openStat: this.openStat,
      opened: this.opened,
      sorts: this.sorts,
      picks: this.picks,
      tools,
    };
  }

  /**
   * A page come back to held where it was left: what it draws late (a why read from the host, a tool's rows) lengthens
   * it after it is drawn, and only then is there that far to scroll. Let go at the first touch, or when another page opens.
   */
  private hold(top: number, inner: readonly InnerScroll[]): void {
    this.letGo?.();
    const box = this.inspector,
      token = this.token,
      place = () => {
        if (Math.abs(box.scrollTop - top) > 1) box.scrollTop = top;
        if (!inner.length) return;
        const all = box.querySelectorAll<HTMLElement>("*");
        for (const s of inner) {
          const x = all[s.at];
          if (!x || x.tagName !== s.tag) continue;
          if (Math.abs(x.scrollTop - s.top) > 1) x.scrollTop = s.top;
          if (Math.abs(x.scrollLeft - s.left) > 1) x.scrollLeft = s.left;
        }
      };
    place();
    // (Left at its top with nothing scrolled in it: there is nothing to hold.)
    if ((top <= 0 && !inner.length) || typeof ResizeObserver !== "function") return;
    const touches = ["wheel", "touchstart", "pointerdown", "keydown"] as const,
      stop = () => {
        watch.disconnect();
        clearTimeout(timer);
        for (const t of touches) box.removeEventListener(t, stop);
        if (this.letGo === stop) this.letGo = null;
      },
      watch = new ResizeObserver(() => {
        if (token !== this.token) stop();
        else place();
      }),
      timer = window.setTimeout(stop, HOLD_MS);
    for (const t of touches) box.addEventListener(t, stop, { passive: true });
    watch.observe(box);
    watch.observe(this.body);
    this.letGo = stop;
  }

  close(): void {
    // (How it stood is kept: asked for again, it opens on the tab it was left on.)
    this.history.keep(this.viewNow());
    this.drawn = null;
    this.letGo?.();
    this.setLive(null);
    this.liveMore.replaceChildren();
    this.inspector.hidden = true;
    // (Its panel goes too: "the panel open" then means the scale's own.)
    this.element.hidden = true;
    this.token++;
    this.page = null;
    this.onClose();
  }

  /** Read a page and draw it (afresh: its first tab, or as it stood when it was left, `view`; or kept as it is). */
  private async show(ref: string, fresh: boolean, view: PageView | null = null): Promise<void> {
    const token = ++this.token,
      visit = this.history.current;
    this.inspector.hidden = false;
    this.element.hidden = false;
    if (fresh) {
      this.drawn = null;
      this.letGo?.();
      this.setLive(null);
      this.liveMore.replaceChildren();
      this.name.textContent = "…";
      this.body.replaceChildren(el("p", "muted", "…"));
    }
    let page = await this.client.query<PageModel>({
      type: "page",
      args: { ref, ...this.names?.args() },
    });
    if (token !== this.token) return;
    // (Left on a tab read only while it is open — the ledger's newer tables: the page is read again with that tab asked.)
    if (
      view &&
      view.tab !== (page.tab ?? page.tabs[0]?.id) &&
      page.tabs.find((t) => t.id === view.tab)?.later
    ) {
      page = await this.client.query<PageModel>({
        type: "page",
        args: { ref: `${ref.split("#")[0]}#${view.tab}`, ...this.names?.args() },
      });
      if (token !== this.token) return;
    }
    this.readAt = performance.now();
    this.draw(page, fresh, view);
    if (fresh) {
      this.drawn = visit;
      this.onOpen(page);
    }
  }

  /** Read the open page again as the world runs; redraw only if it says something new. */
  private async follow(): Promise<void> {
    const ref = this.current;
    // (Nor read again from under a tooltip being read.)
    if (!ref || this.pressing || this.hoverTips?.showing || document.visibilityState !== "visible")
      return;
    // (A page of the whole world is read again less often: it reads everything.)
    if (performance.now() - this.readAt < (this.page?.every ?? REFRESH_MS) - 100) return;
    const token = this.token,
      page = await this.client.query<PageModel>({
        type: "page",
        args: { ref: this.asked(ref), ...this.names?.args() },
      });
    this.readAt = performance.now();
    if (token !== this.token || this.pressing || this.hoverTips?.showing || this.current !== ref)
      return;
    if (JSON.stringify({ ...page, year: 0 }) === this.seen) return;
    this.draw(page, false);
  }

  /**
   * The ref a page is read again by: with its open tab asked, where its tabs are read only while open (the ledger's newer tables),
   * so the one in sight is the one read.
   */
  private asked(ref: string): string {
    const page = this.page;
    if (!page?.tabs.some((t) => t.later) || !this.tab) return ref;
    return `${ref.split("#")[0]}#${this.tab}`;
  }

  /** A tab read only while it is open, pressed: its page read again with it asked, and drawn as it comes. */
  private async readTab(id: string): Promise<void> {
    const ref = this.current;
    if (!ref) return;
    const token = this.token;
    this.body.replaceChildren(el("p", "muted", "…"));
    const page = await this.client.query<PageModel>({
      type: "page",
      args: { ref: `${ref.split("#")[0]}#${id}`, ...this.names?.args() },
    });
    if (token !== this.token || this.current !== ref || this.tab !== id) return;
    this.readAt = performance.now();
    this.draw(page, false);
  }

  private draw(page: PageModel, fresh: boolean, view: PageView | null = null): void {
    const began = performance.now(),
      scroll = this.inspector.scrollTop;
    this.page = page;
    this.seen = JSON.stringify({ ...page, year: 0 });
    if (fresh) {
      // (A long page to read: it opens tall on a phone.)
      if (view) this.inspector.classList.toggle("tall", view.tall);
      else if (
        (page.kind === "can" ||
          page.kind === "life" ||
          // (A year told is a page to read: ui/told.ts.)
          page.kind === "year" ||
          (/^(board|dear):/.test(page.ref) && !document.body.classList.contains("living"))) &&
        phoneSized()
      )
        this.inspector.classList.add("tall");
      // (A life's strips stand over the top of the screen: a tall sheet would lie under them, its close with it.)
      if (phoneSized() && document.body.classList.contains("living"))
        this.inspector.classList.remove("tall");
      this.tab = view?.tab ?? page.tab ?? page.tabs[0]?.id ?? "";
      this.opened = view?.opened ?? new Set();
      this.openStat = view?.openStat ?? null;
      this.blocks = new Map();
      this.toolReads = new Map();
      this.toolKept = new Map(view?.tools ?? []);
      this.sorts = view?.sorts ?? new Map();
      this.picks = view?.picks ?? new Map();
    }
    // (The world's own pages — its chronicle, its ledger — open wide, as a ledger does.)
    this.inspector.dataset.kind = page.kind;
    this.inspector.classList.toggle(
      "wide",
      page.kind === "chronicle" ||
        page.kind === "ledger" ||
        page.kind === "stats" ||
        page.kind === "year" ||
        page.kind === "log",
    );
    if (!page.tabs.some((t) => t.id === this.tab)) this.tab = page.tabs[0]?.id ?? "";
    this.icon.textContent = page.icon;
    this.name.textContent = page.title;
    // (A name too long for one line of a phone's title gives it the icon's room too: app/touch.css.)
    this.heading.classList.toggle("long-name", page.title.length > 14);
    this.heading.style.borderLeft = page.color
      ? `6px solid rgb(${page.color.map((c) => Math.round(c * 255)).join(",")})`
      : "";
    this.backButton.disabled = !this.history.canBack;
    this.forwardButton.disabled = !this.history.canForward;
    this.sub.replaceChildren(this.line(page.subtitle));
    this.crumbs.replaceChildren(this.line(page.crumbs ?? []));
    this.crumbs.hidden = !page.crumbs?.length;
    this.drawBanner(page);
    this.drawPortrait(page);
    this.drawActions(page);
    this.drawNames(page);
    this.drawStats(page);
    this.drawTabs(page);
    this.drawBody(page);
    if (!fresh) this.inspector.scrollTop = scroll;
    else if (view) this.hold(view.scroll, view.inner);
    else this.inspector.scrollTop = 0;
    this.drawMs = performance.now() - began;
  }

  /** The page's picture, kept moving (turning, waving, glowing) while it is open. */
  /**
   * Its banner, drawn of its art once as it opens and kept (ui/page-art.ts): the same canvas again while its art and width are the
   * same, as the page is read again.
   */
  private drawBanner(page: PageModel): void {
    const art = this.artOn ? page.art : undefined;
    if (!art?.banner) {
      this.banner.hidden = true;
      this.banner.replaceChildren();
      return;
    }
    const w = Math.max(160, Math.floor(this.inspector.clientWidth - 2 * this.padding())),
      h = !phoneSized() ? 68 : 56,
      c = bannerCanvas(art, page.portrait, page.ref, w, h);
    this.banner.hidden = !c;
    if (c && this.banner.firstChild !== c) this.banner.replaceChildren(c);
  }

  /** The page window's side padding (px), read once. */
  private side = -1;
  private padding(): number {
    if (this.side < 0) {
      this.side = parseFloat(getComputedStyle(this.inspector).paddingLeft) || 0;
    }
    return this.side;
  }

  private drawPortrait(page: PageModel): void {
    const p = page.portrait;
    this.portrait.hidden = !p;
    if (!p) return;
    // (A made thing's, a stuff's or a plant's picture is pressed to see it large, at its fine level: ui/thumbs.ts openZoom.)
    const specimen =
      p.kind === "thing" || p.kind === "matter" || p.kind === "element" || p.kind === "plant";
    this.portrait.classList.toggle("portrait-zoomable", specimen);
    this.portrait.onclick = specimen ? () => openZoom(p, page.title) : null;
    const size = !phoneSized() ? 96 : 84,
      started = performance.now(),
      // (A world's face is drawn pixel by pixel: it turns at a few frames a second.)
      every = p.kind === "world" ? 250 : 50;
    let last = -Infinity;
    const frame = (now: number) => {
      if (this.page !== page || !this.visible) return;
      if (now - last >= every) {
        last = now;
        drawPortrait(this.portrait, p, size, size, (now - started) / 1000);
      }
      if (moves(p)) requestAnimationFrame(frame);
    };
    drawPortrait(this.portrait, p, size, size, 0);
    last = performance.now();
    if (moves(p)) requestAnimationFrame(frame);
  }

  private drawActions(page: PageModel): void {
    const acts = this.sceneActions(page),
      what = page.followable && this.tidings ? (FOLLOW_WORDS[page.kind] ?? "this") : null,
      // (A person's page and a family's: follow and pin always beside Go to, short, so the row keeps to one line on a phone.)
      short = FOLLOW_SHORT.has(page.kind),
      cannot = !what && short && this.tidings ? (page.followWhy ?? null) : null,
      said = JSON.stringify([
        !!page.place,
        what && page.ref,
        what,
        cannot,
        page.followPassed ?? null,
        page.pin ? [page.pin.ref, page.pin.name] : null,
        acts.map((a) => [a.label, a.title, a.on]),
      ]);
    this.acts = acts;
    // (A page is drawn again every few seconds as the world runs: its buttons stay the same ones
    // while they say the same, so that none is taken from under the finger pressing it.)
    if (said === this.actsSaid) return;
    this.actsSaid = said;
    this.actionNote.hidden = true;
    const parts: HTMLElement[] = [];
    if (page.place) {
      const go = el("button", "go-to", "⌖ Go to");
      go.title = "Go to where it is to be seen";
      go.onclick = () => {
        if (this.page?.place) this.onGoTo(this.page.place, this.page.ref);
      };
      parts.push(go);
    }
    if (what) parts.push(this.tidings!.follow(page.ref, what, short, page.followPassed));
    else if (cannot) parts.push(this.tidings!.cannotFollow(cannot, (why) => this.note(why)));
    if (page.pin) parts.push(pinButton(page.pin.ref, page.pin.name, true));
    acts.forEach((a, i) => {
      const b = el("button", a.on ? "scene-act on" : "scene-act", a.label);
      b.title = a.title;
      b.setAttribute("aria-pressed", String(a.on));
      b.onclick = () => {
        this.acts[i]?.run();
        if (this.page) this.drawActions(this.page);
      };
      parts.push(b);
    });
    this.actions.replaceChildren(...parts);
  }

  /** Say a few words under the actions, for a while. */
  private note(words: string): void {
    this.actionNote.textContent = words;
    this.actionNote.hidden = false;
    clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => (this.actionNote.hidden = true), 6000);
  }

  /** Draw the open page's actions again (the scene's changed: a person followed, or let go). */
  redrawActions(): void {
    if (this.page) this.drawActions(this.page);
  }

  /**
   * The switch between things as the people where the eye stands call them and as they are (Phase
   * 58), on a page that names things: the same button while it says the same, and the page read
   * again the other way at a press (its tab and its place on the page kept).
   */
  private drawNames(page: PageModel): void {
    const shown = !!this.names && namesThings(page.ref, this.seen),
      said = shown ? this.names!.mode : "";
    this.namesBar.hidden = !shown;
    if (this.names) this.inspector.dataset.names = this.names.mode;
    if (said === this.namesSaid) return;
    this.namesSaid = said;
    this.namesBar.replaceChildren(
      ...(shown
        ? [
            this.names!.button(() => {
              const ref = this.current;
              if (ref) void this.show(ref, false);
            }),
          ]
        : []),
    );
  }

  private drawStats(page: PageModel): void {
    const chips = page.stats.map((s) => {
      const chip = el("button", "stat"),
        label = el("span", "stat-label", s.label);
      if (s.concept) label.append(this.conceptLink(s.concept, s.label));
      chip.append(label, this.line(s.value, "stat-value"));
      const more = !!s.parts?.length || !!s.why;
      if (more) chip.classList.add("more");
      // (Rested on, on a desk, it is broken down in a tooltip.)
      if (more) this.hoverTips?.attach(chip, () => this.breakdown(s));
      chip.onclick = (e) => {
        // (A name in the chip opens its page; the chip itself opens what makes it.)
        if ((e.target as HTMLElement).closest(".ref-link")) return;
        if (!more) return;
        this.openStat = this.openStat === s.label ? null : s.label;
        if (this.openStat) this.onAsked();
        this.drawStatDetail(page);
      };
      chip.classList.toggle("on", this.openStat === s.label);
      return chip;
    });
    this.stats.replaceChildren(...chips);
    this.stats.hidden = !chips.length;
    this.drawStatDetail(page);
  }

  /** What a headline number is made of, and why it is so. */
  private drawStatDetail(page: PageModel): void {
    const s = page.stats.find((x) => x.label === this.openStat);
    for (const c of this.stats.children)
      c.classList.toggle("on", c.querySelector(".stat-label")?.textContent === this.openStat);
    if (!s) {
      this.statDetail.replaceChildren();
      this.statDetail.hidden = true;
      return;
    }
    this.statDetail.hidden = false;
    this.statDetail.replaceChildren(...this.statParts(s));
  }

  /** What a number is made of, for its tooltip (M97): its parts, each name in them a link. */
  private breakdown(s: Stat): Node[] {
    const tips = this.hoverTips!,
      head = el("div", "tip-head");
    head.append(el("span", "tip-title", s.label), tips.line(s.value, "tip-sum"));
    const out: Node[] = [head];
    if (s.parts?.length) {
      const list = el("div", "tip-parts");
      for (const p of s.parts)
        list.append(tips.line(p.label, "tip-part"), el("span", "tip-part-value", p.value));
      out.push(list);
    }
    if (s.concept) {
      const c = el("div", "tip-concept");
      c.append("ⓘ ", tips.link("In the book of concepts", `concept:${s.concept}`));
      out.push(c);
    }
    if (s.why) out.push(el("div", "tip-more", "Click to see why it is so"));
    return out;
  }

  private statParts(s: Stat): HTMLElement[] {
    const out: HTMLElement[] = [el("h3", undefined, s.label)];
    if (s.parts?.length) {
      const list = el("div", "parts");
      for (const p of s.parts) {
        const row = el("div", "part");
        row.append(this.line(p.label, "part-label"), el("span", "part-value", p.value));
        list.append(row);
      }
      out.push(list);
    }
    if (s.why) {
      const box = el("div", "why");
      void this.why.show(s.why, box);
      out.push(box);
    }
    return out;
  }

  private drawTabs(page: PageModel): void {
    // (Where its tabs stand in sections, the open tab's section is chosen over a row of that section's tabs alone: the ledger's
    // two dozen fit a phone in four short rows, not eight long ones.)
    // (The New layout groups the long pages that tell no sections of their own, and finds a tab by name: ui/tab-groups.ts.)
    const fresh = layoutNow() === "new",
      all = fresh ? groupedTabs(page.kind, page.tabs) : page.tabs,
      finding = fresh && all.length >= FIND_FROM,
      asked = finding ? this.tabFind.value.trim().toLowerCase() : "",
      sectioned = all.some((t) => t.group),
      open = all.find((t) => t.id === this.tab) ?? all[0],
      section = sectioned ? (open?.group ?? "") : "",
      shown = asked
        ? all.filter((t) => `${t.name} ${t.group ?? ""}`.toLowerCase().includes(asked))
        : sectioned
          ? all.filter((t) => (t.group ?? "") === section)
          : all;
    this.tabs.hidden = all.length < 2 || (!asked && sectioned && shown.length < 2);
    this.sections.hidden = !sectioned || !!asked;
    this.tabFind.hidden = !finding;
    if (!finding && this.tabFind.value) this.tabFind.value = "";
    // (Kept while they say the same, as the actions are.)
    const art = this.artOn ? page.art : undefined,
      palette = art ? paletteOf(art.world) : null,
      said = JSON.stringify([
        this.tab,
        all.map((t) => [t.id, t.name, t.group]),
        palette?.key,
        asked,
      ]);
    if (said === this.tabsSaid) return;
    this.tabsSaid = said;
    const press = (id: string) => {
      if (!this.page) return;
      // (A tab found by name: the field is emptied, and its group's row is shown with it lit.)
      const found = !!this.tabFind.value;
      this.tabFind.value = "";
      if (this.tab === id) {
        if (found) this.drawTabs(this.page);
        return;
      }
      this.tab = id;
      if (id === "body" && phoneSized()) this.inspector.classList.add("tall");
      this.drawTabs(this.page);
      // (A tab read only while open is asked for now; the rest are drawn from what the page holds.)
      if (this.page.tabs.find((t) => t.id === id)?.later) void this.readTab(id);
      else this.drawBody(this.page);
      // (On a phone a page's facts fill the screen above its tabs: the row stays in sight, with what it opened under it.)
      const top = sectioned ? this.sections : this.tabs;
      // (Under its title, which stays at the window's top.)
      this.inspector.scrollTop +=
        top.getBoundingClientRect().top -
        this.inspector.getBoundingClientRect().top -
        this.inspector.clientTop -
        this.heading.offsetHeight;
    };
    const names: string[] = [];
    for (const t of all) if (t.group && !names.includes(t.group)) names.push(t.group);
    this.sections.replaceChildren(
      ...names.map((g) => {
        const of = all.filter((t) => t.group === g),
          b = el("button", g === section ? "tab-section on" : "tab-section", g);
        b.title = of.map((t) => t.name).join(", ");
        b.dataset.tabs = of.map((t) => t.name).join("|");
        b.setAttribute("aria-pressed", String(g === section));
        b.onclick = () => {
          if (g !== section && of[0]) press(of[0].id);
        };
        return b;
      }),
    );
    if (asked && !shown.length)
      return this.tabs.replaceChildren(el("span", "tab-none muted", "No tab by that name."));
    this.tabs.replaceChildren(
      ...shown.map((t) => {
        const b = el("button", t.id === this.tab ? "tab on" : "tab", t.name),
          glyph = palette ? (glyphOf(t.id) ?? glyphOf(t.name)) : null;
        // (Its glyph in its world's colours: ui/page-art.ts.)
        if (glyph && palette) b.prepend(glyphCanvas(glyph, palette, 14));
        b.onclick = () => press(t.id);
        return b;
      }),
    );
  }

  /**
   * The open tab's blocks. Read again as the world runs, a block that says the same is kept
   * as it stands — a tool half asked, a why opened, a chart — and only what changed is
   * drawn anew; a tool or a why for the same thing is always kept.
   */
  private drawBody(page: PageModel): void {
    this.inspector.classList.toggle("body-open", this.tab === "body");
    const tab = page.tabs.find((t) => t.id === this.tab) ?? page.tabs[0],
      kept = new Map<string, { same: string; element: HTMLElement }>();
    this.body.replaceChildren(
      ...(tab?.blocks ?? []).map((b, i) => {
        const key = `${this.tab}:${i}`,
          same =
            b.type === "tool"
              ? `tool ${b.tool} ${JSON.stringify(b.args)}`
              : b.type === "why"
                ? `why ${b.ref}`
                : JSON.stringify(b),
          was = this.blocks.get(key),
          element = was && was.same === same ? was.element : this.block(b, key);
        kept.set(key, { same, element });
        return element;
      }),
    );
    this.blocks = kept;
  }

  /** A line of words and names: each name a link to its page. */
  private line(line: Line, cls?: string): HTMLElement {
    const box = el("span", cls);
    for (const s of line) {
      if (typeof s === "string") box.append(s);
      else box.append(this.link(s.text, s.ref));
    }
    return box;
  }

  /** An ⓘ opening the concept a number is a measure of (M97). */
  private conceptLink(concept: string, label: string): HTMLElement {
    const a = el("a", "concept-link", "ⓘ");
    a.href = `#concept:${concept}`;
    a.title = `What is ${label.toLowerCase()}?`;
    a.setAttribute("aria-label", `What is ${label.toLowerCase()}?`);
    a.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.hoverTips?.close();
      void this.open(`concept:${concept}`);
    };
    this.hoverTips?.attach(a, () => this.hoverTips!.tipOf(`concept:${concept}`));
    return a;
  }

  /** A name that opens its page: a link in the line's words, wrapping with them. */
  private link(text: string, ref: string): HTMLElement {
    const a = el("a", "ref-link", text);
    a.href = `#${ref}`;
    // (A realm named bears its arms.)
    if (this.arms && ref.startsWith("pol:")) a.prepend(this.arms.shield(ref, 12));
    a.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.hoverTips?.close();
      void this.open(ref);
    };
    // (Rested on, on a desk, it tells of its thing in a few words.)
    this.hoverTips?.attach(a, () => this.hoverTips!.tipOf(ref));
    return a;
  }

  /** What a tool said of itself when its page was last left, given to it once as it is drawn there again. */
  private keptOf(key: string): { kept?: unknown } {
    if (!this.toolKept.has(key)) return {};
    const kept = this.toolKept.get(key);
    this.toolKept.delete(key);
    return { kept };
  }

  private block(b: Block, key: string): HTMLElement {
    const box = el("div", `block block-${b.type}`);
    const title = "title" in b && b.title ? el("h3", undefined, b.title) : null;
    if (title) {
      // (Its glyph drawn of its own numbers, or its words': ui/page-art.ts.)
      const art = this.artOn ? this.page?.art : undefined,
        glyph = art ? sectionGlyph(b, paletteOf(art.world), 15) : null;
      if (glyph) title.prepend(glyph);
      box.append(title);
    }
    switch (b.type) {
      case "text":
        for (const l of b.lines) box.append(el("p").appendChild(this.line(l)).parentElement!);
        break;
      case "board":
        box.append(this.board(b));
        if (title) title.remove();
        break;
      case "facts": {
        const facts = el("div", "facts");
        b.rows.forEach((r, i) => facts.append(this.fact(r, `${key}:${i}`)));
        box.append(facts);
        break;
      }
      case "list": {
        // (No more lines than LIST_MOST are drawn, whatever a page sends: an open page is drawn again whole each time
        // it changes, and a list of tens of thousands of lines drawn every two seconds outruns the collector.)
        const shown = b.items.length > LIST_MOST ? b.items.slice(0, LIST_MOST) : b.items,
          more = (b.more ?? 0) + b.items.length - shown.length;
        box.append(...shown.map((item) => this.item(item)));
        if (more) box.append(el("p", "muted more", `and ${more.toLocaleString("en-US")} more`));
        break;
      }
      case "table":
        box.append(this.table(b.columns, b.rows, key, b.few, b.fit, b.filter));
        break;
      case "lines":
        // (Lines of far different sizes: each its own small chart, side by side.)
        if (b.apart) {
          const grid = el("div", "charts-apart");
          for (const s of b.series)
            grid.append(
              lineChart(s.points, {
                label: s.name,
                format: unitFormat(b.unit),
                zero: b.unit === "people" || b.unit === "count",
                color: s.color,
              }),
            );
          box.append(grid);
          break;
        }
        box.append(
          linesChart(b.series, {
            label: b.title,
            format: unitFormat(b.unit),
            zero: b.unit === "people" || b.unit === "count",
            key: (s) => {
              const ref = b.series.find((x) => x.name === s.name)?.ref;
              return ref ? this.link(s.name, ref) : el("span", "key-name", s.name);
            },
          }),
        );
        if (title) title.remove();
        break;
      case "tally":
        box.append(
          tallyChart(
            [
              { name: this.line(b.sides[0].name), color: b.sides[0].color },
              { name: this.line(b.sides[1].name), color: b.sides[1].color },
            ],
            b.rows,
          ),
        );
        break;
      case "bars":
        box.append(
          barsChart(
            b.bars.map((x) => ({
              label: this.line(x.label),
              value: x.value,
              ...(x.color ? { color: x.color } : {}),
              ...(x.ref ? { open: () => void this.open(x.ref!) } : {}),
            })),
            unitFormat(b.unit),
            b.wrap,
          ),
        );
        break;
      case "timeline":
        box.append(
          timelineChart(
            b.rows.map((r) => ({
              label: this.line(r.label),
              from: r.from,
              to: r.to,
              ...(r.color ? { color: r.color } : {}),
              ...(r.words ? { words: r.words } : {}),
              ...(r.ref ? { open: () => void this.open(r.ref!) } : {}),
            })),
            b.from,
            b.to,
            b.wrap,
          ),
        );
        break;
      case "series":
        // (A year tapped stays picked as the page is read again.)
        box.append(
          seriesChart(b, {
            ...(this.picks.has(key) ? { picked: this.picks.get(key)! } : {}),
            pick: (year) => {
              if (year === undefined) this.picks.delete(key);
              else this.picks.set(key, year);
            },
          }),
        );
        if (title) title.remove();
        break;
      case "beliefs":
        box.append(beliefsChart(b.rows, (words) => this.line(words), b.note));
        break;
      case "evidence":
        box.append(
          evidenceChart(
            b,
            (ref) => void this.open(ref),
            this.arms ? (ref, size) => this.arms!.shield(ref, size) : undefined,
          ),
        );
        break;
      case "taught":
        box.append(taughtChart(b, (text, ref) => this.link(text, ref)));
        break;
      case "chart":
        box.append(
          lineChart(b.points, {
            label: b.title,
            format: unitFormat(b.unit),
            zero: b.unit === "people" || b.unit === "count",
          }),
        );
        if (title) title.remove();
        break;
      case "thread": {
        // Back to the beginning (Phase 36 M182): a step a scale further back, each on the thread
        // down the page — its sign, its scale and when, its words; the step itself opens its page.
        const thread = el("ol", "thread");
        for (const step of b.steps) {
          const li = el("li", "thread-step"),
            head = el("div", "thread-head");
          head.append(el("span", "thread-scale", step.scale), el("span", "thread-when", step.when));
          const body = el("div", "thread-body");
          body.append(head, this.line(step.line, "thread-line"));
          li.append(el("span", "thread-icon", step.icon), body);
          if (step.ref) {
            const ref = step.ref;
            li.classList.add("opens");
            li.onclick = (e) => {
              if ((e.target as HTMLElement).closest("a")) return;
              void this.open(ref);
            };
          }
          thread.append(li);
        }
        box.append(thread);
        break;
      }
      case "why": {
        const w = el("div", "why");
        void this.why.show(b.ref, w);
        box.append(w);
        break;
      }
      case "owning": {
        // Who holds whom (sim/finance): a square of realms in their colours, each row a people, each column a realm.
        const n = b.realms.length,
          grid = el("div", "owning"),
          said = el("p", "muted owning-said", ""),
          css = (c: readonly number[], a = 1) =>
            `rgba(${c.map((v) => Math.round(v * 255)).join(",")},${a})`,
          most = Math.max(1e-9, ...b.cells.flat()),
          head = (i: number, cls: string) => {
            const r = b.realms[i]!,
              h = el("button", `owning-head ${cls}`);
            h.type = "button";
            h.title = r.name;
            h.setAttribute("aria-label", r.name);
            if (this.arms) h.append(this.arms.shield(r.ref, 16));
            else {
              const dot = el("span", "swatch");
              dot.style.background = css(r.color);
              h.append(dot);
            }
            if (cls === "owning-row") h.append(el("span", "owning-name", r.name));
            h.onclick = () => void this.open(r.ref);
            return h;
          };
        grid.style.gridTemplateColumns = `minmax(20px, 1fr) repeat(${n}, minmax(0, 44px))`;
        grid.append(el("span", "owning-corner", "holds ▸"));
        for (let j = 0; j < n; j++) grid.append(head(j, "owning-col"));
        for (let i = 0; i < n; i++) {
          grid.append(head(i, "owning-row"));
          for (let j = 0; j < n; j++) {
            const v = b.cells[i]?.[j] ?? 0,
              cell = el(
                "button",
                `owning-cell${i === j ? " owning-self" : v > 0 ? " owning-some" : ""}`,
              );
            cell.type = "button";
            const words =
              i === j
                ? `${b.realms[i]!.name}: itself`
                : v > 0
                  ? `The people of ${b.realms[i]!.name} hold ${(v * 100).toFixed(v >= 0.1 ? 0 : 1)}% of ${b.realms[j]!.name}'s listed works and debt`
                  : `The people of ${b.realms[i]!.name} hold nothing of ${b.realms[j]!.name}'s`;
            cell.title = words;
            cell.setAttribute("aria-label", words);
            if (i !== j && v > 0)
              cell.style.background = css(b.realms[i]!.color, 0.25 + 0.75 * Math.sqrt(v / most));
            cell.onclick = () => (said.textContent = words);
            grid.append(cell);
          }
        }
        box.append(grid, said);
        if (b.note) box.append(el("p", "muted makeup-note", b.note));
        break;
      }
      case "composition": {
        // What something is made of (Phase 15 M122): one bar of its parts, then each part.
        const bar = el("div", "makeup-bar"),
          rows = el("div", "makeup-rows"),
          css = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;
        for (const part of b.parts) {
          if (part.share > 0.004) {
            const piece = el("span", "makeup-piece");
            piece.style.flexGrow = String(part.share);
            piece.style.background = css(part.color);
            bar.append(piece);
          }
          const row = el("div", "makeup-row"),
            swatch = el("span", "makeup-swatch");
          swatch.style.background = css(part.color);
          const name = this.line(part.name);
          if (part.thumb) {
            row.classList.add("makeup-pictured");
            name.prepend(lazyThumb(part.thumb, 28, "thumb makeup-thumb"));
          }
          row.append(
            swatch,
            name,
            el(
              "span",
              "makeup-share",
              part.share >= 0.1
                ? `${Math.round(part.share * 100)}%`
                : `${(part.share * 100).toFixed(part.share >= 0.001 ? 1 : 2)}%`,
            ),
            el("span", "makeup-amount", part.amount ?? ""),
          );
          rows.append(row);
        }
        box.append(bar, rows);
        if (b.note) box.append(el("p", "muted makeup-note", b.note));
        break;
      }
      case "flow": {
        // A store's year (Phase 15 M123): began with, each line in or out, ended with, and
        // whether the books balance.
        const table = el("div", "flow"),
          n = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ","),
          row = (cls: string, sign: string, label: Line | string, v: number) => {
            const r = el("div", `flow-row ${cls}`);
            r.append(
              el("span", "flow-sign", sign),
              typeof label === "string" ? el("span", "flow-label", label) : this.line(label),
              el("span", "flow-value", n(v)),
            );
            return r;
          };
        table.append(row("flow-open", "", "Began with", b.opening));
        for (const x of b.rows)
          table.append(
            row(x.sign > 0 ? "flow-in" : "flow-out", x.sign > 0 ? "+" : "−", x.label, x.value),
          );
        table.append(row("flow-close", "=", b.closingWords ?? "Ended with", b.closing));
        box.append(table);
        box.append(
          el(
            "p",
            b.balanced ? "flow-check ok" : "flow-check off",
            b.balanced
              ? `✓ The books balance${b.unit ? ` (${b.unit})` : ""}: what came and went accounts for every unit.`
              : "✗ The books do not balance.",
          ),
        );
        break;
      }
      case "chips": {
        // What someone is like (Phase 14 M118): each a chip that opens its page.
        const chips = el("div", "chips");
        for (const c of b.chips) {
          const chip = c.ref
            ? this.link(`${c.icon} ${c.name}`, c.ref)
            : el("span", undefined, `${c.icon} ${c.name}`);
          chip.classList.add("chip");
          if (c.words) chip.title = c.words;
          chips.append(chip);
        }
        box.append(chips);
        break;
      }
      case "tree": {
        // A family's tree (Phase 14 M118): each generation a row, the eldest first.
        const tree = el("div", "family-tree");
        for (const r of b.rows) {
          const row = el("div", "tree-row"),
            people = el("div", "tree-people");
          row.append(el("div", "tree-label", r.label));
          for (const person of r.people) {
            const cell = el(
              "div",
              `tree-person ${person.woman ? "woman" : "man"}${person.self ? " self" : ""}${person.dead ? " dead" : ""}`,
            );
            cell.append(
              el("span", "tree-sign", person.dead ? "✝" : person.woman ? "♀" : "♂"),
              this.line(person.name),
              el("span", "tree-note", person.note),
            );
            people.append(cell);
          }
          row.append(people);
          tree.append(row);
        }
        box.append(tree);
        break;
      }
      case "sides": {
        // Two worlds side by side (F5): a row's label across both, then their two cells.
        const sides = el("div", "sides"),
          head = el("div", "sides-head");
        head.append(this.line(b.names[0]), this.line(b.names[1]));
        sides.append(head);
        for (const r of b.rows) {
          const row = el("div", r.parts ? "sides-row parts" : "sides-row"),
            cells = el("div", "sides-cells");
          row.append(el("div", "sides-label", r.label));
          for (const c of r.cells) {
            const cell = el("div", `sides-cell ${c.tone}`);
            cell.append(this.line(c.line, "sides-big"));
            if (c.why) cell.append(this.line(c.why, "sides-why"));
            cells.append(cell);
          }
          row.append(cells);
          sides.append(row);
        }
        box.append(sides);
        break;
      }
      case "phylo":
        // A tree of life (Phase 17 M129): each line's name opens its page.
        box.append(
          phyloChart(b, {
            label: (l) => this.link(l.name, l.ref),
            open: (ref) => void this.open(ref),
          }),
        );
        break;
      case "lineup":
        box.append(lineupStrip(b, (ref) => void this.open(ref)));
        break;
      case "drop":
        // A drop under the glass (Phase 17 M131): its kinds' names open their lines' pages.
        box.append(
          dropView(b, {
            // (Another world's small lives have no lines of a tree to open.)
            label: (k) => (k.ref ? this.link(k.name, k.ref) : el("span", "drop-name", k.name)),
          }),
        );
        break;
      case "anatomy": {
        const canvas = el("canvas", "anatomy"),
          p = this.page?.portrait;
        box.append(canvas);
        if (p)
          // (Drawn once it has its width.)
          requestAnimationFrame(() =>
            drawAnatomy(canvas, p, Math.max(260, box.clientWidth || 320), 230),
          );
        break;
      }
      case "body":
        // A body drawn whole (Phase 55 wave 5): each member of their people's plan as it is.
        box.append(bodyView(b));
        break;
      case "tool":
        drawTool(box, b.tool, b.args, {
          client: this.client,
          refresh: () => {
            // (The tool acted: it is drawn anew with what now stands, not kept as it was.)
            const ref = this.current;
            this.blocks.delete(key);
            if (ref) void this.show(ref, false);
          },
          open: (ref) => void this.open(ref),
          // (Come back to: what it said of itself as its page was left, once; and the way to say it again.)
          ...this.keptOf(key),
          keep: (read) => this.toolReads.set(key, read),
          placed: () => this.letGo?.(),
          ...(this.onWatch ? { watch: this.onWatch } : {}),
          ...(this.onLanding ? { landing: this.onLanding } : {}),
          ...(this.onStarFight ? { starFight: this.onStarFight } : {}),
          ...(this.onNationFall ? { nationFall: this.onNationFall } : {}),
          ...(this.onRaid ? { raid: this.onRaid } : {}),
          ...(this.onFight ? { fight: this.onFight } : {}),
          ...(this.onNear ? { near: this.onNear } : {}),
          ...(this.onFolk ? { folk: this.onFolk } : {}),
          ...(this.onEnter ? { enter: this.onEnter } : {}),
          ...(this.onMeeting ? { meeting: this.onMeeting } : {}),
          ...(this.onFolkLandfall ? { folkLandfall: this.onFolkLandfall } : {}),
          ...(this.onJump ? { jump: this.onJump } : {}),
          ...(this.onFar ? { far: this.onFar } : {}),
          ...(this.onBattle ? { battle: this.onBattle } : {}),
          ...(this.onWar ? { war: this.onWar } : {}),
          ...(this.onWars ? { wars: this.onWars } : {}),
          ...(this.onTouched ? { touched: this.onTouched } : {}),
          ...(this.onPossess ? { possess: this.onPossess } : {}),
          ...(this.onLive ? { live: this.onLive } : {}),
          ...(this.onLeaderHome ? { leaderHome: this.onLeaderHome } : {}),
          ...(this.onLeaderRule ? { leaderRule: this.onLeaderRule } : {}),
          ...(this.tidings
            ? { follow: (ref: string, what: string) => this.tidings!.follow(ref, what, true) }
            : {}),
          ...(this.onHomeLook ? { homeLook: this.onHomeLook } : {}),
          ...(this.onHear ? { hear: this.onHear } : {}),
        });
        break;
    }
    return box;
  }

  /** A fact: its label, its value (names linked), and — asked — its why and its parts. */
  private fact(r: Stat, key: string): HTMLElement {
    const row = el("div", "fact"),
      label = el("span", "fact-label", r.label);
    // (What it is a measure of: its page in the book of concepts.)
    if (r.concept) label.append(this.conceptLink(r.concept, r.label));
    const value = this.line(r.value, "fact-value");
    // (Its picture before its words, drawn once on screen; pressed, it is seen large: ui/thumbs.ts.)
    if (r.thumb)
      value.prepend(
        lazyThumb(
          r.thumb,
          40,
          "thumb fact-thumb",
          () => `${r.label}: ${r.value.map((x) => (typeof x === "string" ? x : x.text)).join("")}`,
        ),
      );
    if (r.parts?.length) this.hoverTips?.attach(value, () => this.breakdown(r));
    row.append(label, value);
    if (r.why || r.parts?.length) {
      const ask = el("button", "ask", "?"),
        more = el("div", "fact-more");
      ask.title = "Why is it so?";
      ask.setAttribute("aria-label", `Why: ${r.label}`);
      const set = (on: boolean) => {
        more.hidden = !on;
        ask.classList.toggle("on", on);
        if (on) {
          more.replaceChildren(...this.statParts(r).slice(1));
          this.opened.add(key);
        } else this.opened.delete(key);
      };
      ask.onclick = () => {
        const on = !ask.classList.contains("on");
        set(on);
        if (on) this.onAsked();
      };
      row.append(ask);
      const wrap = el("div", "fact-wrap");
      wrap.append(row, more);
      set(this.opened.has(key));
      return wrap;
    }
    return row;
  }

  /** A market's board: painted planks, a line a good, each opening its page (Markets, first slice). */
  private board(b: Extract<Block, { type: "board" }>): HTMLElement {
    const plank = el("div", "price-board");
    if (b.title) plank.append(el("div", "board-cap", b.title));
    if (b.known)
      plank.append(el("p", "board-known").appendChild(this.line(b.known)).parentElement!);
    if (b.coin) plank.append(el("p", "board-coin").appendChild(this.line(b.coin)).parentElement!);
    const shelves = new Set(b.rows.map((r) => r.shelf));
    let shelf = -1;
    for (const r of b.rows) {
      if (r.shelf !== shelf && shelves.size > 1)
        plank.append(el("div", "board-shelf", b.shelves[r.shelf] ?? ""));
      shelf = r.shelf;
      const row = el("button", `board-row tone-${r.tone}${r.price ? "" : " board-way"}`),
        name = el("span", "board-name", r.name),
        tag = el("span", "board-tag", r.words);
      if (r.each) name.append(el("small", undefined, r.each));
      if (r.trend) tag.append(el("small", undefined, `${r.arrow} ${r.trend}`.trim()));
      const icon = el("span", "board-icon", r.thumb ? "" : r.icon);
      if (r.thumb) icon.append(lazyThumb(r.thumb, 26, "thumb board-thumb"));
      row.append(icon, name);
      if (r.price) row.append(el("span", "board-price", r.price), tag);
      row.onclick = () => void this.open(r.ref);
      plank.append(row);
    }
    if (b.more)
      plank.append(
        el("p", "board-more", `and ${b.more.toLocaleString("en-US")} more between them`),
      );
    return plank;
  }

  private item(item: Item): HTMLElement {
    const row = el(
      "div",
      `${item.ref ? "line entry" : "entry"}${item.tone ? ` tone-${item.tone}` : ""}`,
    );
    if (item.thumb) row.append(thumbOf(item.thumb));
    if (item.swatch) {
      const dot = el("span", "swatch");
      dot.style.background = `rgb(${item.swatch.map((c) => Math.round(c * 255)).join(",")})`;
      row.append(dot);
    }
    row.append(this.line(item.line));
    if (item.ref) {
      const ref = item.ref;
      row.onclick = () => void this.open(ref);
    }
    // (One it names, gone to or followed at a press, their page not opened: asked 2026-11-18.)
    if (item.who) {
      const who = item.who,
        acts = el("span", "entry-acts"),
        go = el("button", "entry-act", "⌖ Go");
      go.title = "Go to them";
      go.setAttribute("aria-label", "Go to them");
      go.onclick = async (e) => {
        e.stopPropagation();
        const place = await this.client.query<Place | null>({ type: "place", args: { ref: who } });
        if (place) this.onGoTo(place, who);
        else this.note("History keeps no place for them to go to.");
      };
      acts.append(go);
      if (this.tidings) {
        const f = this.tidings.follow(who, "them", true);
        f.classList.add("entry-act");
        f.addEventListener("click", (e) => e.stopPropagation());
        acts.append(f);
      }
      row.classList.add("with-acts");
      row.append(acts);
    }
    return row;
  }

  /**
   * A table whose columns sort at a tap (a second tap the other way), its first rows shown
   * and the rest at "show all" — both kept as the page is read again.
   */
  private table(
    columns: readonly string[],
    rows: readonly Row[],
    key: string,
    few = TABLE_ROWS,
    fit = false,
    filter?: number,
  ): HTMLElement {
    const box = el("div", "table-wrap"),
      table = el("table", fit ? "table fit" : "table"),
      head = el("tr"),
      body = el("tbody"),
      state = this.sorts.get(key) ?? { by: -1, down: true, all: false },
      more = el("button", "show-all");
    this.sorts.set(key, state);
    let { by, down } = state;
    // (A column its rows are filtered by: a chip for each of its words, the most rows first, and "All".)
    const words = new Map<string | number, number>();
    if (filter !== undefined)
      for (const r of rows) {
        const w = r.keys?.[filter];
        if (w !== undefined && w !== "") words.set(w, (words.get(w) ?? 0) + 1);
      }
    if (state.only !== undefined && !words.has(state.only)) delete state.only;
    const chips = el("div", "table-filter");
    const fill = () => {
      const order =
        state.only === undefined ? [...rows] : rows.filter((r) => r.keys?.[filter!] === state.only);
      if (by >= 0)
        order.sort((a, b) => {
          const x = a.keys?.[by],
            y = b.keys?.[by];
          if (x === undefined || y === undefined) return 0;
          const c =
            typeof x === "number" && typeof y === "number"
              ? x - y
              : String(x) < String(y)
                ? -1
                : String(x) > String(y)
                  ? 1
                  : 0;
          return down ? -c : c;
        });
      const shown = state.all ? order : order.slice(0, few);
      more.hidden = shown.length === order.length;
      more.textContent = `Show all ${order.length.toLocaleString("en-US")}`;
      body.replaceChildren(
        ...shown.map((r) => {
          const tr = el("tr", r.ref ? "row entry" : "row");
          r.cells.forEach((c, i) => {
            const td = el("td");
            // (A number in a table fitted to the page is never broken across lines: "96,39" over "8" on a phone. Only a
            // number: a cell sorted by one and told in words, an alliance member's "Coal and steam, knows 60" or "year 435 by
            // a pact with Murnar", wraps as words do, where kept on one line it made the Members tab 642 wide in 382.)
            if (
              fit &&
              typeof r.keys?.[i] === "number" &&
              !/\s/.test(
                c
                  .map((x) => (typeof x === "string" ? x : x.text))
                  .join("")
                  .trim(),
              )
            )
              td.className = "num";
            if (i === 0 && r.thumb) td.append(thumbOf(r.thumb));
            if (i === 0 && r.swatch) {
              const dot = el("span", "swatch");
              dot.style.background = `rgb(${r.swatch.map((c) => Math.round(c * 255)).join(",")})`;
              td.append(dot);
            }
            td.append(this.line(c));
            tr.append(td);
          });
          if (r.ref) {
            const ref = r.ref;
            tr.onclick = () => void this.open(ref);
          }
          return tr;
        }),
      );
    };
    columns.forEach((c, i) => {
      const th = el("th"),
        b = el("button", "sort", c);
      b.onclick = () => {
        if (by === i) down = !down;
        else {
          by = i;
          down = true;
        }
        state.by = by;
        state.down = down;
        for (const x of head.querySelectorAll(".sort")) x.classList.remove("on", "up");
        b.classList.add("on");
        b.classList.toggle("up", !down);
        fill();
      };
      if (by === i) b.classList.add("on");
      if (by === i && !down) b.classList.add("up");
      th.append(b);
      head.append(th);
    });
    const thead = el("thead");
    thead.append(head);
    table.append(thead, body);
    more.onclick = () => {
      state.all = true;
      fill();
    };
    const choose = () =>
      chips.replaceChildren(
        ...[
          [undefined, rows.length] as const,
          ...[...words].sort((a, b) => b[1] - a[1] || (String(a[0]) < String(b[0]) ? -1 : 1)),
        ].map(([w, n]) => {
          const b = el(
            "button",
            state.only === w ? "filter-chip on" : "filter-chip",
            `${w === undefined ? "All" : String(w)} (${n.toLocaleString("en-US")})`,
          );
          b.setAttribute("aria-pressed", String(state.only === w));
          b.onclick = () => {
            if (w === undefined) delete state.only;
            else state.only = w;
            choose();
            fill();
          };
          return b;
        }),
      );
    fill();
    box.append(table, more);
    // (Scrolled sideways, its first column stays at the left with a ground and an edge of its own: app/y2k.css.)
    // (A page read again every two seconds is drawn anew: as it was, at once, and seen to when it has been put back.)
    const slide = () => {
      state.slid = box.scrollLeft > 1;
      box.classList.toggle("slid", state.slid);
    };
    box.addEventListener("scroll", slide, { passive: true });
    if (state.slid) {
      box.classList.add("slid");
      if (typeof requestAnimationFrame === "function")
        requestAnimationFrame(() => requestAnimationFrame(() => box.isConnected && slide()));
    }
    // (A table fitted to the page that runs past it all the same: its first column, which stays, keeps its words whole.)
    if (fit && typeof ResizeObserver === "function") {
      box.classList.toggle("over", !!state.over);
      // (Read at the next frame: changed as it is told of, the browser says its telling went round in a loop.)
      new ResizeObserver(() =>
        requestAnimationFrame(() => {
          if (!box.clientWidth) return;
          state.over = box.scrollWidth > box.clientWidth + 1;
          box.classList.toggle("over", state.over);
        }),
      ).observe(table);
    }
    if (words.size < 2) return box;
    // (Its chips stand over the table, never scrolled sideways with it.)
    choose();
    const outer = el("div", "table-filtered");
    outer.append(chips, box);
    return outer;
  }
}
