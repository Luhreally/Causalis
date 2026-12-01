// A long page's tabs in named groups (the New layout's, ui/layout.ts). The Ledger tells its own sections; the pages
// that never had any — a realm's twenty-six tabs, a land's twenty-two, the Chronicle's eight — are grouped here, by
// the page's kind and each tab's id, for the chooser of sections the Ledger already has. Classic shows every page's
// tabs as the page tells them. A tab no group names stands in the last, "More", so a tab added to a page later is
// never lost; a group with no tab on this page is not shown.
import type { Tab } from "../bridge/index.ts";

type Groups = readonly (readonly [name: string, ids: readonly string[]])[];

const GROUPS: Readonly<Record<string, Groups>> = {
  chronicle: [
    ["The story", ["story", "years", "events"]],
    ["Ages & firsts", ["ages", "firsts"]],
    ["Compared", ["centuries", "records", "lives"]],
  ],
  realm: [
    ["The realm", ["overview", "lands", "rulers", "leaders", "court", "houses", "time", "history"]],
    ["Rule", ["order", "powers", "laws", "institutions", "strife", "fears"]],
    ["War & ties", ["army", "wars", "diplomacy", "ties", "compare"]],
    ["Wealth", ["stores", "treasury", "money", "credit", "labour"]],
    ["People", ["culture", "songs", "lore", "learned", "groups", "underworld"]],
  ],
  land: [
    ["The land", ["overview", "land", "ground", "life", "realm", "time", "history", "origins"]],
    ["People", ["people", "health", "lives", "lore", "learned", "lost"]],
    ["Wealth", ["economy", "making", "energy", "wealth", "stores", "debt"]],
    ["Order", ["institutions", "bonds", "underworld"]],
  ],
};

/** As few tabs as need no grouping: a row or two on a phone. */
const FEW = 6;

/**
 * A page's tabs as the New layout shows them: in the page's own groups where it tells them, else in this file's for
 * its kind, in the groups' order; a page of few tabs, or of a kind not listed, as it is.
 */
export function groupedTabs(kind: string, tabs: readonly Tab[]): readonly Tab[] {
  const groups = GROUPS[kind];
  if (!groups || tabs.length <= FEW || tabs.some((t) => t.group)) return tabs;
  const of = new Map(groups.flatMap(([name, ids]) => ids.map((id) => [id, name] as const))),
    order = [...groups.map(([name]) => name), "More"],
    out = tabs.map((t) => ({ ...t, group: of.get(t.id) ?? "More" }));
  // (Each group's tabs in the group's own order, the unlisted after them as the page had them.)
  const place = (t: Tab) => {
    const g = groups.find(([name]) => name === t.group),
      at = g ? g[1].indexOf(t.id) : -1;
    return order.indexOf(t.group!) * 1000 + (at < 0 ? 999 : at);
  };
  return out
    .map((t, i) => ({ t, k: place(t), i }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((x) => x.t);
}

/** How many tabs a page must have for the field that finds one by name. */
export const FIND_FROM = 9;
