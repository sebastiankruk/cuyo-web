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
import { Simulation } from "../../engine/game-core/simulation.ts";
import { LevelLoader } from "../../engine/level-format/loader.ts";
import { createPrng } from "../../engine/prng.ts";
import { ART_MANIFEST } from "../../levels-src/generated/art-manifest.ts";
import { render } from "../board.ts";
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
