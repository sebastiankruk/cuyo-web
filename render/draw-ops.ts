// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Pure, canvas-free draw-operation aggregation and fallback resolution.
 *
 * Implements task 7.2 (per-cell draw ordering: own-cell, then before-pass,
 * then after-pass) and task 7.14 (deterministic fallback icon descriptor when
 * a draw op requests an out-of-range `pos` index). Keeping `draw.ts` strict
 * preserves upstream's throw semantics in corpus tests while allowing the
 * renderer to stay resilient.
 */

import { clipQuarter } from "../engine/cual-runtime/draw.ts";
import type { DrawnPicture, QuarterClip } from "../engine/cual-runtime/draw.ts";

/** Result of resolving a requested icon index against a picture's icon count. */
export type IconResolution =
  | { readonly ok: true; readonly index: number }
  | { readonly ok: false; readonly fallbackSeed: number };

/**
 * Stable per-cell pass ordering required by design decision 6 and task 7.2:
 *
 *   1. Own-cell drawings (`level === 0`)
 *   2. Before-pass cross-cell drawings (`level < 0`, e.g. `@(dx,dy) *`)
 *   3. After-pass cross-cell drawings (`level > 0`, e.g. `* @(dx,dy)`)
 *
 * Within each band, input order is preserved.
 */
export function aggregateCellDraws(
  entries: readonly DrawnPicture[],
): readonly DrawnPicture[] {
  if (entries.length <= 1) return entries;
  const own: DrawnPicture[] = [];
  const before: DrawnPicture[] = [];
  const after: DrawnPicture[] = [];
  for (const entry of entries) {
    if (entry.level === 0) own.push(entry);
    else if (entry.level < 0) before.push(entry);
    else after.push(entry);
  }
  return [...own, ...before, ...after];
}

/**
 * Compute source and destination rectangles for a quarter-restricted draw op
 * inside a cell of size `cellSize` pixels.
 */
export function iconRectFor(quarter: number, cellSize: number): QuarterClip {
  return clipQuarter(quarter, cellSize);
}

/**
 * Resolve `pos` against `iconCount`, returning a deterministic fallback seed
 * instead of throwing when `pos` is out of range or `iconCount <= 0`.
 */
export function resolveIconOrFallback(
  pos: number,
  iconCount: number,
): IconResolution {
  if (
    Number.isInteger(pos) &&
    Number.isInteger(iconCount) &&
    iconCount > 0 &&
    pos >= 0 &&
    pos < iconCount
  ) {
    return { ok: true, index: pos };
  }
  // Deterministic non-negative hash from (pos, iconCount) so missing indices
  // always produce the same visual glyph between frames and reloads.
  const a = Math.imul((pos | 0) ^ 0x9e3779b1, 0x85ebca6b);
  const b = Math.imul((iconCount | 0) ^ 0xc2b2ae35, 0x27d4eb2f);
  return { ok: false, fallbackSeed: ((a ^ b) >>> 0) % 4 };
}
