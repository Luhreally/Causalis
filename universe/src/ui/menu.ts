// The Menu (the New layout's, ui/layout.ts): one ☰ on the corner's rail, at every scale, in place of the fifteen
// signs in the world's bar (which only the world's own view had: from a town there was no way to the settings, the
// saves or the help but back up to the world). It opens a sheet — at the foot of a phone, under the thumb — that
// names everything in four groups: the world's books, where to go, the game, and help. A field at its top finds any
// of them by name, and any tab of the world's long pages (the Ledger's thirty, the Chronicle's eight), one tap to
// open. Settings, the saves and the help are pages of the sheet itself, with Back and Forward between them. While it
// is open it is what is looked at: the rest of the chrome waits under it and is there again as it is put by, so it
// lies over nothing. It only reads, and asks for what the bar's signs asked for.
import type { HostClient, PageModel } from "../bridge/index.ts";
import { KEY_LINES, steerWords, typing } from "./keys.ts";
import { layoutNow, layoutSwitch, onLayout } from "./layout.ts";
import { el } from "./why.ts";

/** What the Menu asks of the game: what the bar's signs asked, by name. */
export type MenuHost = {
  readonly client: HostClient;
  /** Open a thing's page in the page window. */
  open(ref: string): void;
  /** Whether the world's own view (the globe) is what is looked at: some things start only from there. */
  atWorld(): boolean;
  /** The settings and the saves, drawn into the sheet's own boxes. */
  settings(facts: HTMLElement, note: HTMLElement, alive: () => boolean): void;
  saves(facts: HTMLElement, note: HTMLElement, alive: () => boolean): Promise<void>;
  /** Keep the world now; says how it went. */
  save(): Promise<string>;
  /** Out to the star's system; the world's own beginning; back to the title (each says how it goes, if it says). */
  sky(): void;
  genesis(): void;
  line(): void;
  powers(): void;
  title(): Promise<string>;
  /** The guided walk again. */
  walk(): void;
  /** Search for anything of the world by name (the rail's 🔍). */
  search(): void;
  /** How to play, as the title screen tells it. */
  readonly how: readonly string[];
};

/** A guide to one way of playing: a mode names its own (a town run, a life lived) as it is built in. */
export type Guide = {
  readonly id: string;
  readonly icon: string;
  readonly name: string;
  /** A few words under its name. */
  readonly words: string;
  /** What it says, a line each; or what opens it (a mode's own "?" pages, its What now?). */
  readonly lines?: readonly string[];
  readonly open?: () => void;
};

const GUIDES: Guide[] = [
  {
    id: "watch",
    icon: "🌍",
    name: "Watching the world",
    words: "lenses, the news, asking why",
    lines: [
      "The world runs on its own. Tap any land, town, person or line of news to open its page; every line on a page that stands for something opens its why, and each why opens onto its causes.",
      "The lenses colour the world by one thing at a time — people, food, trade, realms, tongues, faiths. The key under them says what the colours mean.",
      "The numbers by the date count the world: each opens the list it counts. The chip beside the date says what age the world has come to, and what it could come to next.",
      "📌 follows a realm, a town or a person: their news comes to you, and they are listed under 📌 on the rail.",
    ],
  },
  {
    id: "time",
    icon: "⏯️",
    name: "Time",
    words: "pause, speeds, each scale's own clock",
    lines: [
      "Pause and the speeds are by the date. Space pauses; 1 to 5 choose a speed.",
      "Each scale has its own clock: a world's speeds are years, a land's months, a town's hours.",
      "After a long run a note says what happened while it ran; “Read them” opens those years in the Chronicle.",
    ],
  },
  {
    id: "hand",
    icon: "✋",
    name: "The god's hand",
    words: "acts, brushes, what follows",
    lines: [
      "✋ (at the foot of the screen) is your hand: take an act — rain, a harvest, a plague, a war set between two realms — then touch where it falls. Each act says what it will do before it is done.",
      "🖌️ on the rail paints over many lands at once.",
      "What you do is history's: it is written in the Chronicle, and what follows is theirs.",
      "Lay your hand on a town and everyone there is someone: open any of them to bless, curse, heal, inspire — or live as them.",
    ],
  },
  {
    id: "scales",
    icon: "🔭",
    name: "Closer and farther",
    words: "a land, a town, the sky, the stars",
    lines: [
      "Tap a land, then “Look closer”, to go down to its towns; tap a town to go down into its streets. “‹ The world” and “‹ The land” lead back up. Zooming all the way in or out goes through to the next scale too.",
      "☰ Menu › The sky goes out to the star's worlds, and on to the stars around and the galaxy.",
      "In a town: its stores, its market's board, what it asks of you and its money are the buttons in its bar.",
    ],
  },
  {
    id: "lives",
    icon: "🏠",
    name: "Living a life, ruling a realm",
    words: "be one of them for a while",
    lines: [
      "“🏠 Live here”, in a land's or a town's bar, lets you choose one of its people and live as them: their day, their work, their family. Leaving gives the world back as it stands.",
      "A ruler can be played: “👑 Rule as them” is on their card, under Leaders on their realm's page. The realm's choices come to you as they would come to them.",
      "While you live a life the god's chrome waits; the life's own bar has its own way out.",
    ],
  },
  {
    id: "war",
    icon: "⚔️",
    name: "Wars and battles",
    words: "watching them fought",
    lines: [
      "⚔️ by the date opens every war. A war's page offers “▶ Watch the war unfold” on the globe, and a battle's “⚔️ Watch the battle” on its field.",
      "A battle has its own clock, and its own bar says who stands where. How much blood is drawn is yours to choose: ☰ Menu › Settings.",
    ],
  },
];

