// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Procedural Web Audio sound engine (task 10.11).
 *
 * Zero binary audio assets (AGPL-clean): synthesizes short oscillator/gain
 * envelopes directly in Web Audio. Context creation and resume are deferred
 * strictly until `unlock()` is invoked from the first user gesture, so no
 * sound or AudioContext activity happens beforehand.
 */

export type SoundEffect =
  | "move"
  | "rotate"
  | "land"
  | "explode"
  | "win"
  | "lose"
  | "sample";

export interface OscillatorLike {
  type: OscillatorType;
  frequency: {
    setValueAtTime(value: number, time: number): void;
    exponentialRampToValueAtTime(value: number, time: number): void;
  };
  connect(target: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface GainLike {
  gain: {
    setValueAtTime(value: number, time: number): void;
    exponentialRampToValueAtTime(value: number, time: number): void;
  };
  connect(target: unknown): void;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: unknown;
  resume(): Promise<void> | void;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
}

function defaultContextFactory(): AudioContextLike | null {
  const Ctor =
    (globalThis as { AudioContext?: new () => AudioContextLike }).AudioContext ??
    (globalThis as { webkitAudioContext?: new () => AudioContextLike })
      .webkitAudioContext;
  if (typeof Ctor !== "function") return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

interface ToneSpec {
  readonly type: OscillatorType;
  readonly startHz: number;
  readonly endHz: number;
  readonly durationS: number;
  readonly gain: number;
}

function toneFor(effect: SoundEffect, chain = 0): ToneSpec {
  switch (effect) {
    case "move":
      return { type: "triangle", startHz: 240, endHz: 280, durationS: 0.04, gain: 0.14 };
    case "rotate":
      return { type: "sine", startHz: 380, endHz: 520, durationS: 0.06, gain: 0.18 };
    case "land":
      return { type: "triangle", startHz: 150, endHz: 90, durationS: 0.08, gain: 0.2 };
    case "explode": {
      const pitch = 220 * Math.pow(1.18, Math.min(8, Math.max(0, chain)));
      return { type: "sawtooth", startHz: pitch, endHz: pitch * 0.45, durationS: 0.18, gain: 0.22 };
    }
    case "win":
      return { type: "triangle", startHz: 440, endHz: 880, durationS: 0.35, gain: 0.24 };
    case "lose":
      return { type: "sawtooth", startHz: 240, endHz: 110, durationS: 0.38, gain: 0.2 };
    case "sample":
      return { type: "sine", startHz: 330, endHz: 440, durationS: 0.07, gain: 0.15 };
  }
}

export class SoundEngine {
  private readonly factory: () => AudioContextLike | null;
  private ctx: AudioContextLike | null = null;
  private unlocked = false;
  private muted = false;
  private volume = 0.7;

  constructor(factory: () => AudioContextLike | null = defaultContextFactory) {
    this.factory = factory;
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get currentVolume(): number {
    return this.volume;
  }

  /** Unlock and resume Web Audio strictly in response to a user gesture. */
  unlock(): boolean {
    if (this.unlocked) {
      if (this.ctx !== null && this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return this.ctx !== null;
    }
    const created = this.factory();
    if (created === null) return false;
    this.ctx = created;
    this.unlocked = true;
    if (created.state === "suspended") {
      void created.resume();
    }
    return true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  /**
   * Play a synthesized SFX. Returns true if audio was scheduled, false when
   * silent (before first gesture, muted, volume 0, or unsupported).
   */
  play(effect: SoundEffect, chain = 0): boolean {
    if (!this.unlocked || this.ctx === null || this.muted || this.volume <= 0) {
      return false;
    }
    const spec = toneFor(effect, chain);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.startHz, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, spec.endHz),
      now + spec.durationS,
    );
    const peak = Math.max(0.0001, spec.gain * this.volume);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + spec.durationS);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + spec.durationS);
    return true;
  }
}
