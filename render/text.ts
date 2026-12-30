// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Board-scaled typography using bundled DejaVu Sans (task 7.13).
 */

export const BOARD_FONT_FAMILY = '"DejaVu Sans", system-ui, sans-serif';
export const MIN_LEGIBLE_FONT_PX = 10;

/**
 * Compute a font size in CSS pixels that scales with `cellSize` while staying
 * above `MIN_LEGIBLE_FONT_PX` on small phone viewports.
 */
export function boardFontPx(cellSize: number, scale = 0.5): number {
  const safeCell = Number.isFinite(cellSize) && cellSize > 0 ? cellSize : 20;
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 0.5;
  return Math.max(MIN_LEGIBLE_FONT_PX, Math.round(safeCell * safeScale));
}