/**
 * A mode's guide named in the Menu's help (its lessons, its "?" pages, its What now?): one of the same id is
 * replaced, so a mode may name its own over a general one.
 */
export function registerGuide(g: Guide): void {
  const at = GUIDES.findIndex((x) => x.id === g.id);
  if (at >= 0) GUIDES[at] = g;
  else GUIDES.push(g);
}

/** The world's long pages whose tabs the Menu's field finds, each by the name it is told by. */
const BOOKS: readonly (readonly [ref: string, icon: string, name: string])[] = [
  ["world:ledger", "📊", "Ledger"],
  ["world:chronicle", "📜", "Chronicle"],
  ["world:stats", "📈", "Numbers"],
  ["world:matter", "🧪", "Matter"],
  ["world:means", "🧭", "What it can do"],
];

type Entry = {
  readonly id: string;
  readonly icon: string;
  readonly name: string;
  readonly words: string;
  /** Other words it is found by. */
  readonly also?: string;
  /** It starts only from the world's own view. */
  readonly world?: boolean;
  readonly run: () => void | Promise<void>;
};
/** A tab of one of the world's long pages, as the Menu's field finds it. */
type FoundTab = { ref: string; icon: string; book: string; group: string; name: string };
type View = { readonly id: string; readonly title: string; readonly arg?: string };

export class Menu {
  /** The rail's ☰ (New layout only: Classic's bar keeps its signs). */
  readonly button = el("button", "menu-open");
  readonly element = el("div", "menu-hub");
  private readonly sheet = el("section", "menu-sheet");
  private readonly back = el("button", "nav-back", "◀");
  private readonly forward = el("button", "nav-forward", "▶");
  private readonly title = el("h2", "menu-title");
  private readonly body = el("div", "menu-body");
  private readonly said = el("p", "menu-said muted");
  private readonly host: MenuHost;
  private views: View[] = [{ id: "root", title: "Menu" }];
  private at = 0;
  /** Each long page's tabs, read once when the field is first typed in. */
  private tabs: FoundTab[] | null = null;
  private asking = false;
  private token = 0;

