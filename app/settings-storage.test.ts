// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  readSettings,
  writeSettings,
} from "./settings-storage.ts";
import type { KeyValueStore } from "./progress-storage.ts";

function memStore(initial?: string): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(SETTINGS_KEY, initial);
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

describe("settings-storage", () => {
  it("returns defaults when empty or corrupt", () => {
    expect(readSettings(memStore())).toEqual(DEFAULT_SETTINGS);
    expect(readSettings(memStore("{not-json"))).toEqual(DEFAULT_SETTINGS);
    expect(readSettings(memStore("[]"))).toEqual(DEFAULT_SETTINGS);
    expect(
      readSettings({
        getItem: () => {
          throw new Error("denied");
        },
        setItem: () => {
          throw new Error("denied");
        },
      }),
    ).toEqual(DEFAULT_SETTINGS);
  });

  it("round-trips valid settings and clamps volume", () => {
    const store = memStore();
    const ok = writeSettings(
      {
        muted: true,
        volume: 1.8,
        reducedMotion: true,
        portraitLock: true,
        leftHanded: true,
        devOverlay: false,
      },
      store,
    );
    expect(ok).toBe(true);
    expect(readSettings(store)).toEqual({
      muted: true,
      volume: 1,
      reducedMotion: true,
      portraitLock: true,
      leftHanded: true,
      devOverlay: false,
    });
  });

  it("swallows write failures and returns false", () => {
    const ok = writeSettings(DEFAULT_SETTINGS, {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota exceeded");
      },
    });
    expect(ok).toBe(false);
  });
});
