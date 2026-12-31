// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { resolveAllowedHosts, resolveGateOnProgress } from "./vite.config.ts";

describe("vite config helpers", () => {
  it("defaults GATE_ON_PROGRESS to false on local dev server and true otherwise", () => {
    expect(resolveGateOnProgress(true, {})).toBe(false);
    expect(resolveGateOnProgress(false, {})).toBe(true);
  });

  it("honours explicit CUYO_GATE_ON_PROGRESS overrides", () => {
    expect(resolveGateOnProgress(true, { CUYO_GATE_ON_PROGRESS: "true" })).toBe(true);
    expect(resolveGateOnProgress(true, { CUYO_GATE_ON_PROGRESS: "1" })).toBe(true);
    expect(resolveGateOnProgress(false, { CUYO_GATE_ON_PROGRESS: "false" })).toBe(false);
    expect(resolveGateOnProgress(false, { CUYO_GATE_ON_PROGRESS: "0" })).toBe(false);
  });

  it("parses CUYO_ALLOWED_HOSTS with no hardcoded personal domain default", () => {
    expect(resolveAllowedHosts({})).toEqual([]);
    expect(resolveAllowedHosts({ CUYO_ALLOWED_HOSTS: "  " })).toEqual([]);
    expect(
      resolveAllowedHosts({
        CUYO_ALLOWED_HOSTS: "dev.example.com, preview.example.com , ",
      }),
    ).toEqual(["dev.example.com", "preview.example.com"]);
  });
});
