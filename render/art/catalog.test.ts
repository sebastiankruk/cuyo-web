// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Tests for task 8.5: every picture key and `artKey` referenced by every
 * Standard-track (`main`) level across all difficulties has an explicit authored
 * entry in `STANDARD_TILE_CATALOG`.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LevelLoader } from "../../engine/level-format/loader.ts";
import { createPrng } from "../../engine/prng.ts";
import { ART_MANIFEST } from "../../levels-src/generated/art-manifest.ts";
import { LEVELS } from "../../levels-src/generated/level-index.ts";
import {
  FULL_CATALOG_SIZE,
  STANDARD_CATALOG_SIZE,
  STANDARD_TILE_CATALOG,
  hasAuthoredStandardTile,
  hasAuthoredTile,
} from "./catalog.ts";

const ROOT = resolve(import.meta.dirname, "../..");

describe("8.5 Standard-track authored base-tile catalog", () => {
  it("contains explicit entries for every Standard-track picture and artKey", async () => {
    const loader = new LevelLoader({
      art: ART_MANIFEST,
      globalsSource: readFileSync(resolve(ROOT, "levels/upstream/globals.ld"), "utf8"),
      random: createPrng(1),
      fetchLevel: async (f) =>
        readFileSync(resolve(ROOT, "levels/upstream", f), "utf8"),
    });

    const missing = new Set<string>();
    let levelCount = 0;

    for (const entry of LEVELS) {
      if (!entry.tracks.has("main")) continue;
      levelCount++;
      for (const difficulty of entry.difficulties.keys()) {
        const { level } = await loader.load(
          entry.filename,
          entry.id,
          "main",
          difficulty,
        );
        for (const kind of level.kinds) {
          if (kind.artKey !== "" && !hasAuthoredStandardTile(kind.artKey)) {
            missing.add(`${entry.filename}:${kind.artKey}`);
          }
          for (const pic of kind.pictures) {
            if (!hasAuthoredStandardTile(pic)) {
              missing.add(`${entry.filename}:${pic}`);
            }
          }
        }
      }
    }

    expect(levelCount).toBe(60);
    expect(STANDARD_CATALOG_SIZE).toBeGreaterThanOrEqual(579);
    expect([...missing]).toEqual([]);
    expect(STANDARD_TILE_CATALOG["inGruen.xpm"]?.schema).toBe("schema16");
    expect(STANDARD_TILE_CATALOG["mkaViereckKacheln.xpm"]?.schema).toBe("tiling4");
    expect(STANDARD_TILE_CATALOG["mkaSechseckKacheln.xpm"]?.schema).toBe("tiling6");
  });

  it("covers all 79 levels across every track and difficulty (task 8.6)", async () => {
    const loader = new LevelLoader({
      art: ART_MANIFEST,
      globalsSource: readFileSync(resolve(ROOT, "levels/upstream/globals.ld"), "utf8"),
      random: createPrng(1),
      fetchLevel: async (f) =>
        readFileSync(resolve(ROOT, "levels/upstream", f), "utf8"),
    });

    const missing = new Set<string>();
    let variantCount = 0;

    for (const entry of LEVELS) {
      for (const [track] of entry.tracks) {
        for (const difficulty of entry.difficulties.keys()) {
          const { level } = await loader.load(
            entry.filename,
            entry.id,
            track,
            difficulty,
          );
          variantCount++;
          for (const kind of level.kinds) {
            if (kind.artKey !== "" && !hasAuthoredTile(kind.artKey)) {
              missing.add(`${entry.filename}:${kind.artKey}`);
            }
            for (const pic of kind.pictures) {
              if (!hasAuthoredTile(pic)) {
                missing.add(`${entry.filename}:${pic}`);
              }
            }
          }
        }
      }
    }

    expect(variantCount).toBe(578);
    expect(FULL_CATALOG_SIZE).toBeGreaterThanOrEqual(800);
    expect([...missing]).toEqual([]);
  }, 30_000);
});
