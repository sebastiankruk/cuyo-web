// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import {
  VIERTEL_ALLE,
  VIERTEL_QR,
  VIERTEL_QU,
  VIERTEL_ZR,
  VIERTEL_ZU,
} from "../engine/cual-runtime/draw.ts";
import type { DrawnPicture } from "../engine/cual-runtime/draw.ts";
import {
  aggregateCellDraws,
  iconRectFor,
  resolveIconOrFallback,
} from "./draw-ops.ts";

function pic(pos: number, level: number, quarter = VIERTEL_ALLE): DrawnPicture {
  return { kind: 0, file: 0, pos, quarter, level };
}

describe("aggregateCellDraws (task 7.2)", () => {
  it("orders own-cell, then before-pass, then after-pass stably", () => {
    const ordered = aggregateCellDraws([
      pic(10, 1),
      pic(20, -1),
      pic(30, 0),
      pic(11, 1),
      pic(21, -1),
      pic(31, 0),
    ]);
    expect(ordered.map((d) => d.pos)).toEqual([30, 31, 20, 21, 10, 11]);
  });

  it("handles empty and single-entry lists without reordering", () => {
    expect(aggregateCellDraws([])).toEqual([]);
    const single = [pic(5, -1)];
    expect(aggregateCellDraws(single)).toEqual(single);
  });
});

describe("iconRectFor", () => {
  it("covers the full cell for VIERTEL_ALLE", () => {
    expect(iconRectFor(VIERTEL_ALLE, 32)).toEqual({
      source: { x: 0, y: 0, w: 32, h: 32 },
      target: { dx: 0, dy: 0 },
    });
  });

  it("offsets source and target halves independently for quarter draws", () => {
    const quarter = VIERTEL_QR | VIERTEL_ZU;
    expect(iconRectFor(quarter, 32)).toEqual({
      source: { x: 16, y: 0, w: 16, h: 16 },
      target: { dx: 0, dy: 16 },
    });
    const bottomRight = VIERTEL_QR | VIERTEL_QU | VIERTEL_ZR | VIERTEL_ZU;
    expect(iconRectFor(bottomRight, 32)).toEqual({
      source: { x: 16, y: 16, w: 16, h: 16 },
      target: { dx: 16, dy: 16 },
    });
  });
});

describe("resolveIconOrFallback (task 7.14)", () => {
  it("returns the index when in range", () => {
    expect(resolveIconOrFallback(0, 4)).toEqual({ ok: true, index: 0 });
    expect(resolveIconOrFallback(3, 4)).toEqual({ ok: true, index: 3 });
  });

  it("returns a deterministic fallback seed for out-of-range indices", () => {
    const neg = resolveIconOrFallback(-1, 4);
    const over = resolveIconOrFallback(9, 4);
    const empty = resolveIconOrFallback(0, 0);
    expect(neg.ok).toBe(false);
    expect(over.ok).toBe(false);
    expect(empty.ok).toBe(false);
    expect(resolveIconOrFallback(9, 4)).toEqual(over);
    if (!over.ok) {
      expect(over.fallbackSeed).toBeGreaterThanOrEqual(0);
      expect(over.fallbackSeed).toBeLessThan(4);
    }
  });
});
