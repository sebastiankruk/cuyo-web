// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import {
  createInstallController,
  isNativeCapacitor,
  registerPwa,
} from "./pwa.ts";
import type { ServiceWorkerContainerLike } from "./pwa.ts";

describe("PWA helpers (tasks 11.1–11.3)", () => {
  it("skips service worker registration inside native Capacitor", async () => {
    expect(isNativeCapacitor({})).toBe(false);
    expect(
      isNativeCapacitor({ Capacitor: { isNativePlatform: () => true } }),
    ).toBe(true);
    let registered = 0;
    const sw: ServiceWorkerContainerLike = {
      controller: null,
      register: async () => {
        registered += 1;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    expect(await registerPwa({ native: true, serviceWorker: sw })).toBe(false);
    expect(registered).toBe(0);
  });

  it("registers /sw.js and triggers onUpdateReady only when replacing a controller", async () => {
    const listeners = new Map<string, () => void>();
    const registered: string[] = [];
    let updates = 0;
    const sw: ServiceWorkerContainerLike = {
      controller: {},
      register: async (url) => {
        registered.push(url);
      },
      addEventListener: (type, fn) => {
        listeners.set(type, fn);
      },
      removeEventListener: (type) => {
        listeners.delete(type);
      },
    };
    expect(
      await registerPwa({
        native: false,
        serviceWorker: sw,
        onUpdateReady: () => {
          updates += 1;
        },
      }),
    ).toBe(true);
    expect(registered).toEqual(["/sw.js"]);
    listeners.get("controllerchange")?.();
    listeners.get("controllerchange")?.();
    expect(updates).toBe(1);
  });

  it("captures beforeinstallprompt and clears after prompt/appinstalled", async () => {
    const listeners = new Map<string, (e: Event) => void>();
    const changes: boolean[] = [];
    const target = {
      addEventListener: (type: string, fn: (e: Event) => void) => {
        listeners.set(type, fn);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    };
    const ctrl = createInstallController((v) => changes.push(v), target);
    expect(ctrl.canInstall).toBe(false);
    expect(await ctrl.promptInstall()).toBe("unavailable");

    let prevented = false;
    const fakeEvent = {
      preventDefault: () => {
        prevented = true;
      },
      prompt: async () => {},
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    } as unknown as Event;
    listeners.get("beforeinstallprompt")?.(fakeEvent);
    expect(prevented).toBe(true);
    expect(ctrl.canInstall).toBe(true);
    expect(await ctrl.promptInstall()).toBe("accepted");
    expect(ctrl.canInstall).toBe(false);
    expect(changes).toEqual([true, false]);
    ctrl.dispose();
  });
});
