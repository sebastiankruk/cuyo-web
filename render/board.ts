// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.
/**
 * Canvas board renderer.
 *
 * All geometry, colour and layout maths lives in `./geometry.ts`, which is
 * canvas-free and unit-tested in Node. This module holds only the `fill` and
 * `stroke` calls that genuinely need a rendering context.
 *
 * Artwork is generated procedurally from each kind's art key (design decision 7:
 * an authored base tile per kind plus a variant compositor). Until real art
 * exists the base tile is derived from the key, so kinds stay visually distinct
 * and the game is playable.
 */

import {
  EXPLOSION_STEPS,
  GRIC,
  GRY,
  hexGeometry,
} from "../engine/game-core/constants.ts";
import type { Simulation } from "../engine/game-core/simulation.ts";
import {
  MARKER_RADIUS,
  borderArtworkBand,
  borderBand,
  cellOrigin,
  explosionProgress,
  explosionRadius,
  shade,
  stubRadius,
  stubRect,
} from "./geometry.ts";
import type { BoardFrame, Contacts, Point, Rect } from "./geometry.ts";
import { getLevelRenderCache, kindRenderEntry } from "./cache.ts";
import type { KindRenderEntry, LevelRenderCache } from "./cache.ts";
import { drawBlinkingMessage } from "./message.ts";
import type { MessageWipeState } from "./message.ts";
import {
  aggregateCellDraws,
  iconRectFor,
  resolveIconOrFallback,
} from "./draw-ops.ts";
import type { DrawnPicture } from "../engine/cual-runtime/draw.ts";

export interface RenderOptions {
  readonly message?: MessageWipeState;
  readonly reducedMotion?: boolean;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  radius: number,
): void {
  const rad = Math.max(0, Math.min(radius, r.w / 2, r.h / 2));
  ctx.beginPath();
  ctx.moveTo(r.x + rad, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, rad);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, rad);
  ctx.closePath();
}

/**
 * Draws one blob cell using precomputed {@link KindRenderEntry} colours.
 * Exported so the next-piece preview shares the exact same draw path as the
 * live board (task 7.9).
 */
export function drawCell(
  ctx: CanvasRenderingContext2D,
  f: BoardFrame,
  entry: KindRenderEntry,
  x: number,
  y: number,
  contacts: Contacts,
): void {
  const origin = cellOrigin(f, x, y);
  // `stubRect` gives the shape *within* a cell, so it has to be moved to the
  // cell's origin before it is filled. This was missing: every blob was filled at
  // the same near-origin rectangle, so the whole board piled up in the top-left
  // corner and read as one sprite on a blank grid.
  const rect = atOrigin(stubRect(f, contacts), origin);

  ctx.fillStyle = entry.colour;
  roundRect(ctx, rect, stubRadius(f));
  ctx.fill();

  // A highlight along the top edge so the tile reads as a solid object.
  const band = Math.max(1, f.size * 0.16);
  ctx.strokeStyle = entry.highlight;
  ctx.lineWidth = Math.max(1, f.size * 0.04);
  ctx.beginPath();
  ctx.moveTo(rect.x + f.size * 0.16, rect.y + band);
  ctx.lineTo(rect.x + rect.w - f.size * 0.16, rect.y + band);
  ctx.stroke();

  // A seam along each edge that touches a same-kind neighbour.
  //
  // Touching blobs deliberately meet with no gap, so that a run of them reads as
  // one shape - that is the whole point of the connection artwork upstream, and it
  // is how you tell at a glance which blobs are joined. But with no seam at all a
  // six-blob group renders as one large rectangle of colour, and counting the
  // blobs is impossible, which is not a small thing when the win condition is
  // "connect six of these".
  //
  // So the shared edge is drawn rather than the gap. The silhouette stays joined
  // while each cell remains countable, which is what the original artwork does:
  // the connection variants tile continuously but each tile keeps its edge.
  ctx.strokeStyle = entry.seam;
  ctx.lineWidth = Math.max(1, f.size * 0.05);
  ctx.beginPath();
  if (contacts.left) {
    const sx = rect.x;
    ctx.moveTo(sx, rect.y + (contacts.up ? 0 : f.size * 0.2));
    ctx.lineTo(sx, rect.y + rect.h - (contacts.down ? 0 : f.size * 0.2));
  }
  if (contacts.right) {
    const sx = rect.x + rect.w;
    ctx.moveTo(sx, rect.y + (contacts.up ? 0 : f.size * 0.2));
    ctx.lineTo(sx, rect.y + rect.h - (contacts.down ? 0 : f.size * 0.2));
  }
  if (contacts.up) {
    const sy = rect.y;
    ctx.moveTo(rect.x + (contacts.left ? 0 : f.size * 0.2), sy);
    ctx.lineTo(rect.x + rect.w - (contacts.right ? 0 : f.size * 0.2), sy);
  }
  if (contacts.down) {
    const sy = rect.y + rect.h;
    ctx.moveTo(rect.x + (contacts.left ? 0 : f.size * 0.2), sy);
    ctx.lineTo(rect.x + rect.w - (contacts.right ? 0 : f.size * 0.2), sy);
  }
  ctx.stroke();

  drawMarker(ctx, f, origin, entry.ink, entry.marker);
}

