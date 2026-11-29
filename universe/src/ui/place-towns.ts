// Town to town's pages (town mode, U15): its neighbours, a row each (how it stands, where it lies, what the town's people
// think of its folk), a tap opening one on what stands between them, each a key to its own page, and the raids and brawls
// at the market met; and a raid's page: who and whence, where it stands, the alarm and what the town's people did (a row
// each, a key to their page), the answers open to the town (its own orders, each a key that says what it does, greyed with
// why where it cannot be given), how it went and what it cost. Laid as What now?'s rows are (each a row, its keys under
// it, every key a fingertip and worded), in the inspector's body; it asks for nothing itself.
// U17: a raid's fight at the walls (the squads that met them, how it went, who fell and where each stood), and the squads'
// page: each squad a card (who leads it and how many, where it stands and what that means as raiders come), its keys
// (🎯 Go to its leader, 📍 Post… where it stands, 👥 who is of it, each with 🚩 Lead), the call to arms where none stand to it.
import type {
  PlaceInspectNeighbours,
  PlaceInspectRaid,
  PlaceInspectSquads,
  PlaceNeighbour,
  PlaceRaidAnswer,
} from "../bridge/index.ts";
import { el } from "./why.ts";

type Go = (g: { id: number | null; lot: number | null }) => void;

/** A row of words, and under it its keys: Open ▸ a page, and 🎯 Go to a place. */
function row(
  cls: string,
  words: string,
  sub: string | null,
  open: ((ref: string) => void) | null,
  ref: string | null,
  what: string,
  go: (() => void) | null = null,
): HTMLElement {
  const r = el("div", `place-tip ${cls}`);
  r.append(el("p", "place-tip-words", words));
  if (sub) r.append(el("p", "place-insp-why", sub));
  if ((ref && open) || go) {
    const k = el("div", "place-tip-keys");
    if (go) {
      const b = el("button", "place-tip-go", "🎯 Go to");
      b.setAttribute("aria-label", `Go to it: ${what}`);
      b.onclick = go;
      k.append(b);
    }
    if (ref && open) {
      const b = el("button", "place-tip-open", "Open ▸");
      b.setAttribute("aria-label", `Open ${what}`);
      b.dataset.ref = ref;
      b.onclick = () => open(ref);
      k.append(b);
    }
    r.append(k);
  }
  return r;
}

/** The neighbours' page's body: the list, or one of them opened. */
export function neighboursEl(
  x: PlaceInspectNeighbours,
  open: (ref: string) => void,
): HTMLElement[] {
  if (x.opened) return neighbourEl(x, x.opened, open);
  const out: HTMLElement[] = [el("p", "place-insp-why", x.words)];
  if (!x.neighbours.length)
    out.push(el("p", "place-insp-why", "No peopled town lies near it, by land or by road."));
  else {
    const list = el("div", "place-tips place-nb-list");
    for (const n of x.neighbours) {
      const r = row(
        "place-nb-row",
        `${n.icon} ${n.name}: ${n.standingWords}`,
        `${n.where}. ${n.regard}`,
        open,
        n.page,
        `${n.name}: what stands between them`,
      );
      r.dataset.standing = n.standing;
      list.append(r);
    }
    out.push(list);
  }
  out.push(...metEl(x.met, open, "Raids and brawls it has met"));
  out.push(el("h3", "place-insp-sub place-insp-section", "What the world does not tell"));
  const ul = el("ul", "place-insp-life place-nb-unknown");
  for (const w of x.unknown) ul.append(el("li", "", w));
  out.push(ul);
  return out;
}

