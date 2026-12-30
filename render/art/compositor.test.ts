// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Tests for tasks 8.2 (square schema compositors: `schema16`, `schema5`, `schema4`,
 * `schemaDiag16`, `schemaDiag2` verified against `hormone`, `elemente`, `maennchen`)
 * and 8.3 (hex schema compositors: `schemaHex4`, `schemaHex8` verified against
 * `unmoeglich`).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { NO_HEX } from "../../engine/game-core/constants.ts";
import { Simulation } from "../../engine/game-core/simulation.ts";
import { hormone } from "../../engine/level-format/fixtures.ts";
import { LevelLoader } from "../../engine/level-format/loader.ts";
import { createPrng } from "../../engine/prng.ts";
import { ART_MANIFEST } from "../../levels-src/generated/art-manifest.ts";
import { render } from "../board.ts";
import type { BoardFrame } from "../geometry.ts";
import {
  HEX_SUB_QUARTERS,
  Q_BL,
  Q_BR,
  Q_TL,
  Q_TR,
  SQUARE_QUARTERS,
  composeHexBody,
  composeQuarterVariant,
  composeSquareBody,
  decodeSchema16,
  decodeSchema4,
  decodeSchema5,
  decodeSchemaDiag16,
  decodeSchemaDiag2,
  decodeSchemaHex4,
  decodeSchemaHex8,
  verifySchemaCompleteness,
} from "./compositor.ts";
import type { BaseTileSpec } from "./base-tile.ts";

const ROOT = resolve(import.meta.dirname, "../..");

function makeLoader(): LevelLoader {
  return new LevelLoader({
    art: ART_MANIFEST,
    globalsSource: readFileSync(resolve(ROOT, "levels/upstream/globals.ld"), "utf8"),
    random: createPrng(7),
    fetchLevel: async (f) =>
      readFileSync(resolve(ROOT, "levels/upstream", f), "utf8"),
  });
}

function makeStubCtx(): { ctx: CanvasRenderingContext2D; fills: number; strokes: number } {
  let fills = 0;
  let strokes = 0;
  const ctx = {
    imageSmoothingEnabled: false,
    fillStyle: "#000",
    strokeStyle: "#000",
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
      strokes++;
    },
    save() {},
    restore() {},
    createRadialGradient() {
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    get fills() {
      return fills;
    },
    get strokes() {
      return strokes;
    },
  };
}

const SAMPLE_SPEC: BaseTileSpec = {
  silhouette: "rounded-square",
  motif: "ring",
  material: "gloss",
  schema: "schema16",
  theme: "geometric",
};

