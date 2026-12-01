# UX audit and the New layout (2026-11-30)

Asked: learn game UX from real sources and make the game play right given its inspirations; no redundant tabs;
nothing confusing to get to; better organisation, help menus, settings and placement; good mobile support; and
"it shouldnt delete anything so like technically keep both views or versions so i can easily switch if its bad".

What was built: a **Layout: New / Classic** switch (`src/ui/layout.ts`). Classic is the chrome as it stood, nothing
removed. New regroups the same content: one ☰ Menu at every scale (`src/ui/menu.ts`), settings and help in it, long
pages' tabs in named groups with a field that finds a tab by name (`src/ui/tab-groups.ts`). Interface only: no file
under `src/host`, `src/sim`, `src/rules`, `src/kernel` or `src/gen` is touched, so no world's hash can move.

## 1. Principles, with sources

Each is something a screen can be checked against. **[read]** means the page was opened and read; **[excerpt]** means
the site refused the fetch and only the search excerpt was seen, so it carries less weight.

### How many things at the top level

| #   | Principle                                                                                                                                 | What the source does                                                                                                                                 | Source                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| P1  | A phone's bar holds 3 to 5 destinations; more than 5 crowd each other.                                                                    | Material: above five, "tap targets will be situated too close to one another".                                                                        | [read] https://m1.material.io/components/bottom-navigation.html                      |
| P2  | With more than 5 sections, the rest go behind **one** menu; it costs discoverability, so it must be named and searchable.                 | NN/g: bars suit "relatively few navigation options"; a menu makes options "least discoverable".                                                       | [read] https://www.nngroup.com/articles/mobile-navigation-patterns/                  |
| P3  | A desktop bar may run to about 12 in one row, with the system items (options, save, load, quit) last and behind one "Menu".              | RimWorld's bottom bar: Architect, Work, Schedule, Assign, Animals, Wildlife, Research, Quests, World, History, Factions, **Menu**.                    | [read] https://rimworldwiki.com/wiki/Menus                                           |
| P4  | Group a long palette into about 6 categories by what a thing acts on.                                                                     | WorldBox's powers: World Creation, Civilizations, Creatures, Nature and Disasters, Destruction, Other.                                                | [read] https://en.wikipedia.org/wiki/WorldBox                                        |
| P5  | A list of 8 info screens, each with further tabs inside, beats one flat list.                                                             | Dwarf Fortress (Steam): citizens, tasks, places, labor, work orders, nobles, objects, justice; Places is tabbed again.                                | [excerpt] https://dwarffortresswiki.org/index.php/Keys                               |
| P6  | Don't treat 7±2 as a limit; cut choices where speed matters and chunk the rest.                                                           | Laws of UX warns against using Miller's number to justify a menu limit; Hick's law: time grows with the number of choices.                            | [read] https://lawsofux.com/hicks-law/ , https://lawsofux.com/millers-law/           |

### Where things stand on the screen

| #   | Principle                                                                                                                | What the source does                                                                                                                             | Source                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| P7  | Each kind of thing has one fixed corner.                                                                                 | RimWorld: build and inspect bottom-left; speed and clock bottom-right; colonist bar top; learning helper and alerts top-right.                   | [read] https://rimworldwiki.com/wiki/User_interface                                          |
| P8  | The roster of people is a strip that stays, and can be hidden.                                                           | RimWorld's colonist bar has a hide toggle.                                                                                                       | [read] same                                                                                  |
| P9  | Nothing rare or risky in a phone's upper corners; what is used most sits low and central.                                | Hoober, 1,333 observations: 49% hold one-handed, 36% cradled, 15% two-handed; people touch the centre faster and more surely than the edges.     | [read] http://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php |
| P10 | Stage progress is one marker in the same place at every scale.                                                           | Spore's progress bar is "always at the bottom of your screen for any stage".                                                                     | [excerpt] https://www.gamerevolution.com/guides/41924-spore-faqwalkthrough                   |

### Touch targets and labels

