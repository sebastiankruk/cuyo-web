#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Validate release invariants across `package.json`, `CHANGELOG.md`, and git state.
 *
 * Usage:
 *   node scripts/validate-release.mjs [--require-release-branch] [--require-clean] [--root <dir>]
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const EXPECTED_LICENSE = "AGPL-3.0-or-later";

function parseArgs(argv) {
  let root = DEFAULT_ROOT;
  let requireBranch = false;
  let requireClean = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--require-release-branch") requireBranch = true;
    else if (arg === "--require-clean") requireClean = true;
    else if (arg === "--root" && argv[i + 1]) root = resolve(argv[++i]);
    else if (arg.startsWith("--root=")) root = resolve(arg.slice("--root=".length));
  }
  return { root, requireBranch, requireClean };
}

function sectionBody(markdown, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const heading = new RegExp(`^## \\[${escaped}\\][^\\n]*$`, "m");
  const at = heading.exec(markdown);
  if (!at) return null;
  const rest = markdown.slice(at.index + at[0].length);
  const next = /^## /m.exec(rest);
  return (next ? rest.slice(0, next.index) : rest).trim();
}

const { root, requireBranch, requireClean } = parseArgs(process.argv.slice(2));
const problems = [];

const pkgPath = resolve(root, "package.json");
const changelogPath = resolve(root, "CHANGELOG.md");

if (!existsSync(pkgPath)) {
  problems.push("missing package.json");
}
if (!existsSync(changelogPath)) {
  problems.push("missing CHANGELOG.md");
}

let version = "";
if (problems.length === 0) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  if (typeof pkg.version !== "string" || !SEMVER_RE.test(pkg.version)) {
    problems.push(`package.json version is not MAJOR.MINOR.PATCH: ${JSON.stringify(pkg.version)}`);
  } else {
    version = pkg.version;
  }
  if (pkg.license !== EXPECTED_LICENSE) {
    problems.push(
      `package.json license is ${JSON.stringify(pkg.license)}, expected ${EXPECTED_LICENSE}`,
    );
  }
  const changelog = readFileSync(changelogPath, "utf8");
  if (version) {
    const body = sectionBody(changelog, version);
    if (body === null) {
      problems.push(`CHANGELOG.md has no section for [${version}]`);
    } else if (body === "") {
      problems.push(`CHANGELOG.md section [${version}] is empty`);
    }
  }
}

if (requireBranch && version) {
  const branch = execFileSync("git", ["branch", "--show-current"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  const expected = `release/${version}`;
  if (branch !== expected) {
    problems.push(`current branch is "${branch}", expected "${expected}"`);
  }
}

if (requireClean) {
  const status = execFileSync("git", ["status", "--porcelain"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  if (status !== "") {
    problems.push("git working tree is dirty");
  }
}

if (problems.length > 0) {
  process.stderr.write(`validate-release: ${problems.length} problem(s):\n`);
  for (const p of problems) process.stderr.write(`  - ${p}\n`);
  process.exit(1);
}

process.stdout.write(`validate-release: OK (${version}, ${EXPECTED_LICENSE})\n`);
