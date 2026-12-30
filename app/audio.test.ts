// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { SoundEngine } from "./audio.ts";
import type { AudioContextLike } from "./audio.ts";

function fakeAudio() {
  let created = 0;
  let resumed = 0;
  const starts: number[] = [];
  const freqs: number[] = [];
  const factory = (): AudioContextLike => {
    created += 1;
    return {
      currentTime: 0,
      state: "suspended",
      destination: {},
      resume: () => {
        resumed += 1;
      },
      createOscillator: () => ({
        type: "sine",
        frequency: {
          setValueAtTime: (v) => {
            freqs.push(v);
          },
          exponentialRampToValueAtTime: () => {},
        },
        connect: () => {},
        start: (t = 0) => {
          starts.push(t);
        },
        stop: () => {},
      }),
      createGain: () => ({
        gain: {
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
        connect: () => {},
      }),
    };
  };
  return {
    factory,
    get created() {
      return created;
    },
    get resumed() {
      return resumed;
    },
    starts,
    freqs,
  };
}

describe("SoundEngine (task 10.11)", () => {
  it("stays silent and does not construct AudioContext before first gesture", () => {
    const mock = fakeAudio();
    const audio = new SoundEngine(mock.factory);
    expect(audio.isUnlocked).toBe(false);
    expect(audio.play("move")).toBe(false);
    expect(mock.created).toBe(0);
    expect(mock.starts.length).toBe(0);

    // Unlock on first user gesture.
    expect(audio.unlock()).toBe(true);
    expect(mock.created).toBe(1);
    expect(mock.resumed).toBe(1);
    expect(audio.play("move")).toBe(true);
    expect(mock.starts.length).toBe(1);
  });

  it("honours mute, volume and chain pitch-up on explosions", () => {
    const mock = fakeAudio();
    const audio = new SoundEngine(mock.factory);
    audio.unlock();

    audio.setMuted(true);
    expect(audio.play("rotate")).toBe(false);
    audio.setMuted(false);

    audio.setVolume(0);
    expect(audio.play("land")).toBe(false);
    audio.setVolume(0.8);

    expect(audio.play("explode", 0)).toBe(true);
    expect(audio.play("explode", 2)).toBe(true);
    expect(mock.freqs[1]!).toBeGreaterThan(mock.freqs[0]!);
    expect(audio.play("win")).toBe(true);
    expect(audio.play("lose")).toBe(true);
    expect(audio.play("sample")).toBe(true);
  });
});
