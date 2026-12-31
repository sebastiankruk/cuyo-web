// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Tests for tasks 8.0 (shape distinguishability across high-kind levels) and 8.1
 * (authored base-tile format rendered at board scale).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GRIC, NO_HEX } from "../../engine/game-core/constants.ts";
import { LevelLoader } from "../../engine/level-format/loader.ts";
import { createPrng } from "../../engine/prng.ts";
import { ART_MANIFEST } from "../../levels-src/generated/art-manifest.ts";
import { drawCell } from "../board.ts";
import { getLevelRenderCache } from "../cache.ts";
import type { BoardFrame } from "../geometry.ts";
import { composeHexBody } from "./compositor.ts";
import {
  MAX_UNIQUE_SHAPES,
  TILE_MATERIALS,
  TILE_MOTIFS,
  TILE_SILHOUETTES,
  assignLevelTileSpecs,
  materialStrokes,
  motifStrokes,
  shapePairKey,
  silhouettePath,
} from "./base-tile.ts";
import { resolveArtTileSpec } from "./catalog.ts";

const ROOT = resolve(import.meta.dirname, "../..");

function makeLoader(): LevelLoader {
  return new LevelLoader({
    art: ART_MANIFEST,
    globalsSource: readFileSync(resolve(ROOT, "levels/upstream/globals.ld"), "utf8"),
    random: createPrng(1),
    fetchLevel: async (f) =>
      readFileSync(resolve(ROOT, "levels/upstream", f), "utf8"),
  });
}

function makeRecordingCtx(): {
  ctx: CanvasRenderingContext2D;
  arcs: number;
  rects: number;
  fills: number;
  strokes: number;
  points: { x: number; y: number }[];
} {
  const rec = {
    arcs: 0,
    rects: 0,
    fills: 0,
    strokes: 0,
    points: [] as { x: number; y: number }[],
  };
  const ctx = {
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    beginPath() {},
    closePath() {},
    moveTo(x: number, y: number) {
      rec.points.push({ x, y });
    },
    lineTo(x: number, y: number) {
      rec.points.push({ x, y });
    },
    arcTo(x1: number, y1: number, x2: number, y2: number) {
      rec.points.push({ x: x1, y: y1 }, { x: x2, y: y2 });
    },
    arc() {
      rec.arcs++;
    },
    rect() {
      rec.rects++;
    },
    fill() {
      rec.fills++;
    },
    stroke() {
      rec.strokes++;
    },
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    get arcs() {
      return rec.arcs;
    },
    get rects() {
      return rec.rects;
    },
    get fills() {
      return rec.fills;
    },
    get strokes() {
      return rec.strokes;
    },
    get points() {
      return rec.points;
    },
  };
}

describe("8.0 shape distinguishability", () => {
  it("exposes 216 combinatorially unique (silhouette, motif) pairs", () => {
    expect(TILE_SILHOUETTES.length * TILE_MOTIFS.length).toBe(216);
    expect(MAX_UNIQUE_SHAPES).toBe(216);
  });

  it("assigns zero colliding (silhouette, motif) pairs on bunt.ld (153 kinds)", async () => {
    const loader = makeLoader();
    const { level } = await loader.load("bunt.ld", "Bunt", "main", "normal");
    const colourKinds = level.kinds.filter((k) => k.role === "colour");
    expect(colourKinds.length).toBe(153);
    const assigned = assignLevelTileSpecs(level.kinds, resolveArtTileSpec);
    const pairs = new Set<string>();
    for (let i = 0; i < level.kinds.length; i++) {
      if (level.kinds[i]!.role !== "colour") continue;
      pairs.add(shapePairKey(assigned[i]!));
    }
    expect(pairs.size).toBe(colourKinds.length);
  });

  it("assigns zero colliding (silhouette, motif) pairs on bonimali.ld (42 kinds)", async () => {
    const loader = makeLoader();
    const { level } = await loader.load("bonimali.ld", "BoniMali2", "main", "normal");
    const colourKinds = level.kinds.filter((k) => k.role === "colour");
    expect(colourKinds.length).toBeGreaterThanOrEqual(40);
    const assigned = assignLevelTileSpecs(level.kinds, resolveArtTileSpec);
    const pairs = new Set<string>();
    for (let i = 0; i < level.kinds.length; i++) {
      if (level.kinds[i]!.role !== "colour") continue;
      pairs.add(shapePairKey(assigned[i]!));
    }
    expect(pairs.size).toBe(colourKinds.length);
  });
});

