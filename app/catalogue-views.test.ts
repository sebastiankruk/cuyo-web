// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { LEVEL_INDEX } from "../levels-src/generated/level-index.ts";
import { emptyProgress, recordCompletion } from "../engine/progress/progress.ts";
import { cardsInTrack } from "./level-cards.ts";
import {
  CATALOGUE_PREFS_KEY,
  DEFAULT_CATALOGUE_PREFS,
  LONG_PRESS_MOVE_PX,
  NO_LONG_PRESS,
  buildCatalogueView,
  collectAuthors,
  filterCards,
  moveLongPress,
  readCataloguePrefs,
  sectionTrackCards,
  startLongPress,
  toggleSectionOpen,
  writeCataloguePrefs,
} from "./catalogue-views.ts";

describe("catalogue-views (tasks 6.8–6.12)", () => {
  it("groups tracks into collapsible sections of the requested size", () => {
    const cards = cardsInTrack(emptyProgress(), LEVEL_INDEX, "main", () => "normal");
    const sections = sectionTrackCards("track-main", cards, 10);
    expect(sections.length).toBeGreaterThan(1);
    expect(sections[0]!.cards.length).toBe(10);
    expect(sections.reduce((n, s) => n + s.cards.length, 0)).toBe(cards.length);
  });

  it("filters by case-insensitive name query and author", () => {
    const cards = cardsInTrack(emptyProgress(), LEVEL_INDEX, "main", () => "normal");
    const byName = filterCards(cards, { query: "nose", author: "" });
    expect(byName.some((c) => c.entry.id === "Nasenkugeln")).toBe(true);
    const authors = collectAuthors(LEVEL_INDEX);
    expect(authors.length).toBeGreaterThan(1);
    const byAuthor = filterCards(cards, { query: "", author: authors[0]! });
    expect(byAuthor.every((c) => c.entry.author === authors[0])).toBe(true);
  });

  it("builds track, author, completion and recent views while keeping progress gating", () => {
    const progress = recordCompletion(emptyProgress(), "Nasenkugeln", "normal", 300);
    const byAuthor = buildCatalogueView(
      "author",
      progress,
      LEVEL_INDEX,
      () => "normal",
      [],
    );
    expect(byAuthor.length).toBeGreaterThan(1);

    const byCompletion = buildCatalogueView(
      "completion",
      progress,
      LEVEL_INDEX,
      () => "normal",
      [],
    );
    expect(byCompletion.map((g) => g.id)).toContain("completion-completed");
    expect(byCompletion.map((g) => g.id)).toContain("completion-locked");

    const lockedCards = byCompletion
      .find((g) => g.id === "completion-locked")!
      .sections.flatMap((s) => s.cards);
    expect(lockedCards.every((c) => !c.playable)).toBe(true);

    const recent = buildCatalogueView(
      "recent",
      progress,
      LEVEL_INDEX,
      () => "normal",
      ["Nasenkugeln", "Farming"],
    );
    expect(recent.length).toBe(1);
    expect(recent[0]!.sections[0]!.cards.map((c) => c.entry.id)).toEqual([
      "Nasenkugeln",
      "Farming",
    ]);
  });

  it("persists remembered view mode and open sections safely", () => {
    const map = new Map<string, string>();
    const store = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };
    expect(readCataloguePrefs(store)).toEqual(DEFAULT_CATALOGUE_PREFS);
    const toggled = toggleSectionOpen(
      { view: "track", openSections: [] },
      "track-main:1-10",
      ["track-main:1-10", "track-main:11-20"],
    );
    expect(toggled.openSections).toEqual(["track-main:11-20"]);
    expect(writeCataloguePrefs({ view: "author", openSections: toggled.openSections }, store)).toBe(
      true,
    );
    expect(readCataloguePrefs(store)).toEqual({
      view: "author",
      openSections: ["track-main:11-20"],
    });
    map.set(CATALOGUE_PREFS_KEY, "{bad");
    expect(readCataloguePrefs(store)).toEqual(DEFAULT_CATALOGUE_PREFS);
  });

  it("cancels long-press when pointer moves past threshold", () => {
    const started = startLongPress("Nasenkugeln", 10, 10);
    expect(moveLongPress(started, 10 + LONG_PRESS_MOVE_PX - 1, 10).active).toBe(true);
    expect(moveLongPress(started, 10 + LONG_PRESS_MOVE_PX + 2, 10)).toBe(NO_LONG_PRESS);
  });
});
