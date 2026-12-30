// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Tests for `scripts/ingest-brand-icon.mjs` (pure PNG decode/resize/encode and
 * multi-target PWA + Android mipmap output).
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  decodePng,
  encodePng,
  ingestBrandIcon,
  resizeRgba,
} from "./scripts/ingest-brand-icon.mjs";

function makeTestIcon(size: number): Buffer {
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      rgba[i] = 90;
      rgba[i + 1] = 200;
      rgba[i + 2] = 250;
      rgba[i + 3] = 255;
    }
  }
  return encodePng(size, size, rgba);
}

describe("ingest-brand-icon", () => {
  it("decodes, resizes with maskable safe zone, and writes PWA + Android icons", () => {
    const dir = mkdtempSync(join(tmpdir(), "cuyo-icon-"));
    try {
      const src = join(dir, "src.png");
      const iconsDir = join(dir, "icons");
      const androidResDir = join(dir, "res");
      writeFileSync(src, makeTestIcon(64));

      const written = ingestBrandIcon(src, { iconsDir, androidResDir });
      // 4 PWA icons (no Android res dir existed yet, so only PWA icons written).
      expect(written).toHaveLength(4);

      const i192 = decodePng(readFileSync(join(iconsDir, "icon-192.png")));
      expect(i192.width).toBe(192);
      expect(i192.height).toBe(192);

      const maskable = decodePng(readFileSync(join(iconsDir, "icon-maskable-512.png")));
      expect(maskable.width).toBe(512);
      // Outer corner pixel must be safe-zone matte #10131a.
      expect([maskable.data[0], maskable.data[1], maskable.data[2]]).toEqual([16, 19, 26]);
      // Center pixel must match input cyan #5ac8fa.
      const mid = (256 * 512 + 256) * 4;
      expect([maskable.data[mid], maskable.data[mid + 1], maskable.data[mid + 2]]).toEqual([
        90, 200, 250,
      ]);

      // Resize sanity check.
      const small = resizeRgba(decodePng(makeTestIcon(16)), 8, 1);
      expect(small.length).toBe(8 * 8 * 4);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
