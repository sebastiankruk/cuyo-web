// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * External store bridging `Simulation` + `GameLoop` to React (task 9.2).
 *
 * Compatible with `useSyncExternalStore`: exposes `subscribe` and
 * `getSnapshot`. HUD notifications are throttled to `hudIntervalMs` so React
 * does not re-render on every simulation step.
 */

import type { Phase, Simulation } from "../engine/game-core/simulation.ts";
import type { GameLoop } from "./game-loop.ts";

export interface HudSnapshot {
  readonly score: number;
  readonly scoreBeforeBonus: number;
  readonly timeBonusPoints: number;
  readonly greys: number;
  readonly goals: number;
  readonly blobCount: number;
  readonly phase: Phase;
  readonly frameMs: number;
  readonly steps: number;
  readonly failure: string | null;
}

export const DEFAULT_HUD_INTERVAL_MS = 100;

function countBlobs(sim: Simulation): number {
  let count = 0;
  for (const cell of sim.board.cells) {
    if (cell !== null) count += 1;
  }
  return count;
}

export function snapshotFrom(sim: Simulation, loop: GameLoop): HudSnapshot {
  return {
    score: sim.score,
    scoreBeforeBonus: sim.scoreBeforeBonus,
    timeBonusPoints: sim.timeBonusPoints,
    greys: sim.greyCount,
    goals: sim.goalCount,
    blobCount: countBlobs(sim),
    phase: sim.phase,
    frameMs: loop.frameMs,
    steps: loop.steps,
    failure: loop.failure,
  };
}

export class GameStore {
  readonly sim: Simulation;
  readonly loop: GameLoop;
  private readonly hudIntervalMs: number;
  private readonly listeners = new Set<() => void>();
  private snapshot: HudSnapshot;
  private lastEmitAt = -Infinity;
  private lastPhase: Phase;

  constructor(
    sim: Simulation,
    loop: GameLoop,
    hudIntervalMs = DEFAULT_HUD_INTERVAL_MS,
  ) {
    this.sim = sim;
    this.loop = loop;
    this.hudIntervalMs = hudIntervalMs;
    this.snapshot = snapshotFrom(sim, loop);
    this.lastPhase = sim.phase;
  }

  /** Subscribe for React's `useSyncExternalStore`. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Current immutable snapshot for React's `useSyncExternalStore`. */
  getSnapshot = (): HudSnapshot => this.snapshot;

  /**
   * Consider emitting a new snapshot at `nowMs`. Emits immediately on phase
   * transition (so win/loss overlays never lag), otherwise at most once per
   * `hudIntervalMs`.
   */
  publish(nowMs: number, force = false): boolean {
    const phaseChanged = this.sim.phase !== this.lastPhase;
    if (!force && !phaseChanged && nowMs - this.lastEmitAt < this.hudIntervalMs) {
      return false;
    }
    this.lastEmitAt = nowMs;
    this.lastPhase = this.sim.phase;
    this.snapshot = snapshotFrom(this.sim, this.loop);
    for (const listener of this.listeners) listener();
    return true;
  }

  /** Number of currently subscribed listeners. */
  get listenerCount(): number {
    return this.listeners.size;
  }
}
