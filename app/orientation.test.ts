// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { syncPortraitLock } from "./orientation.ts";

describe("orientation portrait lock (task 10.9)", () => {
  it("locks and unlocks when supported", async () => {
    const calls: string[] = [];
    const screenObj = {
      orientation: {
        lock: async (mode: "portrait") => {
          calls.push(`lock:${mode}`);
        },
        unlock: () => {
          calls.push("unlock");
        },
      },
    };
    expect(await syncPortraitLock(true, screenObj)).toEqual({ status: "locked" });
    expect(await syncPortraitLock(false, screenObj)).toEqual({ status: "unlocked" });
    expect(calls).toEqual(["lock:portrait", "unlock"]);
  });

  it("degrades gracefully when unsupported or rejected", async () => {
    expect(await syncPortraitLock(true, {})).toEqual({ status: "unsupported" });
    expect(
      await syncPortraitLock(true, {
        orientation: {
          lock: async () => {
            throw new Error("not allowed");
          },
        },
      }),
    ).toEqual({ status: "rejected" });
  });
});
