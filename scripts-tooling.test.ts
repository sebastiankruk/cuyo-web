// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname);
const created: string[] = [];

afterAll(() => {
  for (const dir of created) rmSync(dir, { recursive: true, force: true });
});

function makeTemp(prefix: string): string {
  const dir = mkdtempSync(resolve(tmpdir(), prefix));
  created.push(dir);
  return dir;
}

describe("knowledge and agent tooling scripts", () => {
  it("verifies all canonical agent symlinks resolve to .agents/", () => {
    const out = execFileSync("python3", ["scripts/check_symlinks.py"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(out).toContain("OK: 8 agent symlinks resolve");
  });

  it("mirrors openspec/ into CUYO_OBSIDIAN_OPENSPEC", () => {
    const dst = makeTemp("cuyo-openspec-sync-");
    const out = execFileSync("bash", ["scripts/sync_openspec_dropbox.sh"], {
      cwd: ROOT,
      env: { ...process.env, CUYO_OBSIDIAN_OPENSPEC: dst },
      encoding: "utf8",
    });
    expect(out).toContain("OK: synced openspec/");
    expect(existsSync(resolve(dst, "config.yaml"))).toBe(true);
    expect(existsSync(resolve(dst, "changes/ops-quality-parity/proposal.md"))).toBe(true);
  });

  it("generates a MemPalace scope manifest strictly pinned to wing cuyo", () => {
    const out = execFileSync(
      "python3",
      [".agents/skills/cuyo-mempalace/scripts/scan_scope.py", "--json"],
      { cwd: ROOT, encoding: "utf8" },
    );
    const manifest = JSON.parse(out) as {
      wing: string;
      project_scopes: { path: string; files: string[] }[];
    };
    expect(manifest.wing).toBe("cuyo");
    const allFiles = manifest.project_scopes.flatMap((s) => s.files);
    expect(allFiles.some((f) => f.includes("upstream-cuyo"))).toBe(false);
    expect(allFiles.some((f) => f.startsWith("levels/upstream/"))).toBe(false);
    expect(allFiles.some((f) => f.startsWith("engine/"))).toBe(true);
  });

  it("supports --dry-run and rejects sensitive targets in run_mine.py", () => {
    const dryOut = execFileSync(
      "python3",
      [".agents/skills/cuyo-mempalace/scripts/run_mine.py", "--dry-run"],
      { cwd: ROOT, encoding: "utf8" },
    );
    expect(dryOut).toContain("--wing cuyo");
    expect(dryOut).toContain("dry_run=True");

    const dir = makeTemp("cuyo-secret-target-");
    const envFile = resolve(dir, ".env");
    writeFileSync(envFile, "EXAMPLE=1\n");
    let failed = false;
    try {
      execFileSync(
        "python3",
        [".agents/skills/cuyo-mempalace/scripts/run_mine.py", envFile, "--dry-run"],
        { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      );
    } catch (error) {
      failed = (error as { status?: number }).status === 2;
    }
    expect(failed, "run_mine.py must refuse sensitive targets with exit 2").toBe(true);
  });

  it("keeps .cuyo-mempalace-scope.json pinned to wing cuyo", () => {
    const cfg = JSON.parse(readFileSync(resolve(ROOT, ".cuyo-mempalace-scope.json"), "utf8")) as {
      wing: string;
    };
    expect(cfg.wing).toBe("cuyo");
  });
});