| #   | Principle                                                                    | What the source does                                                             | Source                                                                             |
| --- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| P11 | Every control is at least 44 by 44.                                          | Apple: default 44 by 44 pt, never under 28. Google: 48dp. WCAG 2.5.5: 44 CSS px. | [read] https://developer.apple.com/design/human-interface-guidelines/accessibility |
| P12 | The hard floor is 24 by 24 CSS px.                                           | WCAG 2.5.8 (AA).                                                                 | [read] https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html        |
| P13 | Labels are words, one or two, never cut short, wrapped away or shrunk.       | Apple: "Use single words whenever possible"; Material: don't truncate or shrink. | [read] https://developer.apple.com/design/human-interface-guidelines/tab-bars      |
| P14 | Don't hide or disable a destination by state; show it and say why it is not. | Apple: hiding makes the interface "unstable and unpredictable".                  | [read] same                                                                        |

### Tabs and depth

| #   | Principle                                                                                   | What the source does                                                                                                 | Source                                                             |
| --- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| P15 | One row of tabs to a control, never rows stacked.                                           | NN/g: "avoid stacking tab lists within one tab control".                                                             | [read] https://www.nngroup.com/articles/tabs-used-right/           |
| P16 | Tab labels of 1 or 2 words; the open tab marked two ways.                                   | NN/g: longer labels are "a sign that the choices are too complicated for tabs".                                      | [read] same                                                        |
| P17 | At most 2 levels of disclosure from the HUD to any option.                                  | NN/g: "designs that go beyond 2 disclosure levels typically have low usability".                                     | [read] https://www.nngroup.com/articles/progressive-disclosure/    |
| P18 | One entry point to a function; duplicate only the few most used, and keep the copies apart. | NN/g: "Each additional link increases the interaction cost."                                                         | [read] https://www.nngroup.com/articles/duplicate-links/           |
| P19 | A long list on a console or phone is tabbed, not scrolled.                                  | Stellaris console tabbed its outliner (Government, Ships, Politics, Structures) because scrolling it was too long.   | [excerpt] Paradox forum, Stellaris Console Edition dev diary 78    |

### Help

| #   | Principle                                                                                    | What the source does                                                                                                    | Source                                                                                         |
| --- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| P20 | No deck of tutorial screens up front; teach where the thing is met.                          | NN/g, 70 users: those who read the tutorial did no better (91% against 94%) and rated the tasks harder.                 | [read] https://www.nngroup.com/articles/mobile-tutorials/                                      |
| P21 | Help can be put away at once and called back from one known place.                           | NN/g: contextual help should be "easy to dismiss and recall".                                                           | [read] https://www.nngroup.com/articles/onboarding-tutorials/                                  |
| P22 | Every lesson is listed in one place and can be searched.                                     | RimWorld's learning helper sits top-right, ticks a lesson off when you do it, and opens to a searchable list of all.    | [read] https://rimworldwiki.com/wiki/Learning_helper                                           |
| P23 | Every term in a tooltip can be explained in place, and feeds one book of terms.              | CK3's nested tooltips and encyclopedia.                                                                                 | [excerpt] Paradox forum, CK3 dev diary 16                                                      |

### How the ports adapt

- **CK3 on console** rebuilt its menus rather than fake a mouse: top-level menus on the shoulder buttons, one level in
  sight at a time, hints for the current context always at the foot. [read]
  https://www.paradoxinteractive.com/games/crusader-kings-iii/news/ck3-console-dev-diary-3-uiux-and-controls
- **Victoria 3** cut its notifications by about half and let each kind be set; its outliner holds only what the player
  pins. [read] https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-74-ux-improvements
- **RimWorld on console** has "a fully adapted user interface"; the page does not say how. [read]
  https://rimworldwiki.com/wiki/Console_edition

Not verified, so not relied on: how WorldBox's mobile and PC layouts differ and where its settings live; the Dwarf
Fortress "?" button; RimWorld's inspect-pane tabs; The Sims' mode buttons; any mobile port of a Paradox game.

## 2. The audit: the god game's chrome as it stood (Classic)

