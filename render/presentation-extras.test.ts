// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Tests for cached render palettes, next-piece preview, blinking message wipe,
 * board-scaled typography, chase-border artwork offset, image smoothing off,
 * and frame-time budget (tasks 7.1, 7.3, 7.5, 7.9, 7.11, 7.13, 12.5).
 */

import { describe, expect, it } from "vitest";
import { GRIC, GRX, GRY, NO_HEX } from "../engine/game-core/constants.ts";
import { Simulation } from "../engine/game-core/simulation.ts";
import { hormone, nasenkugeln } from "../engine/level-format/fixtures.ts";
import type { LevelDef } from "../engine/level-format/level-data.ts";
import { render } from "./board.ts";
import { getLevelRenderCache, kindRenderEntry } from "./cache.ts";
import { borderArtworkBand } from "./geometry.ts";
import {
  MESSAGE_DURATION_MS,
  NO_MESSAGE,
  advanceMessageWipe,
  drawBlinkingMessage,
  messageVisibility,
} from "./message.ts";
import { describeNextPiece, renderNextPiece } from "./preview.ts";
import { BOARD_FONT_FAMILY, MIN_LEGIBLE_FONT_PX, boardFontPx } from "./text.ts";

interface StubLog {
  smoothing: boolean[];
  fills: { x: number; y: number; w: number; h: number; style: string }[];
  texts: { text: string; x: number; y: number; font: string }[];
  alpha: number[];
}

