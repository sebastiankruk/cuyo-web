// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import {
  GRX,
  GRY,
  NeighbourMode,
  hexGeometry,
} from "./constants.ts";
import { Blob, componentOf } from "./board.ts";
import { Simulation } from "./simulation.ts";
import { nasenkugeln } from "../level-format/fixtures.ts";
import type { LevelDef } from "../level-format/level-data.ts";

function hexLevel(hexFlip: number, cells: readonly [number, number][]): LevelDef {
  const base = nasenkugeln();
  const rows = Array.from({ length: GRY }, () =>
    Array.from({ length: GRX }, () => null as { kind: number; version: number } | null),
  );
  const colourKind = base.kinds.findIndex((k) => k.role === "colour");
  for (const [x, y] of cells) {
    rows[y]![x] = { kind: colourKind, version: 0 };
  }
  return {
    ...base,
    neighbours: NeighbourMode.Hex6,
    hexFlip,
    startDist: rows,
  };
}

describe("hexFlip connectivity parity", () => {
  it("flips diagonal adjacency between even and odd columns", () => {
    // Column 0 (even) row 10 and column 1 (odd) row 9:
    //   hexFlip=0 (odd shifted down): (0,10) touches (1,10) and (1,9) — wait, check via helper!
    const cells: [number, number][] = [
      [0, 10],
      [1, 9],
    ];
    const sim0 = new Simulation(hexLevel(0, cells), { seed: 1 });
    const sim1 = new Simulation(hexLevel(1, cells), { seed: 1 });

    const c0 = componentOf(
      sim0.board,
      NeighbourMode.Hex6,
      0,
      10,
      hexGeometry(NeighbourMode.Hex6, 0),
    );
    const c1 = componentOf(
      sim1.board,
      NeighbourMode.Hex6,
      0,
      10,
      hexGeometry(NeighbourMode.Hex6, 1),
    );

    // Opposite parity must disagree on whether (0,10) and (1,9) are hex-adjacent:
    // with hexFlip=0 (odd column shifted down), (0,10) touches (1,10)/(1,11), not (1,9);
    // with hexFlip=1 (even column shifted down), (0,10) touches (1,9)/(1,10).
    expect(c0.positions.length).not.toBe(c1.positions.length);
    expect(c0.positions.length).toBe(1);
    expect(c1.positions.length).toBe(2);
  });

  it("uses level.hexFlip inside Simulation.testExplosions", () => {
    const level0 = hexLevel(0, [
      [0, 10],
      [1, 9],
      [2, 10],
    ]);
    const level1 = { ...level0, hexFlip: 1 };
    const sim0 = new Simulation(level0, { seed: 1 });
    const sim1 = new Simulation(level1, { seed: 1 });

    sim0.testExplosions();
    sim1.testExplosions();

    const b0 = sim0.board.at(0, 10) as Blob;
    const b1 = sim1.board.at(0, 10) as Blob;
    expect(b0.chainSize).toBe(1);
    expect(b1.chainSize).toBe(3);
  });
});
