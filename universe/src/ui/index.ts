// ui: the observatory — panels that read through queries and subscriptions and act
// only through commands, in plain words. May import: kernel, bridge, view.
// See README.md and docs/architecture §31.
export { GodBrushes } from "./brushes.ts";
export { PAST_WORLD, bakedWorlds, jumpToYear, phoneMinutesTo, type Baked } from "./jump.ts";
export {
  aboutEntered,
  askEnter,
  cannotEnter,
  enterScreen,
  runToRead,
  type EnterScreen,
} from "./enter.ts";
export {
  catalogueFor,
  runWords,
  type Agreement,
  type CatalogueSeed,
  type UniverseCatalogue,
} from "./catalogue.ts";
export { SandboxPanel } from "./panel.ts";
export { LabelLayer, type Label } from "./labels.ts";
export { FALLEN, hudGlyphs, layOutUnseen, warmGlyphs } from "./glyphs.ts";
export { PlanetPanel, type ChipKind, type PeopleEntry, type WorldStats } from "./planet-panel.ts";
export { RegionPanel } from "./region-panel.ts";
export { SystemPanel } from "./system-panel.ts";
export { WorldPanel } from "./world-panel.ts";
export { CampPanel } from "./camp-panel.ts";
export { BattlePanel, NARROW_BAR, boreWords, type ManCard } from "./battle-panel.ts";
export { WarViews } from "./war-views.ts";
export { BattleSlowCaption } from "./battle-slow.ts";
export { WarAgePanel, WarPanel } from "./war-panel.ts";
export { GalaxyPanel } from "./galaxy-panel.ts";
export { ClusterPanel } from "./cluster-panel.ts";
export { AskSheet } from "./ask-sheet.ts";
export { VillagePanel } from "./village-panel.ts";
export { DayTold, clockOf } from "./day.ts";
export { WhyTree, el, type WhyNode } from "./why.ts";
export { claimWords, clockWords, eventWords, roleWords, speedWords, when } from "./words.ts";
export { TimeBar } from "./timebar.ts";
export { Tidings, type Tiding } from "./tidings.ts";
export { RunNote } from "./ran.ts";
export { GuidedWalk, type WalkCue } from "./walk.ts";
export { PageWindow } from "./inspector.ts";
export { NamesSwitch, namesMode, namesThings, type NamesArgs, type NamesMode } from "./names.ts";
export { MapLabels, type MapName } from "./maplabels.ts";
export { MapModes, type AllianceKey } from "./mapmodes.ts";
export { FreeControls, type FreeMode } from "./free.ts";
export { DirectorControls } from "./director.ts";
export { STAR_LENSES, StarLenses } from "./star-lenses.ts";
export {
  KEY_LINES,
  installTimeKeys,
  phoneSized,
  steerWords,
  touching,
  typing,
  type TimeKeys,
} from "./keys.ts";
export { SearchBox } from "./search.ts";
export { Outliner } from "./outliner.ts";
export { Tooltip } from "./tooltip.ts";
export { HoverTips, breakdownCard, tipCard } from "./hovertip.ts";
export { Colonies } from "./colonies.ts";
export { Strikes } from "./strikes.ts";
export { StarWars } from "./starwars.ts";
export { HomePin, LeaderChip, drawLeaderCard, drawWealthCompare } from "./leaders.ts";
export { PeopleBar, barPins } from "./people-bar.ts";
export { yearsWorld } from "./years-search.ts";
export { setWrittenHold } from "./written.ts";
export { Alerts, LogButton } from "./alerts.ts";
export { CornerRail } from "./corner-rail.ts";
export { Menu, registerGuide, type Guide, type MenuHost } from "./menu.ts";
export { layoutNow, layoutSwitch, onLayout, setLayout, type Layout } from "./layout.ts";
export { ArmsBook, drawArms, paintArms } from "./arms.ts";
export { EventWindows, isGreat, type EventMode } from "./events.ts";
export { GodPalette, PALETTE_KINDS, WAY_CHOICES, type TownPlace } from "./palette.ts";
export { PossessHud } from "./possess-hud.ts";
export { LifeHud, LifePicker } from "./life-hud.ts";
export { ReignHud, type ReignSheet } from "./reign-hud.ts";
export { bodyView, drawBody, kinLines } from "./body.ts";
export { SungNote } from "./sung.ts";
export { CourtNote } from "./court-note.ts";
export {
  GRID,
  alike,
  closeLifeSheet,
  outlineOf,
  showLifeSheet,
  type LifeSheet,
  type Outline,
} from "./life-sheet.ts";
export { THUMB_TIMES, lazyThumb, paintThumb } from "./thumbs.ts";
export { drawPortrait } from "./portrait.ts";
export { bannerMs, forgetBanners } from "./page-art.ts";
// (The town mode's chrome is read from its own modules by app/townplace.ts, a chunk fetched when a town is entered: only
// its types are told here.)
export type { PlaceCaption, PlaceTab, PlaceWeather } from "./place-hud.ts";
export type { PlaceWildLive, PlaceWildRun } from "./place-wild.ts";
export type { InspectHeight, PlaceInspector } from "./place-inspect.ts";
