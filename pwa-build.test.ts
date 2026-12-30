// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildServiceWorker } from "./scripts/build-sw.mjs";

describe("service worker precache generator (tasks 11.2, 11.3)", () => {
  it("computes deterministic hash, updates when an asset changes, and includes shell + levels", () => {
    const dir = mkdtempSync(join(tmpdir(), "cuyo-sw-"));
    try {
      mkdirSync(join(dir, "fonts"), { recursive: true });
      mkdirSync(join(dir, "levels"), { recursive: true });
      writeFileSync(join(dir, "index.html"), "<!doctype html><title>Cuyo</title>");
      writeFileSync(join(dir, "manifest.webmanifest"), '{"name":"Cuyo"}');
      writeFileSync(join(dir, "fonts", "DejaVuSans.ttf"), "font-bytes");
      writeFileSync(join(dir, "levels", "globals.ld"), "globals");
      writeFileSync(join(dir, "levels", "nasenkugeln.ld"), "nasen");
      writeFileSync(join(dir, "bundle.js.map"), "ignored-map");

      const first = buildServiceWorker(dir, { write: true });
      const second = buildServiceWorker(dir, { write: false });
      expect(first.cacheName).toBe(second.cacheName);
      expect(first.urls).toContain("/");
      expect(first.urls).toContain("/index.html");
      expect(first.urls).toContain("/manifest.webmanifest");
      expect(first.urls).toContain("/fonts/DejaVuSans.ttf");
      expect(first.urls).toContain("/levels/globals.ld");
      expect(first.urls).toContain("/levels/nasenkugeln.ld");
      expect(first.urls).not.toContain("/sw.js");
      expect(first.urls).not.toContain("/bundle.js.map");
      expect(first.source).toContain("self.skipWaiting()");
      expect(first.source).toContain("self.clients.claim()");

      writeFileSync(join(dir, "index.html"), "<!doctype html><title>Cuyo v2</title>");
      const changed = buildServiceWorker(dir, { write: false });
      expect(changed.cacheName).not.toBe(first.cacheName);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
