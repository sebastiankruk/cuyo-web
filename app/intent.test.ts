// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { Simulation } from "../engine/game-core/simulation.ts";
import { nasenkugeln } from "../engine/level-format/fixtures.ts";
import { applyIntent, intentForGesture, intentForKey } from "./intent.ts";

describe("unified intent stream (tasks 10.1–10.4, 10.8)", () => {
  it("produces identical simulation state for keyboard, gesture and button intents", () => {
    const simKey = new Simulation(nasenkugeln(), { seed: 9 });
    const simTouch = new Simulation(nasenkugeln(), { seed: 9 });

    const keyLeft = intentForKey("ArrowLeft");
    const touchLeft = intentForGesture({ kind: "move", cells: -1 });
    expect(keyLeft).toBe("left");
    expect(touchLeft).toEqual(["left"]);

    applyIntent(simKey, keyLeft!);
    for (const intent of touchLeft) applyIntent(simTouch, intent);
    expect(simKey.fall?.x).toBe(simTouch.fall?.x);

    expect(intentForKey("Escape")).toBe("pause");
    expect(intentForKey("r")).toBe("restart");
    expect(intentForKey("ArrowDown")).toBe("fastToggle");
  });

  it("engages fast drop strictly for gesture duration via setFast", () => {
    const sim = new Simulation(nasenkugeln(), { seed: 9 });
    expect(sim.fall?.fast).toBe(false);
    expect(intentForGesture({ kind: "fast" })).toEqual(["fastStart"]);
    expect(applyIntent(sim, "fastStart")).toBe(true);
    expect(sim.fall?.fast).toBe(true);
    expect(applyIntent(sim, "fastStop")).toBe(true);
    expect(sim.fall?.fast).toBe(false);

    sim.fall = null;
    expect(sim.setFast(true)).toBe(false);
  });

  it("wires pause and restart callbacks cleanly", () => {
    const sim = new Simulation(nasenkugeln(), { seed: 9 });
    let paused = 0;
    let restarted = 0;
    const target = {
      moveLeft: () => sim.moveLeft(),
      moveRight: () => sim.moveRight(),
      rotate: () => sim.rotate(),
      setFast: (f: boolean) => sim.setFast(f),
      toggleFast: () => sim.toggleFast(),
      onPause: () => {
        paused += 1;
      },
      onRestart: () => {
        restarted += 1;
      },
    };
    expect(applyIntent(target, "pause")).toBe(true);
    expect(applyIntent(target, "restart")).toBe(true);
    expect(paused).toBe(1);
    expect(restarted).toBe(1);
  });
});
