// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { Simulation } from "../engine/game-core/simulation.ts";
import { nasenkugeln } from "../engine/level-format/fixtures.ts";
import { GameLoop } from "./game-loop.ts";
import { GameStore } from "./game-store.ts";

describe("GameStore (task 9.2)", () => {
  it("throttles HUD notifications while simulation runs and emits on phase change", () => {
    const sim = new Simulation(nasenkugeln(), { seed: 1 });
    const loop = new GameLoop(sim);
    const store = new GameStore(sim, loop, 100);
    let notifications = 0;
    const unsub = store.subscribe(() => {
      notifications += 1;
    });

    expect(store.listenerCount).toBe(1);
    expect(store.publish(0)).toBe(true);
    expect(notifications).toBe(1);

    // Frequent steps within 100ms do not trigger subscriber notifications.
    sim.score = 10;
    expect(store.publish(16)).toBe(false);
    expect(store.publish(32)).toBe(false);
    expect(store.publish(80)).toBe(false);
    expect(notifications).toBe(1);

    // Crossing interval emits once with latest state.
    expect(store.publish(100)).toBe(true);
    expect(notifications).toBe(2);
    expect(store.getSnapshot().score).toBe(10);
    expect(store.getSnapshot().blobCount).toBeGreaterThan(0);

    // Phase change emits immediately even inside the throttle window.
    sim.phase = "won";
    expect(store.publish(110)).toBe(true);
    expect(notifications).toBe(3);
    expect(store.getSnapshot().phase).toBe("won");

    unsub();
    expect(store.listenerCount).toBe(0);
  });
});
