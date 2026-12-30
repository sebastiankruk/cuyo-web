// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Persisted user preferences (tasks 9.6, 9.7).
 *
 * Uses the same injected `KeyValueStore` pattern as `progress-storage.ts` so
 * corrupt-data recovery is unit-tested in plain Node without a browser.
 */

import { BROWSER_STORE } from "./progress-storage.ts";
import type { KeyValueStore } from "./progress-storage.ts";

export const SETTINGS_KEY = "cuyo.settings.v1";

export interface Settings {
  readonly muted: boolean;
  readonly volume: number;
  readonly reducedMotion: boolean;
  readonly portraitLock: boolean;
  readonly leftHanded: boolean;
  readonly devOverlay: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  muted: false,
  volume: 0.7,
  reducedMotion: false,
  portraitLock: false,
  leftHanded: false,
  devOverlay: true,
};

function clampVolume(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_SETTINGS.volume;
  }
  return Math.max(0, Math.min(1, value));
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** Read settings from storage, falling back safely on missing or corrupt data. */
export function readSettings(store: KeyValueStore = BROWSER_STORE): Settings {
  let raw: string | null;
  try {
    raw = store.getItem(SETTINGS_KEY);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (raw === null || raw === "") return DEFAULT_SETTINGS;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return DEFAULT_SETTINGS;
  }
  const obj = parsed as Partial<Record<keyof Settings, unknown>>;
  return {
    muted: boolOr(obj.muted, DEFAULT_SETTINGS.muted),
    volume: clampVolume(obj.volume),
    reducedMotion: boolOr(obj.reducedMotion, DEFAULT_SETTINGS.reducedMotion),
    portraitLock: boolOr(obj.portraitLock, DEFAULT_SETTINGS.portraitLock),
    leftHanded: boolOr(obj.leftHanded, DEFAULT_SETTINGS.leftHanded),
    devOverlay: boolOr(obj.devOverlay, DEFAULT_SETTINGS.devOverlay),
  };
}

/** Persist settings to storage; never throws on quota or privacy-mode errors. */
export function writeSettings(
  settings: Settings,
  store: KeyValueStore = BROWSER_STORE,
): boolean {
  const payload = {
    version: 1,
    muted: settings.muted,
    volume: clampVolume(settings.volume),
    reducedMotion: settings.reducedMotion,
    portraitLock: settings.portraitLock,
    leftHanded: settings.leftHanded,
    devOverlay: settings.devOverlay,
  };
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
