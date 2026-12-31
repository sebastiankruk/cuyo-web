// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Tests for task 8.4: tiling level overrides for `kacheln4.ld` and `kacheln6.ld`.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GRX, GRY, hexGeometry } from "../../engine/game-core/constants.ts";
import { Simulation } from "../../engine/game-core/simulation.ts";
import type { LevelDef } from "../../engine/level-format/level-data.ts";
import { LevelLoader } from "../../engine/level-format/loader.ts";
import { createPrng } from "../../engine/prng.ts";
import { ART_MANIFEST } from "../../levels-src/generated/art-manifest.ts";
import { hexContactsFor, render } from "../board.ts";
import { getLevelRenderCache } from "../cache.ts";
import { cellOrigin } from "../geometry.ts";
import { composeHexBody } from "./compositor.ts";
import type { HexContacts } from "./compositor.ts";
import {
  TILING_OVERRIDES,
  hasTilingOverride,
  resolveTilingOverride,
} from "./tiling-override.ts";

const ROOT = resolve(import.meta.dirname, "../..");

function makeLoader(): LevelLoader {
  return new LevelLoader({
    art: ART_MANIFEST,
    globalsSource: readFileSync(resolve(ROOT, "levels/upstream/globals.ld"), "utf8"),
    random: createPrng(9),
    fetchLevel: async (f) =>
      readFileSync(resolve(ROOT, "levels/upstream", f), "utf8"),
  });
}

