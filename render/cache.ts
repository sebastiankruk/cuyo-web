// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Per-level reusable render cache (task 7.3).
 *
 * Precomputes each kind's resolved colour, marker, highlight, seam, and
 * fallback shade once per `LevelDef` instance using a `WeakMap`, eliminating
 * per-frame perceptual palette calculation and string allocations.
 */

import type { LevelDef } from "../engine/level-format/level-data.ts";
import { markerInk, shade } from "./geometry.ts";
import { buildPalette, colourFor, markerFor } from "./palette.ts";
import type { KindColour, Palette } from "./palette.ts";

export interface KindRenderEntry {
  readonly colour: string;
  readonly marker: KindColour["marker"];
  readonly highlight: string;
  readonly seam: string;
  readonly ink: string;
  readonly fallbackBg: string;
}

export interface LevelRenderCache {
  readonly palette: Palette;
  readonly kinds: readonly KindRenderEntry[];
  readonly fallback: KindRenderEntry;
}

const CACHE = new WeakMap<LevelDef, LevelRenderCache>();

function entryFor(colour: string, marker: KindColour["marker"]): KindRenderEntry {
  return {
    colour,
    marker,
    highlight: shade(colour, 0.2),
    seam: shade(colour, -0.28),
    ink: markerInk(colour),
    fallbackBg: shade(colour, -0.35),
  };
}

/**
 * Return the cached palette and precomputed per-kind draw descriptors for
 * `level`, building them at most once per `LevelDef` object.
 */
export function getLevelRenderCache(level: LevelDef): LevelRenderCache {
  const existing = CACHE.get(level);
  if (existing !== undefined) return existing;

  const palette = buildPalette(level.kinds, {
    background: level.colours.background,
  });
  const kinds = level.kinds.map((_, index) =>
    entryFor(colourFor(palette, index), markerFor(palette, index)),
  );
  const fallback = entryFor(colourFor(palette, -1), "");
  const created: LevelRenderCache = { palette, kinds, fallback };
  CACHE.set(level, created);
  return created;
}

export function kindRenderEntry(
  cache: LevelRenderCache,
  kind: number,
): KindRenderEntry {
  return cache.kinds[kind] ?? cache.fallback;
}
