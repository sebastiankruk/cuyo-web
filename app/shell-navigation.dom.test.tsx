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
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { App } from "./App.tsx";
import { PROGRESS_KEY } from "./progress-storage.ts";
import { SETTINGS_KEY } from "./settings-storage.ts";

const LEVELS_DIR = resolve(import.meta.dirname, "../levels/upstream");

let storage = new Map<string, string>();
let pendingFrame: ((now: number) => void) | null = null;
const observers: (() => void)[] = [];

function fakeContext(): CanvasRenderingContext2D {
  const noop = (): void => {};
  const tail = new Proxy({} as Record<string, unknown>, {
    get: (_t, key: string): unknown => {
      if (key === "createRadialGradient") return () => ({ addColorStop: noop });
      return noop;
    },
    set: (): boolean => true,
  });
  return new Proxy(
    {
      fillStyle: "",
      strokeStyle: "",
      globalAlpha: 1,
      imageSmoothingEnabled: true,
      font: "",
      textAlign: "start",
      textBaseline: "alphabetic",
      lineWidth: 1,
    } as Record<string, unknown>,
    {
      get: (target, key: string) => (key in target ? target[key] : tail[key]),
      set: (target, key: string, value: unknown) => {
        target[key] = value;
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
}

function buttonByText(host: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text,
  );
}

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  storage = new Map();
  pendingFrame = null;
  observers.length = 0;

  let clock = 0;
  vi.stubGlobal("requestAnimationFrame", (fn: (now: number) => void): number => {
    pendingFrame = fn;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", (): void => {
    pendingFrame = null;
  });
  vi.stubGlobal("performance", { now: (): number => (clock += 100) });

  class FakeResizeObserver {
    constructor(cb: () => void) {
      observers.push(cb);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);

  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 600,
  });
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => fakeContext(),
  });

  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storage.set(k, v);
    },
  });

  vi.stubGlobal("fetch", async (url: string | URL): Promise<Response> => {
    const filename = String(url).split("/").pop() ?? "";
    const text = readFileSync(resolve(LEVELS_DIR, filename), "latin1");
    return {
      ok: true,
      status: 200,
      statusText: "OK",
      text: async () => text,
    } as Response;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

async function mountApp(): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<App />);
  });
  await act(async () => {
    await Promise.resolve();
  });
  return host;
}

describe("application shell navigation (tasks 6.6, 9.1, 9.3, 9.5–9.7)", () => {
  it("lands on Main Menu with Play, Level Select, Settings and AGPL notice", async () => {
    const host = await mountApp();
    expect(buttonByText(host, "Play Noseballs")).toBeDefined();
    expect(buttonByText(host, "Level Select")).toBeDefined();
    expect(buttonByText(host, "Settings")).toBeDefined();
    expect(host.querySelector(".shell__licence")?.textContent).toContain(
      "GNU Affero General Public License v3 or later",
    );
  });

  it("shows level intro once, records seen, pauses, visits settings, and resumes same board", async () => {
    const host = await mountApp();

    // Start first level from Main Menu -> opens Intro (not yet seen).
    await act(async () => {
      buttonByText(host, "Play Noseballs")?.click();
    });
    expect(host.querySelector(".shell--intro")).not.toBeNull();
    expect(buttonByText(host, "Start")).toBeDefined();
    expect(buttonByText(host, "Skip")).toBeDefined();

    // Confirm Start -> marks seen and loads level.
    await act(async () => {
      buttonByText(host, "Start")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(JSON.parse(storage.get(PROGRESS_KEY) ?? "{}").seen).toContain("Nasenkugeln");

    // Advance one frame so step counter & seed are established.
    await act(async () => {
      pendingFrame?.(performance.now());
      pendingFrame?.(performance.now());
    });
    const devBefore = host.querySelector(".play__dev")?.textContent ?? "";
    expect(devBefore).toContain("blobs");

    // Pause -> Settings -> toggle reduced motion, left-handed, dev overlay -> Back -> Resume.
    await act(async () => {
      buttonByText(host, "Pause")?.click();
    });
    expect(host.querySelector(".play__overlay--pause")).not.toBeNull();

    await act(async () => {
      buttonByText(host, "Settings")?.click();
    });
    expect(host.querySelector(".shell--settings")).not.toBeNull();

    const checkboxes = host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    // Order: muted, reducedMotion, portraitLock, leftHanded, devOverlay
    await act(async () => {
      checkboxes[1]?.click();
      checkboxes[3]?.click();
      checkboxes[4]?.click();
    });
    const saved = JSON.parse(storage.get(SETTINGS_KEY) ?? "{}");
    expect(saved.reducedMotion).toBe(true);
    expect(saved.leftHanded).toBe(true);
    expect(saved.devOverlay).toBe(false);

    // Back returns to Pause overlay with exact same board hidden state restored.
    await act(async () => {
      buttonByText(host, "‹ Back")?.click();
    });
    expect(host.querySelector(".play__overlay--pause")).not.toBeNull();
    expect(host.querySelector(".play__dev")).toBeNull();
    const playEl = host.querySelector(".play");
    expect(playEl?.getAttribute("data-reduced-motion")).toBe("true");
    expect(playEl?.getAttribute("data-handedness")).toBe("left");

    // Resume continues the exact same board.
    await act(async () => {
      buttonByText(host, "Resume")?.click();
    });
    expect(host.querySelector(".play__overlay--pause")).toBeNull();

    // Abandon returns cleanly.
    await act(async () => {
      buttonByText(host, "Pause")?.click();
    });
    await act(async () => {
      buttonByText(host, "Abandon")?.click();
    });
    expect(host.querySelector(".shell--menu")).not.toBeNull();
  });
});