/** One neighbour opened: where it lies, how it stands, each thing between them a row with its page, what it met. */
function neighbourEl(
  x: PlaceInspectNeighbours,
  n: PlaceNeighbour,
  open: (ref: string) => void,
): HTMLElement[] {
  const out: HTMLElement[] = [
    el("p", "place-tip-words place-nb-standing", `${n.icon} ${n.standingWords}`),
    el("p", "place-insp-why", `${n.where}.`),
    el("p", "place-insp-why place-nb-regard", n.regard),
    el("h3", "place-insp-sub place-insp-section", "What stands between them"),
  ];
  const list = el("div", "place-tips place-nb-between");
  for (const b of n.between)
    list.append(row("place-nb-thing", `${b.icon} ${b.words}`, null, open, b.ref, "its page"));
  out.push(list);
  out.push(...metEl(n.met, open, `Raids and brawls of ${n.name}`));
  const town = el("button", "place-insp-order place-nb-town", `${n.name}'s own page ▸`);
  town.onclick = () => open(n.ref);
  const all = el("button", "place-insp-order place-nb-all", "All its neighbours ▸");
  // (The list: the page's ref without the one opened.)
  all.onclick = () => open(x.ref.split("|")[0]!);
  out.push(town, all);
  return out;
}

function metEl(
  met: readonly { words: string; ref: string }[],
  open: (ref: string) => void,
  label: string,
): HTMLElement[] {
  const out: HTMLElement[] = [el("h3", "place-insp-sub place-insp-section", label)];
  if (!met.length) {
    out.push(el("p", "place-insp-why", "None yet, since the town was kept so."));
    return out;
  }
  const list = el("div", "place-tips place-nb-met");
  for (const m of met) list.append(row("place-nb-met-row", m.words, null, open, m.ref, "its page"));
  out.push(list);
  return out;
}

/** One answer open to the town (U15), a row with its key: given, taken back, or greyed with why. */
function answerEl(
  a: PlaceRaidAnswer,
  order: ((type: string, args: Record<string, unknown>) => void) | null,
  answerable: string | null,
): HTMLElement {
  const r = el("div", "place-tip place-raid-answer");
  r.dataset.answer = a.key;
  r.append(el("p", "place-tip-words", `${a.icon} ${a.label}${a.on ? " ✓" : ""}`));
  r.append(el("p", "place-insp-why", a.why ?? a.words));
  const k = el("div", "place-tip-keys"),
    give = a.on ? a.undo : a.order,
    b = el(
      "button",
      "place-insp-order place-raid-key",
      a.on ? (a.undo ? "Take it back" : "Stands") : a.order ? "Give it" : "Not yet",
    );
  b.setAttribute("aria-pressed", String(a.on));
  b.setAttribute("aria-label", `${a.label}: ${a.why ?? a.words}`);
  if (!give || !order || answerable) b.disabled = true;
  else b.onclick = () => order(give.type, give.args);
  k.append(b);
  r.append(k);
  return r;
}

/** U17. The squads' folds open now, by page, squad and fold: kept as its page is drawn again. */
const OPEN = new Set<string>();
/**
 * U17. A fold of a squad's card: its key (a fingertip's, saying what it holds and whether it is open) and what it holds,
 * shown or put away at a press, as it was the last time the page was drawn.
 */
function fold(key: string, label: string, kind: string, inside: HTMLElement[]): HTMLElement {
  const box = el("div", `place-squad-more ${kind}`),
    b = el("button", "place-insp-order place-squad-sum", ""),
    body = el("div", "place-squad-fold"),
    show = (on: boolean) => {
      body.hidden = !on;
      b.textContent = `${label} ${on ? "▾" : "▸"}`;
      b.setAttribute("aria-expanded", String(on));
    };
  body.append(...inside);
  b.onclick = () => {
    const on = !OPEN.has(key);
    if (on) OPEN.add(key);
    else OPEN.delete(key);
    show(on);
  };
  show(OPEN.has(key));
  box.append(b, body);
  return box;
}

/**
 * U17. The squads' page's body: each squad a card with its keys; where none stand to arms, the call to arms. `order`
 * null in a town watched (no squad can be posted).
 */
