// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import {
  currentScreen,
  hasPausedScreen,
  initialRouter,
  popScreen,
  pushScreen,
  replaceScreen,
  resetRouter,
} from "./router.ts";

describe("router (task 9.1)", () => {
  it("supports menu -> catalogue -> intro -> playing -> paused -> settings -> back", () => {
    let r = initialRouter();
    expect(currentScreen(r)).toBe("menu");
    expect(hasPausedScreen(r)).toBe(false);

    r = pushScreen(r, "catalogue");
    r = pushScreen(r, "intro");
    r = replaceScreen(r, "playing");
    expect(currentScreen(r)).toBe("playing");

    r = pushScreen(r, "paused");
    expect(currentScreen(r)).toBe("paused");
    expect(hasPausedScreen(r)).toBe(true);

    r = pushScreen(r, "settings");
    expect(currentScreen(r)).toBe("settings");
    expect(hasPausedScreen(r)).toBe(true);

    r = popScreen(r);
    expect(currentScreen(r)).toBe("paused");

    r = popScreen(r);
    expect(currentScreen(r)).toBe("playing");

    r = resetRouter("menu");
    expect(currentScreen(r)).toBe("menu");
    expect(hasPausedScreen(r)).toBe(false);
  });

  it("ignores duplicate consecutive pushes and popping past root", () => {
    const root = initialRouter("menu");
    expect(pushScreen(root, "menu")).toBe(root);
    expect(popScreen(root)).toBe(root);
  });
});
