// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Next-piece preview renderer (task 7.9).
 *
 * Uses the same cached palette and cell-drawing path as the live board so the
 * preview always matches the exact blobs about to enter play. Cual's
 * `informational` constant evaluates to true for preview blobs.
 */

import { NO_HEX } from "../engine/game-core/constants.ts";
import type { Simulation } from "../engine/game-core/simulation.ts";
import { getLevelRenderCache, kindRenderEntry } from "./cache.ts";
import { drawCell } from "./board.ts";
import type { BoardFrame, Contacts } from "./geometry.ts";

export interface PreviewBlobSpec {
  readonly kind: number;
  readonly x: number;
  readonly y: number;
  readonly informational: true;
}

/**
 * Returns the exact next-piece blob descriptors shown in the preview, each
 * marked `informational: true` per task 7.9.
 */
export function describeNextPiece(sim: Simulation): readonly PreviewBlobSpec[] {
  const piece = sim.next;
  if (piece === null) return [];
  if (piece.orientation === "single") {
    return [{ kind: piece.blobs[0].kind, x: 0, y: 0, informational: true }];
  }
  return [
    { kind: piece.blobs[0].kind, x: 0, y: 0, informational: true },
    { kind: piece.blobs[1].kind, x: 1, y: 0, informational: true },
  ];
}

/** Renders the next falling piece into a compact 2x1 canvas using board art. */
export function renderNextPiece(
  ctx: CanvasRenderingContext2D,
  sim: Simulation,
  cellSize: number,
): void {
  const blobs = describeNextPiece(sim);
  const w = cellSize * 2;
  const h = cellSize;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = sim.level.colours.background;
  ctx.fillRect(0, 0, w, h);

  const cache = getLevelRenderCache(sim.level);
  const frame: BoardFrame = { size: cellSize, hex: NO_HEX, mirror: false };
  const isolated: Contacts = {
    up: false,
    down: false,
    left: false,
    right: false,
  };
  for (const blob of blobs) {
    const entry = kindRenderEntry(cache, blob.kind);
    drawCell(ctx, frame, entry, blob.x, blob.y, isolated);
  }
  ctx.restore();
}