export function squadsEl(
  x: PlaceInspectSquads,
  open: (ref: string) => void,
  go: Go,
  order: ((type: string, args: Record<string, unknown>) => void) | null,
): HTMLElement[] {
  const out: HTMLElement[] = [el("p", "place-insp-why place-squad-words", x.words)];
  if (x.head) out.push(el("p", "place-insp-why place-squad-head", x.head));
  if (!order)
    out.push(el("p", "place-insp-why", "The town is watched: no squad is posted from here."));
  if (x.raid)
    out.push(row("place-squad-raid", x.raid.words, null, open, x.raid.ref, "the raid's page"));
  if (!x.squads.length) {
    out.push(
      el("p", "place-insp-why", "None of the town stands to arms: there is no squad to post yet."),
    );
    if (x.muster) {
      const keys = el("div", "place-tips place-squad-muster");
      keys.append(answerEl(x.muster, order, null));
      out.push(keys);
    }
    return out;
  }
  const list = el("div", "place-tips place-squad-list");
  for (const q of x.squads) {
    const card = el("div", "place-tip place-squad-card");
    card.dataset.lead = String(q.lead.id);
    card.append(
      el("p", "place-tip-words place-squad-name", `🚩 ${q.lead.name}'s squad · ${q.n}`),
      el("p", "place-insp-why place-squad-at", `${q.at}. ${q.words}`),
    );
    const k = el("div", "place-tip-keys"),
      to = el("button", "place-tip-go place-squad-go", "🎯 Go to");
    to.setAttribute("aria-label", `Go to ${q.lead.name}, who leads it`);
    to.onclick = () => go({ id: q.lead.id, lot: null });
    const lead = el("button", "place-tip-open place-squad-lead", "Leader ▸");
    lead.setAttribute("aria-label", `Open ${q.lead.name}'s page`);
    lead.onclick = () => open(q.lead.ref);
    k.append(to, lead);
    card.append(k);
    // (Where it stands: one key each, the one it has pressed.)
    const pk = el("div", "place-tip-keys");
    for (const p of x.posts) {
      const on = q.postKey === p.key,
        b = el("button", "place-insp-order place-squad-post", p.label);
      b.dataset.post = p.key;
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", `Post ${q.lead.name}'s squad: ${p.label.replace(/^\S+ /, "")}`);
      if (!order || on) b.disabled = true;
      else b.onclick = () => order("place.squad", { lead: q.lead.id, at: p.lot });
      pk.append(b);
    }
    // (Who is of it: each a row, Open ▸ and 🚩 Lead.)
    const rows: HTMLElement[] = [];
    for (const m of q.members) {
      const r = el("div", "place-tip place-squad-member");
      r.dataset.id = String(m.id);
      r.append(el("p", "place-tip-words", m.name), el("p", "place-insp-why", m.words));
      const mk = el("div", "place-tip-keys"),
        o = el("button", "place-tip-open", "Open ▸");
      o.setAttribute("aria-label", `Open ${m.name}'s page`);
      o.onclick = () => open(m.ref);
      mk.append(o);
      if (m.id !== q.lead.id) {
        const l = el("button", "place-insp-order place-squad-makelead", "🚩 Lead");
        l.setAttribute("aria-label", `Make ${m.name} lead the squad`);
        if (!order) l.disabled = true;
        else l.onclick = () => order("place.squadLead", { person: m.id });
        mk.append(l);
      }
      r.append(mk);
      rows.push(r);
    }
    card.append(
      fold(`${x.ref}|${q.lead.id}|posts`, "📍 Post…", "place-squad-posts", [pk]),
      fold(`${x.ref}|${q.lead.id}|who`, `👥 Who is of it (${q.n})`, "place-squad-who", rows),
    );
    list.append(card);
  }
  out.push(list);
  return out;
}