Read from `src/ui/planet-panel.ts`, `src/ui/corner-rail.ts`, `src/ui/inspector.ts`, `src/host/inspect/*.ts`,
`src/app/y2k.css`, `src/app/touch.css`, and the overlap gate's screenshots at 430 by 932 and 1366 by 800.

### Top-level controls at the world's view

| Where                 | What                                                                                                                                                                      | Count           | Against the principles                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bar, line 1           | date, the stage chip (📜), the fold (☰ / ▴, phone)                                                                                                                         | 3               | The stage chip is the only way to "What it can do", and has no word on it (P13).                                                                                                    |
| Bar, line 2           | pause and the speeds                                                                                                                                                      | 5               | Fine; 44 tall.                                                                                                                                                                      |
| Bar, numbers          | people, towns, realms, wars, faiths, tongues, and up to 3 more                                                                                                            | 6 to 9          | Fine: each opens what it counts (the Paradox top bar). A seventh wraps to a second line on a phone.                                                                                 |
| **Bar, menu**         | Chronicle, Ledger, Numbers, Matter, Tree of life, The law, Concepts, The sky, Its beginning, Save, Saves, Help, Settings, Full screen, Main menu                          | **15**          | **P1, P2, P3, P11, P13.** On a phone: 15 signs with no words, each about 26 px wide, at the top of the screen. Books, travel, saving, help and quitting in one unbroken row.         |
| Bar, lenses           | the map modes                                                                                                                                                             | 38              | A sideways row on a phone, a grid on a desk. Left as it is (P4 would group them; they are a palette, not navigation, and the alliances and wealth lenses carry their own controls). |
| Corner rail           | strikes, worlds settled, director, wars, free roam, search, followed, log, brushes, sound, up to 10 kinds of alert, ⋯                                                     | 10 + alerts     | Already kept to its room and folded behind ⋯ (gate 106). Present at every scale.                                                                                                    |
| Foot                  | ✋ the god's hand, the people bar (Here, Pinned, Followed), 👥                                                                                                             | 3               | In thumb reach already (P9).                                                                                                                                                        |

### What is redundant, buried or mislabelled

| #   | Finding                                                                                                                                                                                                                                                         | Kind         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| A1  | **The menu exists only at the world's view.** A land's bar and a town's have no Settings, Saves, Help or Main menu: from a town it is "‹ The land", "‹ The world", (unfold), then the sign — 3 or 4 taps, and the town is left.                                   | buried       |
| A2  | **Help is four things in four places.** "Help" restarts a six-step walk and nothing else; "How to play" is only on the title screen (leave the world to read it); the controls are the last section of Settings; the book of concepts is its own sign.           | scattered    |
| A3  | **"Save" and "Saves"** stand side by side as 💾 and 📂 with no words on a phone; Saves has its own "Save this world now".                                                                                                                                        | duplicate    |
| A4  | **The controls are told twice**: Settings' "Controls", and a line of the title's How to play.                                                                                                                                                                   | duplicate    |
| A5  | **A realm's page has 28 tabs in one flat run** (up to 30), a land's up to 23: on a phone five or six stacked rows of tabs before any content (P15). The Ledger's 30 were already put in 6 sections on 2026-11-16; these never were.                                              | too long     |
| A6  | **The Chronicle's 8 tabs** wrap to three rows on a phone (P15).                                                                                                                                                                                                 | too long     |
| A7  | **No way to find a tab by name.** The rail's search finds things of the world (a realm, a town), not pages or tabs: "where is sickness?" has no answer but opening sections one by one.                                                                          | buried       |
| A8  | **World pages with no entry of their own**: Alliances (only from the alliances lens's key), What it can do (only the wordless stage chip), How life began (only from the sky's page). All three always exist.                                                    | buried       |
| A9  | **Tab names that say the same thing twice across pages**: the Ledger has Wealth, Treasury, Money and Credit side by side in one section; a realm's page has Credit, Money, Treasury again. They are different tables (see below), so none is merged.            | confusing    |
| A10 | **Menu signs under a finger's width**: 26 by 44 on a phone (P11). Known and noted in `touch.css` ("fifteen across a phone cannot each have 44").                                                                                                                | too small    |
| A11 | Settings and Saves open in the world's own card, which has no Back or Forward.                                                                                                                                                                                  | no way back  |