/**
 * Marks a blob whose role makes it special: the goal blobs to clear, or the greys.
 *
 * A dot for the goal and a square for the grey, so the two are distinguishable from
 * each other as well as from an ordinary blob - a player clearing greys and goals
 * in the same level needs to tell them apart at a glance.
 */
function drawMarker(
  ctx: CanvasRenderingContext2D,
  f: BoardFrame,
  origin: Point,
  ink: string,
  marker: KindRenderEntry["marker"],
): void {
  if (marker === "") return;
  const cx = origin.x + f.size / 2;
  const cy = origin.y + f.size / 2;
  const r = f.size * MARKER_RADIUS;
  ctx.fillStyle = ink;
  ctx.beginPath();
  if (marker === "dot") {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else {
    ctx.rect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.fill();
}

/** A rect moved by an offset. */
function atOrigin(r: Rect, origin: Point): Rect {
  return { x: r.x + origin.x, y: r.y + origin.y, w: r.w, h: r.h };
}

/** Fades and blooms an exploding blob over its animation. */
function drawExplosion(
  ctx: CanvasRenderingContext2D,
  f: BoardFrame,
  x: number,
  y: number,
  entry: KindRenderEntry,
  step: number,
): void {
  const t = explosionProgress(step, EXPLOSION_STEPS);
  const origin = cellOrigin(f, x, y);
  const cx = origin.x + f.size / 2;
  const cy = origin.y + f.size / 2;
  const reach = explosionRadius(f, t);

  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - t);
  const grad = ctx.createRadialGradient(cx, cy, reach * 0.15, cx, cy, reach);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.4, entry.highlight);
  grad.addColorStop(1, "rgba(255,150,20,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, reach, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Deterministic fallback icon rendered when a draw op has out-of-range `pos`. */
function drawFallbackIcon(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  entry: KindRenderEntry,
  seed: number,
): void {
  ctx.save();
  ctx.fillStyle = entry.fallbackBg;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = "#f5d76e";
  ctx.lineWidth = Math.max(1, rect.w * 0.08);
  ctx.beginPath();
  if (seed % 2 === 0) {
    ctx.moveTo(rect.x, rect.y);
    ctx.lineTo(rect.x + rect.w, rect.y + rect.h);
  } else {
    ctx.moveTo(rect.x + rect.w, rect.y);
    ctx.lineTo(rect.x, rect.y + rect.h);
  }
  ctx.stroke();
  ctx.restore();
}

/** Composite cross-cell Cual draw operations in own-cell -> before -> after order. */
function drawLayeredOps(
  ctx: CanvasRenderingContext2D,
  f: BoardFrame,
  cache: LevelRenderCache,
  sim: Simulation,
  x: number,
  y: number,
  ops: readonly DrawnPicture[],
): void {
  const ordered = aggregateCellDraws(ops);
  const origin = cellOrigin(f, x, y);
  for (const op of ordered) {
    if (op.level === 0) continue;
    const clip = iconRectFor(op.quarter, f.size);
    const rect: Rect = {
      x: origin.x + clip.target.dx,
      y: origin.y + clip.target.dy,
      w: clip.source.w,
      h: clip.source.h,
    };
    const iconCount = sim.level.kinds[op.kind]?.pictureCounts[op.file] ?? 0;
    const resolved = resolveIconOrFallback(op.pos, iconCount);
    const entry = kindRenderEntry(cache, op.kind);
    if (!resolved.ok) {
      drawFallbackIcon(ctx, rect, entry, resolved.fallbackSeed);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = op.level < 0 ? 0.65 : 0.9;
    ctx.fillStyle = op.level < 0 ? entry.seam : entry.highlight;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }
}

/** Renders the board, the falling piece, the chase border and optional message. */
export function render(
  ctx: CanvasRenderingContext2D,
  sim: Simulation,
  size: number,
  options?: RenderOptions,
): void {
  const level = sim.level;
  const f: BoardFrame = {
    size,
    hex: hexGeometry(level.neighbours, level.hexFlip),
    mirror: level.mirror,
  };
  const width = 10 * size;
  const height = 20 * size;

  // Cached per `LevelDef` instance so frames do not rebuild the perceptual
  // palette or reallocate derived shade strings (task 7.3).
  const cache = getLevelRenderCache(level);

  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = level.colours.background;
  ctx.fillRect(0, 0, width, height);

  const band = borderBand(f, sim.borderPx / GRIC);
  ctx.fillStyle = level.colours.top;
  if (band.h > 0) ctx.fillRect(band.x, band.y, band.w, band.h);
  const topOverlap = level.topOverlap ?? 0;
  if ((level.topPic !== undefined && level.topPic !== "") || topOverlap > 0) {
    const art = borderArtworkBand(
      f,
      sim.borderPx / GRIC,
      topOverlap,
      level.hetzrandStop,
    );
    if (art.h > 0) {
      ctx.fillStyle = shade(level.colours.top, -0.22);
      ctx.fillRect(art.x, art.y, art.w, art.h);
      ctx.strokeStyle = shade(level.colours.top, 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const stripe = Math.max(4, Math.round(size * 0.5));
      for (let sx = 0; sx < width; sx += stripe) {
        ctx.moveTo(sx, art.y);
        ctx.lineTo(sx + stripe * 0.5, art.y + art.h);
      }
      ctx.stroke();
    }
  }

  // Faint grid, so empty cells and the hex offset stay legible.
  ctx.strokeStyle = "rgba(128,128,128,0.2)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 1; y < 20; y++) {
    ctx.moveTo(0, Math.round(y * size) + 0.5);
    ctx.lineTo(width, Math.round(y * size) + 0.5);
  }
  ctx.stroke();

  for (const { x, y } of sim.board.occupied()) {
    const blob = sim.board.at(x, y);
    if (blob === null) continue;
    const entry = kindRenderEntry(cache, blob.kind);
    if (blob.exploding !== 0) {
      drawExplosion(ctx, f, x, y, entry, blob.exploding);
      continue;
    }
    const same = (dx: number, dy: number): boolean => {
      const other = sim.board.at(x + dx, y + dy);
      return other !== null && other.kind === blob.kind;
    };
    drawCell(ctx, f, entry, x, y, {
      up: same(0, -1),
      down: same(0, 1),
      left: same(-1, 0),
      right: same(1, 0),
    });
    const cellOps = sim.cellPicturesAt(x, y);
    if (cellOps.some((op) => op.level !== 0)) {
      drawLayeredOps(ctx, f, cache, sim, x, y, cellOps);
    }
  }

  // The falling piece is drawn above everything, as upstream does. It gets no
  // connecting stubs: nothing on the board is connected to it yet.
  const piece = sim.fall;
  if (piece !== null) {
    ctx.globalAlpha = 0.95;
    const isolated: Contacts = {
      up: false,
      down: false,
      left: false,
      right: false,
    };
    for (const p of sim.piecePositions(piece)) {
      if (p.y < 0 || p.y >= GRY) continue;
      // The blob comes from the position, not from a guess about which half of the
      // piece sits where. `fallingBlob` inferred it from the column, which cannot
      // work for a vertical piece: both of its cells share one column, so the
      // lower blob was reported for both and a two-colour piece looked like a
      // single colour until it was rotated again.
      drawCell(
        ctx,
        f,
        kindRenderEntry(cache, p.blob.kind),
        p.x,
        p.y,
        isolated,
      );
    }
    ctx.globalAlpha = 1;
  }

  if (options?.message !== undefined && options.message.text !== "") {
    drawBlinkingMessage(
      ctx,
      options.message,
      width,
      height,
      size,
      level.colours.text,
      options.reducedMotion ?? false,
    );
  }

  ctx.restore();
}