/** A raid's page's body. */
export function raidEl(
  x: PlaceInspectRaid,
  open: (ref: string) => void,
  go: Go,
  order: ((type: string, args: Record<string, unknown>) => void) | null,
): HTMLElement[] {
  const out: HTMLElement[] = [
    el("p", "place-insp-why place-raid-state", x.stateWords),
    el("p", "place-insp-why", x.who),
  ];
  out.push(
    row("place-raid-from", `🧭 ${x.from.words}`, null, open, x.from.ref, "the town they are of"),
    row("place-raid-where", `📍 ${x.where}, ${x.when}`, null, null, null, "where they come", () =>
      go({ id: null, lot: x.lot }),
    ),
  );
  out.push(el("h3", "place-insp-sub place-insp-section", "The alarm"));
  const alarm = el("ul", "place-insp-life place-raid-alarm");
  for (const w of x.alarm) alarm.append(el("li", "", w));
  out.push(alarm);
  if (x.seen.length) {
    const list = el("div", "place-tips place-raid-seen");
    for (const s of x.seen) {
      const r = row(
        "place-fight-witness",
        `${s.icon} ${s.name}`,
        `${s.does}. ${s.felt}`,
        open,
        s.ref,
        `their page: ${s.name}`,
      );
      r.dataset.id = String(s.id);
      list.append(r);
    }
    out.push(list);
  }
  // The answers open to the town: its own orders.
  out.push(el("h3", "place-insp-sub place-insp-section", "Your answers"));
  if (x.answerable || !order)
    out.push(
      el(
        "p",
        "place-insp-why",
        x.answerable ?? "The town is watched: no answer is given it from here.",
      ),
    );
  const keys = el("div", "place-tips place-raid-answers");
  for (const a of x.answers) keys.append(answerEl(a, order, x.answerable));
  out.push(keys);
  // The fight at the walls (U17): the squads that met them, how it went, who fell.
  if (x.walls) {
    const w = x.walls;
    out.push(el("h3", "place-insp-sub place-insp-section", "The fight at the walls"));
    const went = el("ul", "place-insp-life place-raid-walls");
    for (const line of w.words) went.append(el("li", "", line));
    out.push(went);
    if (w.squads.length) {
      const list = el("div", "place-tips place-raid-squads");
      for (const s of w.squads) {
        const r = row("place-raid-squad", s.words, null, open, s.ref, "who leads it");
        r.dataset.id = String(s.id);
        list.append(r);
      }
      out.push(list);
    }
    if (w.fell.length) {
      out.push(el("h3", "place-insp-sub place-insp-section", "Who fell"));
      const list = el("div", "place-tips place-raid-fell");
      for (const f of w.fell) {
        const r = row(
          "place-raid-fallen",
          `⚰️ ${f.name}`,
          `${f.words}.`,
          open,
          f.ref,
          `their page: ${f.name}`,
        );
        r.dataset.id = String(f.id);
        list.append(r);
      }
      out.push(list);
    }
    const sq = el("button", "place-insp-order place-raid-squadskey", "🛡️ The town's squads ▸");
    sq.setAttribute("aria-label", "Open the town's squads: who leads each, where each stands");
    sq.onclick = () => open(w.squadsRef);
    out.push(sq);
  }
  if (x.went.length) {
    out.push(el("h3", "place-insp-sub place-insp-section", "How it went"));
    const went = el("ul", "place-insp-life place-raid-went");
    for (const w of x.went) went.append(el("li", "", w));
    out.push(went);
  }
  if (x.cost.length) {
    out.push(el("h3", "place-insp-sub place-insp-section", "What it cost"));
    const cost = el("ul", "place-insp-life place-raid-cost");
    for (const w of x.cost) cost.append(el("li", "", w));
    out.push(cost);
  }
  if (x.eventRef) {
    const why = el("button", "place-insp-order place-raid-why", "What the world tells of it ▸");
    why.onclick = () => open(x.eventRef!);
    out.push(why);
  }
  const all = el("button", "place-insp-order place-raid-all", "The town's neighbours ▸");
  all.onclick = () => open(x.neighbours);
  out.push(all);
  return out;
}