describe("8.2 square schema compositors", () => {
  it("transcribes globals.ld schema tables completely", () => {
    expect(verifySchemaCompleteness("schema16")).toEqual({ expected: 16, decoded: 16 });
    expect(verifySchemaCompleteness("schema5")).toEqual({ expected: 20, decoded: 20 });
    expect(verifySchemaCompleteness("schema4")).toEqual({ expected: 16, decoded: 16 });
    expect(verifySchemaCompleteness("schemaDiag16")).toEqual({ expected: 64, decoded: 64 });
    expect(verifySchemaCompleteness("schemaDiag2")).toEqual({ expected: 8, decoded: 8 });
  });

  it("matches exact schema16 bit assignments from globals.ld:49-69", () => {
    expect(decodeSchema16(0)).toEqual({ up: false, right: false, down: false, left: false });
    expect(decodeSchema16(1)).toEqual({ up: false, right: true, down: false, left: false });
    expect(decodeSchema16(10)).toEqual({ up: true, right: true, down: true, left: true });
    expect(decodeSchema16(15)).toEqual({ up: true, right: false, down: false, left: true });
    expect(decodeSchema16(16)).toBeNull();
  });

  it("rejects out-of-range indices on schema4/5/Diag16/Diag2", () => {
    expect(decodeSchema5(5, Q_TL).valid).toBe(false);
    expect(decodeSchema4(4, Q_TR).valid).toBe(false);
    expect(decodeSchemaDiag16(16, Q_BL).valid).toBe(false);
    expect(decodeSchemaDiag2(2, Q_BR).valid).toBe(false);
    expect(decodeSchemaDiag2(1, Q_TL).diag).toBe(true);
    expect(decodeSchemaDiag2(0, Q_TL).diag).toBe(false);
  });

  it("emits seamless flush edges and countable seams for connected tiles", () => {
    const f: BoardFrame = { size: 32, hex: NO_HEX, mirror: false };
    const connected = composeSquareBody(
      SAMPLE_SPEC,
      f,
      { up: true, right: true, down: false, left: false, nw: true },
      { x: 32, y: 32 },
    );
    expect(connected.seams.length).toBe(3); // up + right + nw diagonal tick
    expect(connected.body[0]?.op).toBe("M");
    expect(connected.body[connected.body.length - 1]?.op).toBe("Z");
  });

  it("composes quarter variants for all square schemas", () => {
    const rect = { x: 0, y: 0, w: 16, h: 16 };
    for (const q of SQUARE_QUARTERS) {
      for (let pos = 0; pos < 4; pos++) {
        const mask = decodeSchema4(pos, q);
        const lines = composeQuarterVariant("schema4", pos, q, rect);
        expect(lines.length > 0, `schema4 q=${q} pos=${pos}`).toBe(
          mask.edgeA || mask.edgeB || mask.diag,
        );
      }
      for (let pos = 0; pos < 5; pos++) {
        const mask = decodeSchema5(pos, q);
        const lines = composeQuarterVariant("schema5", pos, q, rect);
        expect(lines.length > 0, `schema5 q=${q} pos=${pos}`).toBe(
          mask.edgeA || mask.edgeB || mask.diag,
        );
      }
      expect(composeQuarterVariant("schemaDiag2", 1, q, rect).length).toBe(1);
    }
  });

  it("renders hormone, elemente, maennchen, slime, schach and maze cleanly", async () => {
    const loader = makeLoader();
    // `hormone.ld` and `elemente.ld` declare picture-less shorthand kinds that
    // upstream pins as throwing on Cual `step()` (see corpus-run.test.ts); verify
    // their initial start board renders cleanly, and step the `hormone()` fixture.
    for (const [file, id] of [
      ["hormone.ld", "Hormone"],
      ["elemente.ld", "Elemente"],
    ] as const) {
      const { level } = await loader.load(file, id, "main", "normal");
      const sim = new Simulation(level, { seed: 3 });
      const stub = makeStubCtx();
      render(stub.ctx, sim, 24);
      expect(stub.fills, file).toBeGreaterThan(1);
    }
    const hormFixture = new Simulation(hormone(), { seed: 3 });
    for (let i = 0; i < 6; i++) hormFixture.step();
    const hormStub = makeStubCtx();
    render(hormStub.ctx, hormFixture, 24);
    expect(hormStub.fills, "hormone fixture").toBeGreaterThan(1);
    expect(hormStub.strokes, "hormone fixture").toBeGreaterThan(0);

    const playable: [string, string][] = [
      ["maennchen.ld", "Maennchen"],
      ["slime.ld", "Slime"],
      ["schach.ld", "Schach"],
      ["maze.ld", "Labyrinth"],
    ];
    for (const [file, id] of playable) {
      const { level } = await loader.load(file, id, "main", "normal");
      const sim = new Simulation(level, { seed: 3 });
      for (let i = 0; i < 6; i++) sim.step();
      const stub = makeStubCtx();
      render(stub.ctx, sim, 24);
      expect(stub.fills, file).toBeGreaterThan(1);
      expect(stub.strokes, file).toBeGreaterThan(0);
    }
  });
});

describe("8.3 hex schema compositors", () => {
  it("transcribes schemaHex4 and schemaHex8 across all 8 hex sub-quarters", () => {
    expect(verifySchemaCompleteness("schemaHex4")).toEqual({ expected: 32, decoded: 32 });
    expect(verifySchemaCompleteness("schemaHex8")).toEqual({ expected: 64, decoded: 64 });
    expect(HEX_SUB_QUARTERS).toHaveLength(8);
    expect(decodeSchemaHex4(4, 0).valid).toBe(false);
    expect(decodeSchemaHex8(8, 0).valid).toBe(false);
    expect(decodeSchemaHex8(7, 15)).toEqual({
      valid: true,
      edgeA: true,
      edgeB: true,
      diag: true,
    });
  });

  it("builds a 6-edge hexagon with seams for every active hex neighbour", () => {
    const f: BoardFrame = {
      size: 32,
      hex: { enabled: true, flip: 0 },
      mirror: false,
    };
    const hex = composeHexBody(
      f,
      { n: true, ne: true, se: false, s: true, sw: false, nw: true },
      { x: 32, y: 16 },
    );
    // M + 5 L + Z = 7 commands
    expect(hex.body).toHaveLength(7);
    expect(hex.seams).toHaveLength(4);
  });

  it("renders unmoeglich.ld cleanly with hex compositor", async () => {
    const loader = makeLoader();
    const { level } = await loader.load("unmoeglich.ld", "Unmoeglich", "main", "normal");
    const sim = new Simulation(level, { seed: 5 });
    for (let i = 0; i < 6; i++) sim.step();
    const stub = makeStubCtx();
    render(stub.ctx, sim, 24);
    expect(stub.fills).toBeGreaterThan(1);
    expect(stub.strokes).toBeGreaterThan(0);
  });
});