### Tabs listed twice, or showing the same thing

Every tab id of every page builder under `src/host/inspect` was listed. Within one page, **no tab id or name is listed
twice**. Names repeat _across_ pages (History, Overview), each of its own thing.

Same builder used by two entries (true duplicates of content):

| Content                             | Where it shows                                                             | In New                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Every alliance, the greatest first  | the Ledger's War › Alliances tab, and the page the alliances lens opens     | One row, "Alliances", in the Menu; the Ledger's tab stays (it is the table) |
| Save this world                     | the bar's 💾, and the first button of 📂 Saves                              | "Save now" and "Saves" as two worded rows of one group                      |
| The controls                        | Settings › Controls, the title's How to play                               | Once, under Help › Controls                                                 |
| Help                                | ❓ (the walk), 📖 Concepts, the title's How to play, Settings › Controls    | One Help page listing all of them                                           |

The Ledger's Wealth / Treasury / Money / Credit and the Chronicle's Story / The Years / Events were read for sameness:
each is built by its own function from different records (`wealthBlocks`, `treasuryLedger`, `moneyLedger`,
`creditLedger`; `storyBlocks`, the years' scroll, `eventBlocks`), so they are kept apart, in one group each.

### Taps to reach, on a phone

| To reach                           | Classic, at the world          | Classic, from a town              | New, from anywhere a rail shows |
| ---------------------------------- | ------------------------------ | --------------------------------- | ------------------------------- |
| Settings                           | 1 (2 if the bar is folded)     | 3 to 4, leaving the town          | 2 (☰, Settings)                 |
| The layout switch                  | 2 (⚙, then New or Classic)     | 4 to 5                            | 2 (☰, then New or Classic)      |
| Saves                              | 1 (2)                          | 3 to 4                            | 2                               |
| Save now                           | 1 (2)                          | 3 to 4                            | 2                               |
| How to play                        | leave to the title, then 1     | the same                          | 3 (☰, Help, How to play)        |
| Controls                           | 1 (2), then scroll six sections | 3 to 4, then scroll               | 3 (☰, Help, Controls)           |
| A Ledger tab by name ("Sickness")  | 3 (📊, Nature, Sickness)        | 5 to 6                            | 2 and typing (☰, type, the row) |
| A realm's Treasury                 | the page, then find it in 28   | the same                          | the page, Wealth, Treasury      |

On a phone the rail waits while a page or a card has the screen (as it always has): close it, then ☰.

## 3. The New layout: what moved where

Nothing is removed from the game; Classic shows all of it where it was.

| Classic                                                         | New                                                                                                                                                 |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 15 wordless signs in the world's bar, world view only           | One ☰ at every scale. On a phone held upright it stands at the foot, right, over the people bar's fold (P9); on a desk "☰ Menu" in words at the corner under the bar, over the rail (P3); on a phone on its side, first in the rail. A desk's bar keeps "Chronicle" and "Ledger" in words (P18: the two most opened, far from the Menu). |
| —                                                               | The Menu: a sheet with a field to find anything and four named groups of worded rows, 48 tall on a phone. A phone shows its first page two rows abreast by sign and name, all of it in sight; a desk in two columns with a line of words under each name. |
| 📜 📊 📈 🧪 🌳 🌀                                                 | **The world**: Chronicle, Ledger, Numbers, What it can do, Alliances, Matter, Tree of life, How life began, The law                                 |
| ☀️ 🌱 (and 🔍 on the rail)                                       | **Go**: The sky, Its beginning, Find by name                                                                                                        |
| 💾 📂 ⚙️ ⛶ 🏠                                                    | **Game**: Save now, Saves, Settings, Full screen, Main menu                                                                                         |
| ❓ 📖, the title's How to play, Settings › Controls              | **Help**: one page — What now?, the guided walk, How to play, Controls, six guides (more as modes name theirs), the book of concepts                |
| Settings and Saves in the world's card                          | Pages of the Menu's sheet, with Back and Forward; Esc goes back                                                                                     |
| Settings: Sound, Quality, Speed, View, Blood, The world's hand, Controls | The same with **Layout** first and Controls moved to Help. (Classic's Settings gains Layout first, so there is a way back.)                 |
| The Chronicle: 8 tabs in a run                                  | 3 groups: The story (Story, The Years, Events), Ages & firsts (Ages, Firsts), Compared (Centuries, Records, Lives)                                  |
| A realm: 28 tabs in a run                                       | 5 groups: The realm, Rule, War & ties, Wealth, People                                                                                               |
| A land: up to 23 tabs in a run                                  | 4 groups: The land, People, Wealth, Order                                                                                                           |
| The Ledger: 30 tabs in 6 sections (29 shown until a world has a sky to tell) | The same 6 sections                                                                                                                                 |
| —                                                               | "Find a tab…" over the tabs of any page with 9 or more; the Menu's field finds any tab of the Ledger, Chronicle, Numbers, Matter and What it can do |