describe("8.1 authored base-tile format and board-scale rendering", () => {
  it("builds valid closed paths for all 12 silhouettes", () => {
    const rect = { x: 2, y: 2, w: 28, h: 28 };
    const isolated = { up: false, down: false, left: false, right: false };
    for (const sil of TILE_SILHOUETTES) {
      const cmds = silhouettePath(sil, rect, isolated, 6);
      expect(cmds[0]?.op, sil).toBe("M");
      expect(cmds[cmds.length - 1]?.op, sil).toBe("Z");
      expect(cmds.length, sil).toBeGreaterThanOrEqual(4);
    }
  });

  it("generates bounded inner motif strokes and material trims", () => {
    const origin = { x: 10, y: 20 };
    const size = GRIC;
    for (const mot of TILE_MOTIFS) {
      const lines = motifStrokes(mot, origin, size);
      if (mot === "none") {
        expect(lines).toHaveLength(0);
        continue;
      }
      expect(lines.length, mot).toBeGreaterThan(0);
      for (const line of lines) {
        for (const p of line) {
          expect(p.x, mot).toBeGreaterThanOrEqual(origin.x);
          expect(p.x, mot).toBeLessThanOrEqual(origin.x + size);
          expect(p.y, mot).toBeGreaterThanOrEqual(origin.y);
          expect(p.y, mot).toBeLessThanOrEqual(origin.y + size);
        }
      }
    }
    for (const mat of TILE_MATERIALS) {
      const g = materialStrokes(mat, { x: 0, y: 0, w: size, h: size }, size);
      expect(Array.isArray(g.highlight)).toBe(true);
      expect(Array.isArray(g.seam)).toBe(true);
    }
  });

  it("keeps all 6 hex material trims strictly inside the isolated hex polygon", () => {
    const noContacts = {
      n: false,
      ne: false,
      se: false,
      s: false,
      sw: false,
      nw: false,
    };
    const signedInside = (
      pt: { x: number; y: number },
      poly: readonly { x: number; y: number }[],
    ): number => {
      let minDist = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i]!;
        const b = poly[(i + 1) % poly.length]!;
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const len = Math.hypot(ex, ey);
        if (len === 0) continue;
        // Clockwise polygon in screen coords (y down): interior is cross >= 0.
        const dist = (ex * (pt.y - a.y) - ey * (pt.x - a.x)) / len;
        if (dist < minDist) minDist = dist;
      }
      return minDist;
    };

    for (const size of [24, 32, 48]) {
      const f: BoardFrame = { size, hex: NO_HEX, mirror: false };
      const composed = composeHexBody(f, noContacts, { x: 10, y: 20 });
      const poly = composed.body.flatMap((cmd) =>
        cmd.op === "M" || cmd.op === "L" ? [{ x: cmd.x, y: cmd.y }] : [],
      );
      const minClearance = size * 0.04;
      for (const mat of TILE_MATERIALS) {
        const group = materialStrokes(mat, composed.rect, size, "hex");
        const lines = [...group.highlight, ...group.seam];
        if (mat === "matte") {
          expect(lines, mat).toHaveLength(0);
          continue;
        }
        expect(lines.length, mat).toBeGreaterThan(0);
        for (const line of lines) {
          for (const pt of line) {
            const clearance = signedInside(pt, poly);
            expect(
              clearance,
              `${mat} size=${size} pt=(${pt.x.toFixed(2)},${pt.y.toFixed(2)})`,
            ).toBeGreaterThanOrEqual(minClearance);
          }
        }
      }
    }
  });

  it("renders ordinary base tiles at scales 16, 32, 48 with 1 fill and no arc/rect", async () => {
    const loader = makeLoader();
    const { level } = await loader.load("nasenkugeln.ld", "Nasenkugeln", "main", "normal");
    const cache = getLevelRenderCache(level);
    const colourIdx = level.kinds.findIndex((k) => k.role === "colour");
    const entry = cache.kinds[colourIdx]!;
    for (const size of [16, 32, 48]) {
      const f: BoardFrame = { size, hex: NO_HEX, mirror: false };
      const rec = makeRecordingCtx();
      drawCell(rec.ctx, f, entry, 2, 3, {
        up: false,
        down: false,
        left: false,
        right: false,
      });
      expect(rec.fills, `size=${size}`).toBe(1);
      expect(rec.arcs, `size=${size}`).toBe(0);
      expect(rec.rects, `size=${size}`).toBe(0);
      expect(rec.strokes, `size=${size}`).toBeGreaterThan(0);
      for (const pt of rec.points) {
        expect(pt.x).toBeGreaterThanOrEqual(2 * size - 1);
        expect(pt.x).toBeLessThanOrEqual(3 * size + 1);
        expect(pt.y).toBeGreaterThanOrEqual(3 * size - 1);
        expect(pt.y).toBeLessThanOrEqual(4 * size + 1);
      }
    }
  });
});
