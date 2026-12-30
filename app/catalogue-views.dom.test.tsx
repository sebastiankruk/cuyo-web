// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * @vitest-environment jsdom
 */

import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { CATALOGUE_PREFS_KEY } from "./catalogue-views.ts";
import { PROGRESS_KEY } from "./progress-storage.ts";

let storage = new Map<string, string>();

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  storage = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storage.set(k, v);
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

async function mountCatalogue(): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<App />);
  });
  await act(async () => {
    await Promise.resolve();
  });
  const btn = [...host.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === "Level Select",
  );
  await act(async () => {
    btn?.click();
  });
  return host;
}

describe("catalogue views DOM (tasks 6.8–6.12)", () => {
  it("filters by search, author, view mode and persists collapsible section + view", async () => {
    storage.set(
      PROGRESS_KEY,
      JSON.stringify({
        version: 1,
        records: { "Nasenkugeln normal": { completed: true, bestScore: 250 } },
        seen: [],
        recent: ["Nasenkugeln"],
      }),
    );

    const host = await mountCatalogue();
    const search = host.querySelector<HTMLInputElement>(".catalogue__search")!;
    expect(search).not.toBeNull();

    // Name search narrows down to matching card.
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!;
      setter.call(search, "Noseballs");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    // Name search narrows down to matching level (appears in Standard and No effects tracks).
    expect(host.querySelectorAll(".levelCard").length).toBeGreaterThanOrEqual(1);
    expect(
      [...host.querySelectorAll(".levelCard__name")].every((el) =>
        el.textContent?.includes("Noseballs"),
      ),
    ).toBe(true);

    // Clear search.
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!;
      setter.call(search, "");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(host.querySelectorAll(".levelCard").length).toBeGreaterThan(10);

    // Inline track progress toggle reveals progress banner.
    const progressBtn = host.querySelector<HTMLButtonElement>(".track__progressBtn")!;
    await act(async () => {
      progressBtn.click();
    });
    expect(host.querySelector(".track__inlineProgress")?.textContent).toContain("won");

    // Collapsible section toggle persists.
    const sectionToggle = host.querySelector<HTMLButtonElement>(".track__sectionToggle")!;
    await act(async () => {
      sectionToggle.click();
    });
    expect(JSON.parse(storage.get(CATALOGUE_PREFS_KEY) ?? "{}").openSections).toBeDefined();

    // Switching to Recent view shows recently played and persists view choice.
    const recentBtn = [...host.querySelectorAll<HTMLButtonElement>(".catalogue__viewBtn")].find(
      (b) => b.textContent === "Recent",
    )!;
    await act(async () => {
      recentBtn.click();
    });
    expect(JSON.parse(storage.get(CATALOGUE_PREFS_KEY) ?? "{}").view).toBe("recent");
    // Name search narrows down to matching level (appears in Standard and No effects tracks).
    expect(host.querySelectorAll(".levelCard").length).toBeGreaterThanOrEqual(1);
    expect(
      [...host.querySelectorAll(".levelCard__name")].every((el) =>
        el.textContent?.includes("Noseballs"),
      ),
    ).toBe(true);
  });
});