  constructor(rail: HTMLElement, hud: HTMLElement, host: MenuHost) {
    this.host = host;
    this.button.append(el("span", undefined, "☰"), el("span", "word", "Menu"));
    this.button.title = "Menu (M)";
    this.button.setAttribute("aria-label", "Menu: the world's books, saves, settings, help");
    this.button.setAttribute("aria-haspopup", "dialog");
    this.button.onclick = () => (this.element.hidden ? this.open() : this.close());
    // (First on the rail: what folds behind the ⋯ folds from the rail's foot up, so the Menu never does. On a phone held
    // upright it stands at the screen's foot instead, under the thumb: app/layout.css.)
    rail.prepend(this.button);
    const close = el("button", "close", "×"),
      head = el("header", "menu-head");
    close.setAttribute("aria-label", "Close the menu");
    this.back.setAttribute("aria-label", "Back");
    this.forward.setAttribute("aria-label", "Forward");
    this.back.title = "Back";
    this.forward.title = "Forward";
    this.back.onclick = () => this.go(this.at - 1);
    this.forward.onclick = () => this.go(this.at + 1);
    close.onclick = () => this.close();
    head.append(this.back, this.forward, this.title, close);
    this.sheet.setAttribute("role", "dialog");
    this.sheet.setAttribute("aria-modal", "true");
    this.sheet.setAttribute("aria-label", "Menu");
    this.sheet.append(head, this.body, this.said);
    this.element.append(this.sheet);
    this.element.hidden = true;
    // (A touch beside the sheet puts it by.)
    this.element.addEventListener("pointerdown", (e) => {
      if (e.target === this.element) this.close();
    });
    hud.append(this.element);
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.element.hidden) {
        e.preventDefault();
        e.stopPropagation();
        if (this.at > 0) this.go(this.at - 1);
        else this.close();
        return;
      }
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || layoutNow() !== "new") return;
      if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        // (Only where its sign shows: a life lived, a realm ruled and the films have the screen to themselves.)
        if (!this.element.hidden) this.close();
        else if (this.button.getClientRects().length) this.open();
      }
    });
    const mark = () => {
      this.button.hidden = layoutNow() !== "new";
      // (Classic has no Menu: flipped to from the Menu itself, the sheet is put by, and the world's own Settings, where
      // Classic keeps the switch, is where the way back is.)
      if (layoutNow() !== "new") this.close();
    };
    onLayout(mark);
    mark();
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  /** Open the Menu at its first page, or at one of its pages ("settings", "saves", "help"). */
  open(view?: "settings" | "saves" | "help"): void {
    this.views = [{ id: "root", title: "Menu" }];
    this.at = 0;
    if (view) this.push({ id: view, title: TITLES[view] });
    this.say("");
    this.element.hidden = false;
    document.body.classList.add("menu-up");
    this.button.classList.add("on");
    this.draw();
  }

  close(): void {
    if (this.element.hidden) return;
    this.token++;
    this.element.hidden = true;
    document.body.classList.remove("menu-up");
    this.button.classList.remove("on");
    this.body.replaceChildren();
  }

  private say(words: string): void {
    this.said.textContent = words;
    this.said.hidden = !words;
  }

  /** A page of the sheet opened from the one shown: what was ahead of it is forgotten, as a browser forgets. */
  private push(v: View): void {
    this.views = [...this.views.slice(0, this.at + 1), v];
    this.at = this.views.length - 1;
  }

  private go(i: number): void {
    if (i < 0 || i >= this.views.length) return;
    this.at = i;
    this.say("");
    this.draw();
  }

  private show(v: View): void {
    this.push(v);
    this.say("");
    this.draw();
  }

  private draw(): void {
    const v = this.views[this.at]!,
      token = ++this.token,
      alive = () => token === this.token && !this.element.hidden;
    this.title.textContent = v.title;
    this.back.disabled = this.at === 0;
    this.forward.disabled = this.at >= this.views.length - 1;
    this.sheet.dataset.view = v.id;
    this.body.scrollTop = 0;
    if (v.id === "root") return this.drawRoot();
    const facts = el("div", "menu-page page"),
      note = el("div", "menu-note");
    this.body.replaceChildren(facts, note);
    if (v.id === "settings") this.host.settings(facts, note, alive);
    else if (v.id === "saves") void this.host.saves(facts, note, alive);
    else if (v.id === "help") this.drawHelp(facts);
    else if (v.id === "how") {
      const ul = el("ul", "menu-lines");
      for (const line of this.host.how) ul.append(el("li", undefined, line));
      facts.append(ul);
    } else if (v.id === "controls") this.drawControls(facts);
    else if (v.id === "guide") {
      const g = GUIDES.find((x) => x.id === v.arg),
        ul = el("ul", "menu-lines");
      for (const line of g?.lines ?? []) ul.append(el("li", undefined, line));
      facts.append(ul);
    }
  }

  /** The entries of the first page, by group. */
  private groups(): readonly (readonly [string, readonly Entry[]])[] {
    const h = this.host,
      page = (ref: string) => () => {
        this.close();
        h.open(ref);
      };
    return [
      [
        "The world",
        [
          {
            id: "chronicle",
            icon: "📜",
            name: "Chronicle",
            words: "what happened, year by year",
            also: "history story years ages firsts records events",
            run: page("world:chronicle"),
          },
          {
            id: "ledger",
            icon: "📊",
            name: "Ledger",
            words: "realms, wealth, wars and more, side by side",
            also: "compare tables list",
            run: page("world:ledger"),
          },
          {
            id: "numbers",
            icon: "📈",
            name: "Numbers",
            words: "the world's counts through the years, drawn",
            also: "charts graphs statistics stats",
            run: page("world:stats"),
          },
          {
            id: "what-it-can-do",
            icon: "🧭",
            name: "What it can do",
            words: "the age it has come to, and what the next asks",
            also: "stage age means measures road next progress",
            run: page("world:means"),
          },
          {
            id: "alliances",
            icon: "🤝",
            name: "Alliances",
            words: "who stands with whom, the greatest first",
            also: "blocs leagues pacts diplomacy",
            run: page("world:alliances"),
          },
          {
            id: "matter",
            icon: "🧪",
            name: "Matter",
            words: "every substance, reaction and element",
            also: "chemistry field guide materials",
            run: page("world:matter"),
          },
          {
            id: "begin-cell",
            icon: "🦠",
            name: "Begin as a cell",
            words: "Start or resume your line, from the first seas to the stars",
            also: "evolution spore swim divide live a line",
            world: true,
            run: () => { this.close(); h.line(); },
          },
          {
            id: "god-powers",
            icon: "✋",
            name: "God powers",
            words: "Choose a power, then tap the map",
            also: "god mode rain palette hand",
            world: true,
            run: () => { this.close(); h.powers(); },
          },
          {
            id: "tree-of-life",
            icon: "🌳",
            name: "Tree of life",
            words: "every line of descent, from the first cells",
            also: "species beasts evolution",
            run: page("world:tree"),
          },
          {
            id: "how-life-began",
            icon: "🧫",
            name: "How life began",
            words: "its dawn here, and what it runs on",
            also: "biochemistry origin cells",
            run: page("world:life"),
          },
          {
            id: "the-law",
            icon: "🌀",
            name: "The law",
            words: "this universe's law of the ways between stars",
            also: "lanes physics",
            run: page("world:law"),
          },
        ],
      ],
      [
        "Go",
        [
          {
            id: "the-sky",
            icon: "☀️",
            name: "The sky",
            words: "the star's worlds, and the stars beyond",
            also: "system galaxy space planets",
            world: true,
            run: () => {
              this.close();
              h.sky();
            },
          },
          {
            id: "its-beginning",
            icon: "🌱",
            name: "Its beginning",
            words: "its making, from the galaxy's birth",
            also: "genesis origin dawn",
            run: () => h.genesis(),
          },
          {
            id: "find",
            icon: "🔍",
            name: "Find by name",
            words: "a realm, a town, a war, a beast, someone",
            also: "search faith tongue person",
            run: () => {
              this.close();
              h.search();
            },
          },
        ],
      ],
      [
        "Game",
        [
          {
            id: "save",
            icon: "💾",
            name: "Save now",
            words: "keep this world as it stands",
            run: async () => {
              this.say("Saving…");
              this.say(`This world: ${await h.save()}.`);
            },
          },
          {
            id: "saves",
            icon: "📂",
            name: "Saves",
            words: "load or delete a kept world; files",
            also: "load open export import delete",
            run: () => this.show({ id: "saves", title: TITLES.saves }),
          },
          {
            id: "settings",
            icon: "⚙️",
            name: "Settings",
            words: "layout, sound, quality, the view, and more",
            also: "options graphics volume music disasters plagues gore speed",
            run: () => this.show({ id: "settings", title: TITLES.settings }),
          },
          ...(document.fullscreenEnabled
            ? [
                {
                  id: "full-screen",
                  icon: "⛶",
                  name: "Full screen",
                  words: document.fullscreenElement ? "leave the whole screen" : "the whole screen",
                  run: () =>
                    void (
                      document.fullscreenElement
                        ? document.exitFullscreen()
                        : document.documentElement.requestFullscreen({ navigationUI: "hide" })
                    ).catch(() => {}),
                } satisfies Entry,
              ]
            : []),
          {
            id: "main-menu",
            icon: "🏠",
            name: "Main menu",
            words: "back to the title; the world is kept first",
            also: "quit exit title new world",
            run: async () => {
              this.say("Keeping the world…");
              this.say(await h.title());
            },
          },
        ],
      ],
      [
        "Help",
        [
          {
            id: "help",
            icon: "❓",
            name: "Help",
            words: "the walk, how to play, controls, guides, concepts",
            also: "tutorial guide lessons keys what now concepts glossary",
            run: () => this.show({ id: "help", title: TITLES.help }),
          },
        ],
      ],
    ];
  }

  private row(e: Entry, under?: string): HTMLButtonElement {
    const b = el("button", "menu-row"),
      text = el("span", "menu-row-text"),
      off = !!e.world && !this.host.atWorld();
    b.dataset.menu = e.id;
    text.append(
      el("span", "menu-row-name", e.name),
      el(
        "span",
        "menu-row-words",
        off ? "from the world's own view (‹ The world)" : (under ?? e.words),
      ),
    );
    b.append(el("span", "menu-row-icon", e.icon), text);
    if (off) b.setAttribute("aria-disabled", "true");
    b.onclick = () => {
      if (off)
        return this.say(
          `${e.name} starts from the world's own view: go back up to the world first.`,
        );
      void e.run();
    };
    return b;
  }

  private drawRoot(): void {
    const field = el("input", "menu-field"),
      found = el("div", "menu-found"),
      all = el("div", "menu-groups"),
      groups = this.groups(),
      entries = groups.flatMap(([, list]) => list);
    field.type = "search";
    field.placeholder = "Find a page, a tab, a setting…";
    field.setAttribute("aria-label", "Find anything in the menu, or a tab of the world's pages");
    field.enterKeyHint = "search";
    for (const [name, list] of groups) {
      const g = el("div", "menu-group");
      g.dataset.group = name;
      g.append(el("h3", undefined, name), ...list.map((e) => this.row(e)));
      all.append(g);
    }
    const layout = el("div", "menu-group menu-layout");
    layout.append(el("h3", undefined, "Layout"), layoutSwitch());
    all.append(layout);
    found.hidden = true;
    const ask = () => {
      const q = field.value.trim().toLowerCase();
      found.hidden = !q;
      all.hidden = !!q;
      if (!q) return;
      if (!this.tabs && !this.asking) void this.readTabs().then(ask);
      const hit = (s: string) => s.toLowerCase().includes(q),
        rows: HTMLElement[] = [
          ...entries
            .filter((e) => hit(e.name) || hit(e.words) || hit(e.also ?? ""))
            .map((e) => this.row(e)),
          ...GUIDES.filter((g) => hit(g.name) || hit(g.words)).map((g) => this.guideRow(g)),
          ...(this.tabs ?? [])
            .filter((t) => hit(t.name) || hit(t.group))
            .slice(0, 40)
            .map((t) =>
              this.row(
                {
                  id: `tab:${t.ref}`,
                  icon: t.icon,
                  name: t.name,
                  words: "",
                  run: () => {
                    this.close();
                    this.host.open(t.ref);
                  },
                },
                `${t.book}${t.group ? ` › ${t.group}` : ""}`,
              ),
            ),
        ];
      found.replaceChildren(
        ...(rows.length
          ? rows
          : [el("p", "muted", this.asking ? "Looking…" : "Nothing in the menu by that name.")]),
        this.row({
          id: "find-world",
          icon: "🔍",
          name: `Find “${field.value.trim()}” in the world`,
          words: "a realm, a town, a faith, a war, a beast, someone",
          run: () => {
            const text = field.value.trim();
            this.close();
            this.host.search();
            const f = document.querySelector<HTMLInputElement>(".search-field");
            if (f) {
              f.value = text;
              f.dispatchEvent(new Event("input"));
            }
          },
        }),
      );
    };
    field.oninput = ask;
    field.onkeydown = (e) => {
      if (e.key === "Enter") found.querySelector<HTMLButtonElement>(".menu-row")?.click();
    };
    this.body.replaceChildren(field, found, all);
  }

  /** Each long page's tabs, asked of the host once (as opening each page asks). */
  private async readTabs(): Promise<void> {
    this.asking = true;
    const out: FoundTab[] = [];
    for (const [ref, icon, book] of BOOKS) {
      const page = await this.host.client
        .query<PageModel>({ type: "page", args: { ref } })
        .catch(() => null);
      for (const t of page?.tabs ?? [])
        out.push({ ref: `${ref}#${t.id}`, icon, book, group: t.group ?? "", name: t.name });
    }
    this.tabs = out;
    this.asking = false;
  }

  private guideRow(g: Guide): HTMLButtonElement {
    return this.row({
      id: `guide:${g.id}`,
      icon: g.icon,
      name: g.name,
      words: g.words,
      run: () => {
        if (g.open) {
          this.close();
          g.open();
        } else this.show({ id: "guide", title: g.name, arg: g.id });
      },
    });
  }

  /** Help: what to do next, the walk, how to play, the controls, every guide, the book of concepts. */
  private drawHelp(into: HTMLElement): void {
    const h = this.host,
      start = el("div", "menu-group"),
      guides = el("div", "menu-group"),
      look = el("div", "menu-group");
    start.append(
      el("h3", undefined, "Start here"),
      this.row({
        id: "whats-next",
        icon: "🧭",
        name: "What now?",
        words: "what this world has come to, and what stands between it and its next age",
        run: () => {
          this.close();
          h.open("world:means");
        },
      }),
      this.row({
        id: "walk",
        icon: "👣",
        name: "The guided walk",
        words: "six steps on the world itself; skip it at any step",
        world: true,
        run: () => {
          this.close();
          h.walk();
        },
      }),
      this.row({
        id: "how",
        icon: "📝",
        name: "How to play",
        words: "what the universe is, and how to watch it",
        run: () => this.show({ id: "how", title: "How to play" }),
      }),
      this.row({
        id: "controls",
        icon: "🎮",
        name: "Controls",
        words: "fingers, keys and the mouse",
        run: () => this.show({ id: "controls", title: "Controls" }),
      }),
    );
    guides.append(el("h3", undefined, "Guides"), ...GUIDES.map((g) => this.guideRow(g)));
    look.append(
      el("h3", undefined, "Look it up"),
      this.row({
        id: "concepts",
        icon: "📖",
        name: "The book of concepts",
        words: "every word the pages use, explained; each ⓘ opens its own",
        run: () => {
          this.close();
          h.open("concept:index");
        },
      }),
    );
    into.append(start, guides, look);
  }

  private drawControls(into: HTMLElement): void {
    const touch = el("ul", "menu-lines"),
      keys = el("div", "key-lines");
    for (const line of [
      `Over a world: ${steerWords("round")}`,
      `Over a land or a town: ${steerWords("flat")}`,
      "Tap anything to open it; ✋ takes an act, then a touch where it falls.",
    ])
      touch.append(el("li", undefined, line));
    keys.append(
      ...[...KEY_LINES, ["M", "this menu"] as const].map(([k, does]) => {
        const row = el("div", "key-line");
        row.append(el("kbd", undefined, k), el("span", undefined, does));
        return row;
      }),
    );
    into.append(
      el("h3", undefined, "Steering"),
      touch,
      el("h3", undefined, "Keys and the mouse"),
      keys,
    );
  }
}

const TITLES = { settings: "Settings", saves: "Saves", help: "Help" } as const;
