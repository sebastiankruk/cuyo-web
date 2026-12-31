// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.
/**
 * Canvas board renderer.
 *
 * All geometry, colour and layout maths lives in `./geometry.ts` and `./art/*`, which
 * are canvas-free and unit-tested in Node. This module holds only the `fill` and
 * `stroke` calls that genuinely need a rendering context.
 *
 * Artwork uses clean flat-vector geometric base tiles (tasks 8.0–8.5) combined with
 * procedural connection compositors (`schema16`, `schema5`, `schema4`, `schemaDiag16`,
 * `schemaDiag2`, `schemaHex4`, `schemaHex8`) and per-level tiling overrides for
 * `kacheln4`/`kacheln6`.
 */

import {
  EXPLOSION_STEPS,
  GRIC,
  GRY,
  NeighbourMode,
  columnShift,
  hexGeometry,
} from "../engine/game-core/constants.ts";
import type { Simulation } from "../engine/game-core/simulation.ts";
import { materialStrokes, motifStrokes } from "./art/base-tile.ts";
import type { PathCmd, Polyline } from "./art/base-tile.ts";
import {
  composeHexBody,
  composeQuarterVariant,
  composeSquareBody,
} from "./art/compositor.ts";
import type { HexContacts, SquareContacts } from "./art/compositor.ts";
import { hasTilingOverride, resolveTilingOverride } from "./art/tiling-override.ts";
import {
  MARKER_RADIUS,
  borderArtworkBand,
  borderBand,
  cellOrigin,
  explosionProgress,
  explosionRadius,
  shade,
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

export interface DrawCellExtra {
  readonly hexContacts?: HexContacts;
  readonly diagContacts?: Pick<SquareContacts, "nw" | "ne" | "se" | "sw">;
}

function replayPath(ctx: CanvasRenderingContext2D, cmds: readonly PathCmd[]): void {
  ctx.beginPath();
  for (const cmd of cmds) {
    if (cmd.op === "M") ctx.moveTo(cmd.x, cmd.y);
    else if (cmd.op === "L") ctx.lineTo(cmd.x, cmd.y);
    else if (cmd.op === "A") ctx.arcTo(cmd.x1, cmd.y1, cmd.x2, cmd.y2, cmd.r);
    else ctx.closePath();
  }
}

function strokePolylines(
  ctx: CanvasRenderingContext2D,
  lines: readonly Polyline[],
): void {
  if (lines.length === 0) return;
  ctx.beginPath();
  for (const line of lines) {
    if (line.length < 2) continue;
    ctx.moveTo(line[0]!.x, line[0]!.y);
    for (let i = 1; i < line.length; i++) {
      ctx.lineTo(line[i]!.x, line[i]!.y);
    }
  }
  ctx.stroke();
}

const HOLLOW_MARKER_MOTIFS: ReadonlySet<string> = new Set([
  "ring",
  "frame",
  "corners",
  "hex-inner",
  "diamond",
]);

/**
 * Draws one blob cell using precomputed {@link KindRenderEntry} colours and flat-vector
 * geometric base-tile spec. Exported so the next-piece preview shares the exact same
 * draw path as the live board (task 7.9).
 */
export function drawCell(
  ctx: CanvasRenderingContext2D,
  f: BoardFrame,
  entry: KindRenderEntry,
  x: number,
  y: number,
  contacts: Contacts,
  extra?: DrawCellExtra,
): void {
  const origin = cellOrigin(f, x, y);
  const fullContacts: SquareContacts =
    extra?.diagContacts !== undefined
      ? { ...contacts, ...extra.diagContacts }
      : contacts;

  const composed =
    extra?.hexContacts !== undefined
      ? composeHexBody(f, extra.hexContacts, origin)
      : composeSquareBody(entry.tile, f, fullContacts, origin);

  ctx.fillStyle = entry.colour;
  replayPath(ctx, composed.body);
  ctx.fill();

  // Clean flat-vector material trim strokes.
  const tileShape = extra?.hexContacts !== undefined ? "hex" : "square";
  const mat = materialStrokes(entry.tile.material, composed.rect, f.size, tileShape);
  if (mat.highlight.length > 0) {
    ctx.strokeStyle = entry.highlight;
    ctx.lineWidth = Math.max(1, f.size * 0.045);
    strokePolylines(ctx, mat.highlight);
  }
  if (mat.seam.length > 0) {
    ctx.strokeStyle = entry.seam;
    ctx.lineWidth = Math.max(1, f.size * 0.04);
    strokePolylines(ctx, mat.seam);
  }

  // Countable edge seams along active neighbour contacts.
  if (composed.seams.length > 0) {
    ctx.strokeStyle = entry.seam;
    ctx.lineWidth = Math.max(1, f.size * 0.05);
    strokePolylines(ctx, composed.seams);
  }

  // Flat-vector inner geometric motif (stroke-only: keeps 1 body fill per cell
  // and avoids `arc`/`rect` so role markers stay unambiguous). On goal/grey blobs
  // only hollow framing motifs draw so the centre dot/square stays uncluttered.
  const showMotif =
    entry.tile.motif !== "none" &&
    f.size >= 10 &&
    (entry.marker === "" || HOLLOW_MARKER_MOTIFS.has(entry.tile.motif));
  if (showMotif) {
    const motifLines = motifStrokes(entry.tile.motif, origin, f.size);
    if (motifLines.length > 0) {
      ctx.strokeStyle = entry.ink;
      ctx.lineWidth = Math.max(1, f.size * 0.06);
      strokePolylines(ctx, motifLines);
    }
  }

  drawMarker(ctx, f, origin, entry.ink, entry.marker);
}

/**
 * Marks a blob whose role makes it special: a dot for goals, a square for greys.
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
  targetKind: number,
  ops: readonly DrawnPicture[],
  hexContacts?: HexContacts,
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
    const kindDef = sim.level.kinds[op.kind];
    const picKey = kindDef?.pictures[op.file] ?? kindDef?.artKey ?? "";
    const iconCount = kindDef?.pictureCounts[op.file] ?? 0;
    const entry = kindRenderEntry(cache, op.kind);

    // Task 8.4: check per-level tiling override registry before generic fallback.
    if (hasTilingOverride(picKey)) {
      const geo = resolveTilingOverride(picKey, op.pos, rect, op.quarter, hexContacts);
      if (geo === null) {
        const res = resolveIconOrFallback(op.pos, iconCount);
        drawFallbackIcon(ctx, rect, entry, res.ok ? 0 : res.fallbackSeed);
        continue;
      }
      // Do not bleed foreign-kind tiling overlays across mismatched neighbours.
      if (op.kind !== targetKind) continue;
      if (geo.facets.length === 0) continue;
      ctx.save();
      ctx.globalAlpha = op.level < 0 ? 0.35 : 0.45;
      ctx.strokeStyle = entry.seam;
      ctx.lineWidth = Math.max(1, f.size * 0.035);
      strokePolylines(ctx, geo.facets);
      ctx.restore();
      continue;
    }

    const resolved = resolveIconOrFallback(op.pos, iconCount);
    if (!resolved.ok) {
      drawFallbackIcon(ctx, rect, entry, resolved.fallbackSeed);
      continue;
    }
    const overlayLines = composeQuarterVariant(
      entry.tile.schema,
      op.pos,
      op.quarter,
      rect,
    );
    ctx.save();
    ctx.globalAlpha = op.level < 0 ? 0.65 : 0.9;
    ctx.fillStyle = op.level < 0 ? entry.seam : entry.highlight;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    if (overlayLines.length > 0) {
      ctx.strokeStyle = entry.ink;
      ctx.lineWidth = Math.max(1, f.size * 0.04);
      strokePolylines(ctx, overlayLines);
    }
    ctx.restore();
  }
}

export function hexContactsFor(
  sim: Simulation,
  f: BoardFrame,
  x: number,
  y: number,
  kind: number,
): HexContacts {
  const shifted = columnShift(f.hex, false, x);
  // `src/blopgitter.cpp:164-166`: shifted columns sit half a cell higher (`-size/2`),
  // so their upper diagonal neighbours are at `dy = -1` and lower at `dy = 0`.
  const dyLogUp = shifted ? -1 : 0;
  const dyLogDn = shifted ? 0 : 1;
  const same = (dx: number, dy: number): boolean => {
    const other = sim.board.at(x + dx, y + dy);
    return other !== null && other.kind === kind;
  };
  if (f.mirror) {
    return {
      n: same(0, 1),
      s: same(0, -1),
      nw: same(-1, dyLogDn),
      ne: same(1, dyLogDn),
      sw: same(-1, dyLogUp),
      se: same(1, dyLogUp),
    };
  }
  return {
    n: same(0, -1),
    s: same(0, 1),
    nw: same(-1, dyLogUp),
    ne: same(1, dyLogUp),
    sw: same(-1, dyLogDn),
    se: same(1, dyLogDn),
  };
}

function hasDiagonalNeighbours(mode: NeighbourMode): boolean {
  return (
    mode === NeighbourMode.Diagonal ||
    mode === NeighbourMode.Eight ||
    mode === NeighbourMode.Knight
  );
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
  const isHex = f.hex.enabled;
  const useDiag = hasDiagonalNeighbours(level.neighbours);

  // Cached per `LevelDef` instance so frames do not rebuild the perceptual
  // palette, base-tile assignments, or shade strings (task 7.3).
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
    const extra: DrawCellExtra | undefined = isHex
      ? { hexContacts: hexContactsFor(sim, f, x, y, blob.kind) }
      : useDiag
        ? {
            diagContacts: {
              nw: same(-1, -1),
              ne: same(1, -1),
              sw: same(-1, 1),
              se: same(1, 1),
            },
          }
        : undefined;
    drawCell(
      ctx,
      f,
      entry,
      x,
      y,
      {
        up: same(0, -1),
        down: same(0, 1),
        left: same(-1, 0),
        right: same(1, 0),
      },
      extra,
    );
    const cellOps = sim.cellPicturesAt(x, y);
    if (cellOps.some((op) => op.level !== 0)) {
      drawLayeredOps(ctx, f, cache, sim, x, y, blob.kind, cellOps, extra?.hexContacts);
    }
  }

  // The falling piece is drawn above everything, as upstream does.
  const piece = sim.fall;
  if (piece !== null) {
    ctx.globalAlpha = 0.95;
    const isolated: Contacts = {
      up: false,
      down: false,
      left: false,
      right: false,
    };
    const noHex: HexContacts | undefined = isHex
      ? { n: false, ne: false, se: false, s: false, sw: false, nw: false }
      : undefined;
    for (const p of sim.piecePositions(piece)) {
      if (p.y < 0 || p.y >= GRY) continue;
      drawCell(
        ctx,
        f,
        kindRenderEntry(cache, p.blob.kind),
        p.x,
        p.y,
        isolated,
        noHex !== undefined ? { hexContacts: noHex } : undefined,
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
