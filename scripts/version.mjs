#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
// Licensed under the GNU Affero General Public License, version 3 or later.
// See LICENSING.md for the notices this project owes, and ATTRIBUTION.md for what it is
// a port of.

/**
 * Print or bump the canonical project version across `package.json`,
 * `package-lock.json`, and `CHANGELOG.md`.
 *
 * Usage:
 *   node scripts/version.mjs [--root <dir>]
 *   node scripts/version.mjs bump <patch|minor|major|X.Y.Z> [--dry-run] [--root <dir>]
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

function fail(message) {
  process.stderr.write(`version: ${message}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  let root = DEFAULT_ROOT;
  let dryRun = false;
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--root" && argv[i + 1]) {
      root = resolve(argv[++i]);
    } else if (arg.startsWith("--root=")) {
      root = resolve(arg.slice("--root=".length));
    } else {
      positional.push(arg);
    }
  }
  return { root, dryRun, positional };
}

function nextVersion(current, spec) {
  const m = SEMVER_RE.exec(current);
  if (!m) fail(`current package.json version is not MAJOR.MINOR.PATCH: ${current}`);
  const [major, minor, patch] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (spec === "patch") return `${major}.${minor}.${patch + 1}`;
  if (spec === "minor") return `${major}.${minor + 1}.0`;
  if (spec === "major") return `${major + 1}.0.0`;
  if (SEMVER_RE.test(spec)) return spec;
  fail(`invalid bump target "${spec}". Expected patch, minor, major, or X.Y.Z.`);
  return current;
}

function updateChangelog(text, current, target, date) {
  const headingRe = /^## \[Unreleased\][^\n]*$/m;
  const match = headingRe.exec(text);
  if (!match) fail("CHANGELOG.md has no `## [Unreleased]` heading.");
  const afterHeading = text.slice(match.index + match[0].length);
  const nextSection = /^## /m.exec(afterHeading);
  const body = (nextSection ? afterHeading.slice(0, nextSection.index) : afterHeading).trim();
  if (body === "") {
    fail("CHANGELOG.md `## [Unreleased]` section is empty; refusing to cut an empty release.");
  }

  let updated =
    text.slice(0, match.index) +
    `## [Unreleased]\n\n## [${target}] - ${date}` +
    afterHeading;

  const unreleasedLinkRe = /^\[Unreleased\]: (https:\/\/github\.com\/[^/]+\/[^/]+\/compare\/)v[^.]+\.\d+\.\d+\.\.\.HEAD$/m;
  const linkMatch = unreleasedLinkRe.exec(updated);
  if (linkMatch) {
    const base = linkMatch[1];
    updated = updated.replace(
      unreleasedLinkRe,
      `[Unreleased]: ${base}v${target}...HEAD\n[${target}]: ${base}v${current}...v${target}`,
    );
  }
  return updated;
}

const { root, dryRun, positional } = parseArgs(process.argv.slice(2));
const pkgPath = resolve(root, "package.json");
const lockPath = resolve(root, "package-lock.json");
const changelogPath = resolve(root, "CHANGELOG.md");

const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const current = pkg.version;
if (typeof current !== "string" || !SEMVER_RE.test(current)) {
  fail(`invalid package.json version: ${JSON.stringify(current)}`);
}

if (positional.length === 0) {
  process.stdout.write(`${current}\n`);
  process.exit(0);
}

if (positional[0] !== "bump" || !positional[1]) {
  fail("usage: node scripts/version.mjs [bump <patch|minor|major|X.Y.Z> [--dry-run]] [--root <dir>]");
}

const target = nextVersion(current, positional[1]);
const today = process.env["CUYO_RELEASE_DATE"] ?? new Date().toISOString().slice(0, 10);
const changelog = readFileSync(changelogPath, "utf8");
const updatedChangelog = updateChangelog(changelog, current, target, today);

pkg.version = target;
const updatedPkg = `${JSON.stringify(pkg, null, 2)}\n`;

let updatedLock = null;
if (existsSync(lockPath)) {
  const lock = JSON.parse(readFileSync(lockPath, "utf8"));
  lock.version = target;
  if (lock.packages && lock.packages[""]) {
    lock.packages[""].version = target;
  }
  updatedLock = `${JSON.stringify(lock, null, 2)}\n`;
}

if (dryRun) {
  process.stdout.write(`dry-run: ${current} -> ${target} (${today})\n`);
  process.exit(0);
}

writeFileSync(pkgPath, updatedPkg);
if (updatedLock !== null) writeFileSync(lockPath, updatedLock);
writeFileSync(changelogPath, updatedChangelog);
process.stdout.write(`bumped version: ${current} -> ${target} (${today})\n`);
