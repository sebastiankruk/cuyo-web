// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Pure catalogue grouping, search, author filter, view switching, preference
 * persistence, and long-press state helpers (tasks 6.8–6.12).
 *
 * Keeps `GATE_ON_PROGRESS = true` across every view: cards are derived through
 * `cardState` / `cardsInTrack`, so switching view never bypasses lock gating.
 */

import { cardState, cardsInTrack, trackCounts } from "./level-cards.ts";
import type { LevelCardState, TrackProgressSummary } from "./level-cards.ts";
import { BROWSER_STORE } from "./progress-storage.ts";
import type { KeyValueStore } from "./progress-storage.ts";
import type { Progress } from "../engine/progress/progress.ts";
import type {
  Difficulty,
  LevelIndex,
  LevelIndexEntry,
  Track,
} from "../engine/level-format/index-data.ts";

export type CatalogueViewMode = "track" | "author" | "completion" | "recent";

export const CATALOGUE_VIEW_MODES: readonly CatalogueViewMode[] = [
  "track",
  "author",
  "completion",
  "recent",
];

export const CATALOGUE_PREFS_KEY = "cuyo.catalogue.v1";
export const LONG_PRESS_MS = 500;
export const LONG_PRESS_MOVE_PX = 10;
export const DEFAULT_SECTION_SIZE = 10;

export interface CataloguePrefs {
  readonly view: CatalogueViewMode;
  readonly openSections: readonly string[];
}

export const DEFAULT_CATALOGUE_PREFS: CataloguePrefs = {
  view: "track",
  openSections: [],
};

export interface CatalogueSection {
  readonly id: string;
  readonly title: string;
  readonly cards: readonly LevelCardState[];
  readonly summary: TrackProgressSummary;
}

export interface CatalogueGroup {
  readonly id: string;
  readonly title: string;
  readonly sections: readonly CatalogueSection[];
  readonly summary: TrackProgressSummary;
}

export interface CardFilter {
  readonly query: string;
  readonly author: string;
}

/** Read remembered catalogue view and open sections safely. */
export function readCataloguePrefs(
  store: KeyValueStore = BROWSER_STORE,
): CataloguePrefs {
  let raw: string | null;
  try {
    raw = store.getItem(CATALOGUE_PREFS_KEY);
  } catch {
    return DEFAULT_CATALOGUE_PREFS;
  }
  if (raw === null || raw === "") return DEFAULT_CATALOGUE_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<CataloguePrefs>;
    const view = CATALOGUE_VIEW_MODES.includes(parsed.view as CatalogueViewMode)
      ? (parsed.view as CatalogueViewMode)
      : "track";
    const openSections = Array.isArray(parsed.openSections)
      ? parsed.openSections.filter((s): s is string => typeof s === "string" && s !== "")
      : [];
    return { view, openSections };
  } catch {
    return DEFAULT_CATALOGUE_PREFS;
  }
}

/** Persist catalogue view and open sections; never throws. */
export function writeCataloguePrefs(
  prefs: CataloguePrefs,
  store: KeyValueStore = BROWSER_STORE,
): boolean {
  try {
    store.setItem(CATALOGUE_PREFS_KEY, JSON.stringify({ version: 1, ...prefs }));
    return true;
  } catch {
    return false;
  }
}

/** Case-insensitive name search (6.9) and author filter (6.10). */
export function filterCards(
  cards: readonly LevelCardState[],
  filter: CardFilter,
): LevelCardState[] {
  const q = filter.query.trim().toLowerCase();
  const author = filter.author.trim();
  return cards.filter((card) => {
    if (author !== "" && card.entry.author !== author) return false;
    if (q === "") return true;
    return (
      card.entry.name.toLowerCase().includes(q) ||
      card.entry.id.toLowerCase().includes(q)
    );
  });
}

/** Sorted distinct non-empty author names across the index. */
export function collectAuthors(index: LevelIndex): string[] {
  const seen = new Set<string>();
  for (const entry of index.levels) {
    if (entry.author !== "") seen.add(entry.author);
  }
  return [...seen].sort((a, b) => a.localeCompare(b));
}

/** Group a list of cards into collapsible sections (task 6.8). */
export function sectionTrackCards(
  groupId: string,
  cards: readonly LevelCardState[],
  sectionSize = DEFAULT_SECTION_SIZE,
): CatalogueSection[] {
  if (cards.length === 0) return [];
  const size = Math.max(1, Math.floor(sectionSize));
  const sections: CatalogueSection[] = [];
  for (let i = 0; i < cards.length; i += size) {
    const slice = cards.slice(i, i + size);
    const start = i + 1;
    const end = i + slice.length;
    sections.push({
      id: `${groupId}:${start}-${end}`,
      title: `${start}–${end}`,
      cards: slice,
      summary: trackCounts(slice),
    });
  }
  return sections;
}