function makeCtx(): { ctx: CanvasRenderingContext2D; log: StubLog } {
  const log: StubLog = { smoothing: [], fills: [], texts: [], alpha: [] };
  let smoothing = true;
  let fillStyle = "#000";
  let alpha = 1;
  let font = "";
  const ctx = {
    get imageSmoothingEnabled() {
      return smoothing;
    },
    set imageSmoothingEnabled(v: boolean) {
      smoothing = v;
      log.smoothing.push(v);
    },
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(v: string) {
      fillStyle = v;
    },
    strokeStyle: "#000",
    lineWidth: 1,
    get globalAlpha() {
      return alpha;
    },
    set globalAlpha(v: number) {
      alpha = v;
      log.alpha.push(v);
    },
    get font() {
      return font;
    },
    set font(v: string) {
      font = v;
    },
    textAlign: "start",
    textBaseline: "alphabetic",
    clearRect() {},
    fillRect(x: number, y: number, w: number, h: number) {
      log.fills.push({ x, y, w, h, style: fillStyle });
    },
    fillText(text: string, x: number, y: number) {
      log.texts.push({ text, x, y, font });
    },
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arcTo() {},
    arc() {},
    rect() {},
    fill() {},
    stroke() {},
    save() {},
    restore() {},
    setTransform() {},
    createRadialGradient() {
      return { addColorStop() {} };
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, log };
}

describe("7.3 per-level render cache", () => {
  it("reuses the exact same cache object for repeated lookups of a LevelDef", () => {
    const level = nasenkugeln();
    const first = getLevelRenderCache(level);
    const second = getLevelRenderCache(level);
    expect(second).toBe(first);
    expect(kindRenderEntry(first, 999)).toBe(first.fallback);
  });

  it("builds separate caches for distinct LevelDef instances", () => {
    const a = getLevelRenderCache(nasenkugeln());
    const b = getLevelRenderCache(hormone());
    expect(a).not.toBe(b);
  });
});

describe("7.9 next-piece preview", () => {
  it("matches sim.next and marks every blob informational: true", () => {
    const sim = new Simulation(nasenkugeln(), { seed: 42 });
    const next = sim.next;
    expect(next).not.toBeNull();
    const specs = describeNextPiece(sim);
    expect(specs.length).toBe(next!.orientation === "single" ? 1 : 2);
    expect(specs[0]!.kind).toBe(next!.blobs[0].kind);
    expect(specs[0]!.informational).toBe(true);
    if (next!.orientation !== "single") {
      expect(specs[1]!.kind).toBe(next!.blobs[1].kind);
      expect(specs[1]!.informational).toBe(true);
    }
  });

  it("renders both preview blobs via the shared board draw path", () => {
    const sim = new Simulation(nasenkugeln(), { seed: 42 });
    const { ctx, log } = makeCtx();
    renderNextPiece(ctx, sim, 20);
    expect(log.smoothing).toContain(false);
    // Background fill is 40x20.
    expect(log.fills[0]).toEqual({
      x: 0,
      y: 0,
      w: 40,
      h: 20,
      style: sim.level.colours.background,
    });
  });
});

describe("7.11 blinking message wipe", () => {
  it("reveals, holds, hides and expires back to NO_MESSAGE", () => {
    let state = advanceMessageWipe(NO_MESSAGE, "Bonus!", 100);
    expect(state.text).toBe("Bonus!");
    const early = messageVisibility(state);
    expect(early.revealFraction).toBeLessThan(1);
    expect(early.alpha).toBeGreaterThan(0);

    state = advanceMessageWipe(state, "Bonus!", 1000);
    const mid = messageVisibility(state);
    expect(mid.revealFraction).toBe(1);
    expect(mid.alpha).toBeGreaterThan(0);

    state = advanceMessageWipe(state, "Bonus!", MESSAGE_DURATION_MS);
    expect(state).toBe(NO_MESSAGE);
    expect(messageVisibility(state).alpha).toBe(0);
  });

  it("keeps steady visibility under reducedMotion until duration elapses", () => {
    const state = advanceMessageWipe(NO_MESSAGE, "Chain!", 50);
    const vis = messageVisibility(state, true);
    expect(vis).toEqual({ alpha: 1, revealFraction: 1 });
    const { ctx, log } = makeCtx();
    drawBlinkingMessage(ctx, state, 320, 640, 32, "#ffffff", true);
    expect(log.texts.length).toBe(1);
    expect(log.texts[0]!.text).toBe("Chain!");
    expect(log.texts[0]!.font).toContain(BOARD_FONT_FAMILY);
  });
});

describe("7.13 board-scaled typography", () => {
  it("scales with cellSize and respects MIN_LEGIBLE_FONT_PX", () => {
    expect(boardFontPx(10, 0.5)).toBe(MIN_LEGIBLE_FONT_PX);
    expect(boardFontPx(40, 0.5)).toBe(20);
    expect(boardFontPx(60, 0.5)).toBe(30);
    expect(boardFontPx(0, 0.5)).toBe(MIN_LEGIBLE_FONT_PX);
  });
});

describe("7.5 chase-border artwork band", () => {
  it("offsets decorative trim by topOverlap and bounds travel by topStop", () => {
    const frame = { size: 32, hex: NO_HEX, mirror: false };
    const atZero = borderArtworkBand(frame, 0, 8, 64);
    expect(atZero.y).toBe(0);
    expect(atZero.h).toBe(8);

    const mid = borderArtworkBand(frame, 5, 8, 64);
    expect(mid.y).toBe(5 * 32);

    const clamped = borderArtworkBand(frame, 30, 8, 64);
    expect(clamped.y).toBe(GRY * 32 - 64);

    const mirrored = borderArtworkBand({ ...frame, mirror: true }, 5, 8, 64);
    expect(mirrored.y).toBe(GRY * 32 - 5 * 32 - 8);
  });

  it("draws top artwork trim when a level declares topPic/topOverlap", () => {
    const level: LevelDef = {
      ...nasenkugeln(),
      topPic: "trim.xpm",
      topOverlap: 8,
    };
    const sim = new Simulation(level, { seed: 1 });
    sim.borderPx = 2 * GRIC;
    const { ctx, log } = makeCtx();
    render(ctx, sim, 32);
    // Should include background + border band + artwork trim.
    const trim = log.fills.find((f) => f.w === GRX * 32 && f.h === 8 && f.y === 64);
    expect(trim).toBeDefined();
  });
});

describe("7.1 & 12.5 image smoothing disabled and frame-time budget", () => {
  it("disables image smoothing and renders a full exploding board under 16 ms", () => {
    const base = nasenkugeln();
    const level: LevelDef = {
      ...base,
      startDist: Array.from({ length: GRY }, (_, y) =>
        Array.from({ length: GRX }, (_, x) => ({
          kind: (x + y) % 4 + 1,
          version: 0,
        })),
      ),
    };
    const sim = new Simulation(level, { seed: 7 });
    // Trigger active explosion state on several cells.
    for (let x = 0; x < 6; x++) {
      const blob = sim.board.at(x, GRY - 1);
      if (blob !== null) blob.exploding = 3;
    }

    const { ctx, log } = makeCtx();
    // Warm up cache once before timing frames.
    render(ctx, sim, 32);
    expect(log.smoothing[0]).toBe(false);

    const frames = 20;
    const start = performance.now();
    for (let i = 0; i < frames; i++) {
      render(ctx, sim, 32, {
        message: i < 10 ? advanceMessageWipe(NO_MESSAGE, "Test", 200) : NO_MESSAGE,
      });
    }
    const avgMs = (performance.now() - start) / frames;
    expect(avgMs).toBeLessThan(16);
  });
});