A tab a page gains later that no group names stands in a last group, "More": none can be lost.

A mode names its own guide in Help with `registerGuide({ id, icon, name, words, lines | open })` (`src/ui/menu.ts`):
town mode's lessons, its "?" pages and its What now?, and Live a Line's, are one call each when those branches land.

### The default

- **A new player gets New.** They have nothing to unlearn; it is the one that passes P1, P2, P11 and P13 on a phone and
  gives a town a way to the settings (A1).
- **A player who has played here keeps Classic** until they switch: any of `causalis.welcomed`, `causalis.walked`,
  `causalis.quality` or `causalis.barOpen` kept in the browser says they have. The first reading is kept as
  `causalis.layout`, so a new player's second visit is as their first.
- A machine driving the page (every gate) reads Classic unless it asks, so every gate reads what it always read.
  `?layout=new` or `?layout=classic` in the address asks for one for that visit.

### Not done here, on purpose

- **The lenses** (38) are not regrouped: they are a palette that carries live controls (the alliances and wealth keys),
  and a regrouping wants the owner's eye on which lenses belong together.
- **The speeds and the lenses stay at the top of a phone.** Moving them to the foot means moving the people bar and the
  god's hand, which every mode's chrome is measured against (`--rail-foot`, `--left-foot`).
- **A phone's world numbers** still wrap to a second line past six. One line pushed sideways was tried and cut the
  seventh number short at the screen's edge; a bar that keeps its height wants smaller chips, for the owner's eye.
- **Town mode and Live a Line** share the rail and the page window, so they get the Menu and the grouped tabs; their
  own chrome is untouched.
- The other agent's touch work (viewport, `touch-action`, safe areas, long-press) is untouched: `index.html` and the
  global touch rules are not edited.

## 4. Checks

`npm run gate:layout` (`tools/layout-gate.ts`), on the built app at 430 by 932 by touch and 1366 by 800 by mouse:
Classic as it was; the switch at once with no page loaded again, the page and tab left open, kept over a reload; every
sign of Classic's bar a row of the Menu or its Help; every tab Classic shows on the Ledger, the Chronicle and a realm's
page reached in New through its groups and found by name; every row of the Menu a finger's size, no word cut short,
nothing off the screen or over another; Back and Forward between the Menu's pages; the Menu from a land.

`node tools/overlap-gate.ts --layout new` walks gate 106's states with New's chrome, and three of the Menu's.

### What was run (2026-12-01, on the built app)

- `npm run gate:layout`: passes at 430 by 932 by touch and 1366 by 800 by mouse.
- `node tools/overlap-gate.ts --layout new`, by state: the title, the globe (open, pinned, folded), the Menu and its
  help and settings, the Chronicle, every tab of the Ledger, alerts, the log, pages, the god's hand, the director, the
  news, a land and a town with its sheets: nothing over another at either size, but for one state.
- That one, a phone's `village-asks` (the town's bar and the ask sheet, 1 px), reads the same in Classic on the commit
  this branch began from (d4f68c45): it is not of the layout, and is left to the round that owns the ask sheet.
- A phone's bar, open, at the world's view: 341 px tall in Classic, 298 in New (the menu's row gone).