function makeFallbackDetectorCtx(): {
  ctx: CanvasRenderingContext2D;
  fallbackLines: number;
  fills: number;
} {
  let strokeStyle = "#000";
  let fallbackLines = 0;
  let fills = 0;
  const ctx = {
    imageSmoothingEnabled: false,
    fillStyle: "#000",
    get strokeStyle() {
      return strokeStyle;
    },
    set strokeStyle(v: string) {
      strokeStyle = v;
    },
    lineWidth: 1,
    globalAlpha: 1,
    clearRect() {},
    fillRect() {
      fills++;
    },
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arcTo() {},
    arc() {},
    rect() {},
    fill() {
      fills++;
    },
    stroke() {
      if (strokeStyle === "#f5d76e") fallbackLines++;
    },
    save() {},
    restore() {},
    createRadialGradient() {
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    get fallbackLines() {
      return fallbackLines;
    },
    get fills() {
      return fills;
    },
  };
}

interface StrokedLine {
  readonly style: string;
  readonly points: readonly { x: number; y: number }[];
}

function makeStrokeRecorderCtx(): {
  ctx: CanvasRenderingContext2D;
  lines: StrokedLine[];
  fallbackLines: number;
} {
  let strokeStyle = "#000";
  let current: { x: number; y: number }[][] = [];
  let active: { x: number; y: number }[] | null = null;
  let fallbackLines = 0;
  const lines: StrokedLine[] = [];
  const ctx = {
    imageSmoothingEnabled: false,
    fillStyle: "#000",
    get strokeStyle() {
      return strokeStyle;
    },
    set strokeStyle(v: string) {
      strokeStyle = v;
    },
    lineWidth: 1,
    globalAlpha: 1,
    clearRect() {},
    fillRect() {},
    beginPath() {
      current = [];
      active = null;
    },
    closePath() {},
    moveTo(x: number, y: number) {
      active = [{ x, y }];
      current.push(active);
    },
    lineTo(x: number, y: number) {
      if (active !== null) active.push({ x, y });
    },
    arcTo() {},
    arc() {},
    rect() {},
    fill() {},
    stroke() {
      if (strokeStyle === "#f5d76e") fallbackLines++;
      for (const pts of current) {
        lines.push({ style: strokeStyle, points: pts });
      }
    },
    save() {},
    restore() {},
    createRadialGradient() {
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    lines,
    get fallbackLines() {
      return fallbackLines;
    },
  };
}

function strokeInsideCell(
  line: StrokedLine,
  origin: { x: number; y: number },
  size: number,
): boolean {
  const eps = 0.01;
  return (
    line.points.length >= 2 &&
    line.points.every(
      (pt) =>
        pt.x >= origin.x - eps &&
        pt.x <= origin.x + size + eps &&
        pt.y >= origin.y - eps &&
        pt.y <= origin.y + size + eps,
    )
  );
}

describe("8.4 tiling level overrides", () => {
  it("covers every icon index declared for kacheln4 and kacheln6", () => {
    const rect = { x: 0, y: 0, w: 32, h: 32 };
    for (const [key, entry] of Object.entries(TILING_OVERRIDES)) {
      expect(hasTilingOverride(key)).toBe(true);
      for (let pos = 0; pos < entry.iconCount; pos++) {
        const res = resolveTilingOverride(key, pos, rect);
        expect(res, `${key}:${pos}`).not.toBeNull();
        expect(res!.facets.length, `${key}:${pos}`).toBeGreaterThan(0);
      }
      expect(resolveTilingOverride(key, entry.iconCount, rect)).toBeNull();
    }
    expect(hasTilingOverride("inGruen.xpm")).toBe(false);
    expect(resolveTilingOverride("inGruen.xpm", 0, rect)).toBeNull();
  });

  it("emits strictly 2-point flush seam segments for hex-facet sub=1..5", () => {
    const rect = { x: 10, y: 20, w: 16, h: 16 };
    const quarters = [0, 2, 5, 7, 8, 10, 13, 15, -1];
    const count = TILING_OVERRIDES["mkaSechseckKacheln.xpm"]!.iconCount;
    for (let pos = 0; pos < count; pos++) {
      if (pos % 6 === 0) continue;
      for (const q of quarters) {
        const res = resolveTilingOverride("mkaSechseckKacheln.xpm", pos, rect, q);
        expect(res, `pos=${pos} q=${q}`).not.toBeNull();
        for (const line of res!.facets) {
          expect(line, `pos=${pos} q=${q}`).toHaveLength(2);
          for (const pt of line) {
            expect(pt.x).toBeGreaterThanOrEqual(rect.x);
            expect(pt.x).toBeLessThanOrEqual(rect.x + rect.w);
            expect(pt.y).toBeGreaterThanOrEqual(rect.y);
            expect(pt.y).toBeLessThanOrEqual(rect.y + rect.h);
          }
        }
      }
    }
  });

  it("isolates cross-kind strokes and emits zero 3-point chevrons in kacheln6", async () => {
    const loader = makeLoader();
    const { level } = await loader.load("kacheln6.ld", "Kacheln_Sechseck", "main", "normal");

    const kA = level.kinds.findIndex((k) => k.role === "colour");
    const kB = level.kinds.findIndex((k, i) => k.role === "colour" && i !== kA);
    expect(kA).toBeGreaterThanOrEqual(0);
    expect(kB).toBeGreaterThanOrEqual(0);

    const grid = Array.from({ length: GRY }, () =>
      Array.from({ length: GRX }, (): { kind: number; version: number } | null => null),
    );
    // Mismatched vertical pair (4,10)/(4,11) and diagonal pair (3,10)/(4,10).
    grid[10]![4] = { kind: kA, version: 0 };
    grid[11]![4] = { kind: kB, version: 0 };
    grid[10]![3] = { kind: kA, version: 0 };
    // Same-kind stack to ensure matching overlays also emit zero chevrons.
    grid[10]![6] = { kind: kA, version: 0 };
    grid[11]![6] = { kind: kA, version: 0 };
    const custom: LevelDef = { ...level, startDist: grid };
    const sim = new Simulation(custom, { seed: 4 });
    sim.step();

    // Non-vacuous: Cual must actually queue cross-cell draws onto mismatched cells.
    expect(sim.cellPicturesAt(4, 11).some((op) => op.level !== 0)).toBe(true);
    expect(sim.cellPicturesAt(4, 10).some((op) => op.level !== 0)).toBe(true);

    const size = 32;
    const frame = {
      size,
      hex: hexGeometry(level.neighbours, level.hexFlip),
      mirror: level.mirror,
    };
    const cache = getLevelRenderCache(custom);
    const entryA = cache.kinds[kA]!;
    const aStyles = new Set([entryA.colour, entryA.highlight, entryA.ink, entryA.seam]);

    const rec = makeStrokeRecorderCtx();
    render(rec.ctx, sim, size);
    expect(rec.fallbackLines).toBe(0);

    const origin411 = cellOrigin(frame, 4, 11);
    const foreignOn411 = rec.lines.filter(
      (l) => aStyles.has(l.style) && strokeInsideCell(l, origin411, size),
    );
    expect(foreignOn411).toEqual([]);

    const origin410 = cellOrigin(frame, 4, 10);
    const entryB = cache.kinds[kB]!;
    const bStyles = new Set([entryB.colour, entryB.highlight, entryB.ink, entryB.seam]);
    const foreignOn410 = rec.lines.filter(
      (l) => bStyles.has(l.style) && strokeInsideCell(l, origin410, size),
    );
    expect(foreignOn410).toEqual([]);

    // No 3-point `^` chevron polylines anywhere on the board (even same-kind stacks).
    const chevrons = rec.lines.filter((l) => l.points.length === 3);
    expect(chevrons).toEqual([]);
  });

  it("does not bleed foreign-kind tiling strokes onto neighbours in kacheln4", async () => {
    const loader = makeLoader();
    const { level } = await loader.load("kacheln4.ld", "Kacheln_Viereck", "main", "normal");

    const kA = level.kinds.findIndex((k) => k.role === "colour");
    const kB = level.kinds.findIndex((k, i) => k.role === "colour" && i !== kA);
    const grid = Array.from({ length: GRY }, () =>
      Array.from({ length: GRX }, (): { kind: number; version: number } | null => null),
    );
    grid[10]![4] = { kind: kA, version: 0 };
    grid[11]![4] = { kind: kB, version: 0 };
    const custom: LevelDef = { ...level, startDist: grid };
    const sim = new Simulation(custom, { seed: 4 });
    sim.step();

    expect(sim.cellPicturesAt(4, 11).some((op) => op.level !== 0)).toBe(true);

    const size = 32;
    const frame = {
      size,
      hex: hexGeometry(level.neighbours, level.hexFlip),
      mirror: level.mirror,
    };
    const cache = getLevelRenderCache(custom);
    const entryA = cache.kinds[kA]!;
    const aStyles = new Set([entryA.colour, entryA.highlight, entryA.ink, entryA.seam]);

    const rec = makeStrokeRecorderCtx();
    render(rec.ctx, sim, size);
    expect(rec.fallbackLines).toBe(0);

    const origin411 = cellOrigin(frame, 4, 11);
    const foreignOn411 = rec.lines.filter(
      (l) => aStyles.has(l.style) && strokeInsideCell(l, origin411, size),
    );
    expect(foreignOn411).toEqual([]);
  });

  it("gates and aligns hex-facet seams to composeHexBody when hexContacts is passed", () => {
    const noContacts: HexContacts = {
      n: false,
      ne: false,
      se: false,
      s: false,
      sw: false,
      nw: false,
    };
    const allContacts: HexContacts = {
      n: true,
      ne: true,
      se: true,
      s: true,
      sw: true,
      nw: true,
    };
    const size = 40;
    const cases: {
      sub: number;
      q: number;
      edge: keyof HexContacts;
      rect: { x: number; y: number; w: number; h: number };
      isTop?: boolean;
      isBot?: boolean;
    }[] = [
      { sub: 1, q: -1, edge: "n", rect: { x: 0, y: 0, w: size, h: size }, isTop: true },
      { sub: 1, q: 2, edge: "n", rect: { x: 0, y: 0, w: size / 2, h: size / 2 }, isTop: true },
      {
        sub: 1,
        q: 8,
        edge: "s",
        rect: { x: 0, y: size / 2, w: size / 2, h: size / 2 },
        isBot: true,
      },
      { sub: 2, q: 0, edge: "nw", rect: { x: 0, y: 0, w: size / 2, h: size / 2 }, isTop: true },
      {
        sub: 3,
        q: 7,
        edge: "ne",
        rect: { x: size / 2, y: 0, w: size / 2, h: size / 2 },
        isTop: true,
      },
      {
        sub: 4,
        q: 10,
        edge: "sw",
        rect: { x: 0, y: size / 2, w: size / 2, h: size / 2 },
        isBot: true,
      },
      {
        sub: 5,
        q: 15,
        edge: "se",
        rect: { x: size / 2, y: size / 2, w: size / 2, h: size / 2 },
        isBot: true,
      },
    ];
    for (const c of cases) {
      // Closed when target edge contact is false.
      const closed = resolveTilingOverride(
        "mkaSechseckKacheln.xpm",
        c.sub,
        c.rect,
        c.q,
        noContacts,
      );
      expect(closed, `closed sub=${c.sub} q=${c.q}`).not.toBeNull();
      expect(closed!.facets, `closed sub=${c.sub} q=${c.q}`).toEqual([]);

      // When target edge is true but vertical contact is false, diagonal slopes
      // inset to match composeHexBody (y >= 0.06*size at top, y <= 0.94*size at bottom).
      const onlyEdge: HexContacts = { ...noContacts, [c.edge]: true };
      const open = resolveTilingOverride(
        "mkaSechseckKacheln.xpm",
        c.sub,
        c.rect,
        c.q,
        onlyEdge,
      );
      expect(open!.facets.length, `open sub=${c.sub} q=${c.q}`).toBeGreaterThan(0);
      if (c.sub >= 2) {
        for (const line of open!.facets) {
          for (const pt of line) {
            if (c.isTop) {
              expect(pt.y, `top inset sub=${c.sub} q=${c.q}`).toBeGreaterThanOrEqual(
                0.06 * size - 1e-6,
              );
            }
            if (c.isBot) {
              expect(pt.y, `bot inset sub=${c.sub} q=${c.q}`).toBeLessThanOrEqual(
                0.94 * size + 1e-6,
              );
            }
          }
        }
      }

      // When all contacts are true, seams also stay within the cell rect.
      const full = resolveTilingOverride(
        "mkaSechseckKacheln.xpm",
        c.sub,
        c.rect,
        c.q,
        allContacts,
      );
      expect(full!.facets.length, `full sub=${c.sub} q=${c.q}`).toBeGreaterThan(0);
    }
  });

  it("keeps all kacheln6 cluster and stack strokes inside each cell's hex polygon", async () => {
    const loader = makeLoader();
    const { level } = await loader.load("kacheln6.ld", "Kacheln_Sechseck", "main", "normal");

    const k0 = level.kinds.findIndex((k) => k.role === "colour");
    expect(k0).toBeGreaterThanOrEqual(0);
    const grid = Array.from({ length: GRY }, () =>
      Array.from({ length: GRX }, (): { kind: number; version: number } | null => null),
    );
    // 4-tile cluster at (5,10),(5,11),(6,10),(6,11)
    grid[10]![5] = { kind: k0, version: 0 };
    grid[11]![5] = { kind: k0, version: 0 };
    grid[10]![6] = { kind: k0, version: 0 };
    grid[11]![6] = { kind: k0, version: 0 };
    // Vertical stack at (1,10)..(1,13)
    for (const y of [10, 11, 12, 13]) {
      grid[y]![1] = { kind: k0, version: 0 };
    }
    // Isolated (falling-equivalent) hex cell at (8,4)
    grid[4]![8] = { kind: k0, version: 0 };
    const custom: LevelDef = { ...level, startDist: grid };
    const sim = new Simulation(custom, { seed: 4 });
    sim.step();

    // Non-vacuous: Cual must emit cross-cell ops on both cluster and stack cells.
    expect(sim.cellPicturesAt(6, 11).some((op) => op.level !== 0)).toBe(true);
    expect(sim.cellPicturesAt(1, 11).some((op) => op.level !== 0)).toBe(true);

    const size = 40;
    const frame = {
      size,
      hex: hexGeometry(level.neighbours, level.hexFlip),
      mirror: level.mirror,
    };
    const cache = getLevelRenderCache(custom);
    const entry = cache.kinds[k0]!;
    const kindStyles = new Set([entry.colour, entry.highlight, entry.ink, entry.seam]);

    const rec = makeStrokeRecorderCtx();
    render(rec.ctx, sim, size);
    expect(rec.fallbackLines).toBe(0);

    const pointInConvexPoly = (
      pt: { x: number; y: number },
      poly: readonly { x: number; y: number }[],
      eps: number,
    ): boolean => {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i]!;
        const b = poly[(i + 1) % poly.length]!;
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const len = Math.hypot(ex, ey);
        if (len === 0) continue;
        // Clockwise polygon in screen coords (y down): interior is on the right (cross >= 0).
        const signed = (ex * (pt.y - a.y) - ey * (pt.x - a.x)) / len;
        if (signed < -eps) return false;
      }
      return true;
    };

    const occupied = [...sim.board.occupied()];
    expect(occupied.length).toBe(9);
    let checked = 0;
    for (const line of rec.lines) {
      if (!kindStyles.has(line.style)) continue;
      for (const { x, y } of occupied) {
        const origin = cellOrigin(frame, x, y);
        const midX = line.points.reduce((acc, p) => acc + p.x, 0) / line.points.length;
        const midY = line.points.reduce((acc, p) => acc + p.y, 0) / line.points.length;
        if (
          midX < origin.x ||
          midX > origin.x + size ||
          midY < origin.y ||
          midY > origin.y + size
        ) {
          continue;
        }
        const hc = hexContactsFor(sim, frame, x, y, k0);
        const poly = composeHexBody(frame, hc, origin).body.flatMap((cmd) =>
          cmd.op === "M" || cmd.op === "L" ? [{ x: cmd.x, y: cmd.y }] : [],
        );
        for (const pt of line.points) {
          expect(
            pointInConvexPoly(pt, poly, 0.5),
            `cell (${x},${y}) style=${line.style} pt=(${pt.x.toFixed(2)},${pt.y.toFixed(2)})`,
          ).toBe(true);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("renders kacheln4 and kacheln6 with zero missing-icon fallbacks", async () => {
    const loader = makeLoader();
    const levels: [string, string][] = [
      ["kacheln4.ld", "Kacheln_Viereck"],
      ["kacheln6.ld", "Kacheln_Sechseck"],
    ];
    for (const [file, id] of levels) {
      const { level } = await loader.load(file, id, "main", "normal");
      for (const kind of level.kinds) {
        for (const pic of kind.pictures) {
          expect(hasTilingOverride(pic), `${file}:${pic}`).toBe(true);
        }
      }
      const sim = new Simulation(level, { seed: 4 });
      for (let i = 0; i < 6; i++) sim.step();
      const rec = makeFallbackDetectorCtx();
      render(rec.ctx, sim, 24);
      expect(rec.fills, file).toBeGreaterThan(1);
      expect(rec.fallbackLines, `${file} unexpected fallback icon`).toBe(0);
    }
  });
});