export function trackDisplayName(track: string): string {
  switch (track) {
    case "main":
      return "Standard";
    case "weird":
      return "Weird";
    case "contrib":
      return "Contributed";
    case "game":
      return "Game";
    case "extreme":
      return "Extreme";
    case "nofx":
      return "No effects";
    default:
      return track;
  }
}

/** Build the grouped catalogue for the active view mode (task 6.11). */
export function buildCatalogueView(
  mode: CatalogueViewMode,
  progress: Progress,
  index: LevelIndex,
  difficultyOf: (entry: LevelIndexEntry) => Difficulty,
  recent: readonly string[],
  filter: CardFilter = { query: "", author: "" },
): CatalogueGroup[] {
  const tracks = index.tracks.filter((t) => t !== "all") as Track[];

  if (mode === "track") {
    const groups: CatalogueGroup[] = [];
    for (const track of tracks) {
      const all = cardsInTrack(progress, index, track, difficultyOf);
      const filtered = filterCards(all, filter);
      if (filtered.length === 0) continue;
      groups.push({
        id: `track-${track}`,
        title: trackDisplayName(track),
        sections: sectionTrackCards(`track-${track}`, filtered),
        summary: trackCounts(all),
      });
    }
    return groups;
  }

  const allCards = filterCards(
    index.levels.map((entry) =>
      cardState(progress, index, entry, difficultyOf(entry)),
    ),
    filter,
  );

  if (mode === "author") {
    const byAuthor = new Map<string, LevelCardState[]>();
    for (const card of allCards) {
      const key = card.entry.author || "Unknown";
      const list = byAuthor.get(key) ?? [];
      list.push(card);
      byAuthor.set(key, list);
    }
    return [...byAuthor.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([author, cards]) => ({
        id: `author-${author}`,
        title: author,
        sections: [
          {
            id: `author-${author}:all`,
            title: `${cards.length} level${cards.length === 1 ? "" : "s"}`,
            cards,
            summary: trackCounts(cards),
          },
        ],
        summary: trackCounts(cards),
      }));
  }

  if (mode === "completion") {
    const completed = allCards.filter((c) => c.completed);
    const unlocked = allCards.filter((c) => !c.completed && c.playable);
    const locked = allCards.filter((c) => !c.completed && !c.playable);
    const buckets: [string, string, LevelCardState[]][] = [
      ["completion-unlocked", "Unlocked", unlocked],
      ["completion-completed", "Completed", completed],
      ["completion-locked", "Locked", locked],
    ];
    return buckets
      .filter(([, , list]) => list.length > 0)
      .map(([id, title, list]) => ({
        id,
        title,
        sections: [
          {
            id: `${id}:all`,
            title: `${list.length}`,
            cards: list,
            summary: trackCounts(list),
          },
        ],
        summary: trackCounts(list),
      }));
  }

  // "recent": recently played first, strictly gated through cardState.
  const byId = new Map(allCards.map((c) => [c.entry.id, c]));
  const recentCards: LevelCardState[] = [];
  for (const id of recent) {
    const card = byId.get(id);
    if (card !== undefined) recentCards.push(card);
  }
  if (recentCards.length === 0) return [];
  return [
    {
      id: "recent",
      title: "Recently played",
      sections: [
        {
          id: "recent:all",
          title: `${recentCards.length} recent`,
          cards: recentCards,
          summary: trackCounts(recentCards),
        },
      ],
      summary: trackCounts(recentCards),
    },
  ];
}

export interface LongPressState {
  readonly active: boolean;
  readonly cardId: string | null;
  readonly startX: number;
  readonly startY: number;
}

export const NO_LONG_PRESS: LongPressState = {
  active: false,
  cardId: null,
  startX: 0,
  startY: 0,
};

export function startLongPress(
  cardId: string,
  x: number,
  y: number,
): LongPressState {
  return { active: true, cardId, startX: x, startY: y };
}

/** Cancel long-press if pointer moved farther than `LONG_PRESS_MOVE_PX`. */
export function moveLongPress(
  state: LongPressState,
  x: number,
  y: number,
): LongPressState {
  if (!state.active) return state;
  if (Math.hypot(x - state.startX, y - state.startY) > LONG_PRESS_MOVE_PX) {
    return NO_LONG_PRESS;
  }
  return state;
}

export function isSectionOpen(
  prefs: CataloguePrefs,
  sectionId: string,
  defaultOpen: boolean,
): boolean {
  if (prefs.openSections.length === 0) return defaultOpen;
  return prefs.openSections.includes(sectionId);
}

export function toggleSectionOpen(
  prefs: CataloguePrefs,
  sectionId: string,
  allDefaultOpenIds: readonly string[],
): CataloguePrefs {
  const base =
    prefs.openSections.length === 0
      ? new Set(allDefaultOpenIds)
      : new Set(prefs.openSections);
  if (base.has(sectionId)) base.delete(sectionId);
  else base.add(sectionId);
  return { ...prefs, openSections: [...base] };
}
