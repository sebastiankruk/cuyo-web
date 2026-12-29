#!/usr/bin/env python3
# Copyright (C) 2026 Sebastian Ryszard Kruk (dev@kruk.me)
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published
# by the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.
"""Verify all agent-tool symlinks resolve and no duplicated skill copies exist."""

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

REQUIRED_SYMLINKS = (
  (".agent", ".agents"),
  (".opencode/skills", "../.agents/skills"),
  (".opencode/commands", "../.agents/workflows"),
  (".opencode/agents", "../.agents/workflows"),
  (".github/copilot.md", "../.agents/rules/cuyo-standards.md"),
  (".github/skills", "../.agents/skills"),
  (".gemini/skills", "../.agents/skills"),
  (".claude/skills", "../.agents/skills"),
)


def main() -> int:
  problems: list[str] = []
  for rel, expected_target in REQUIRED_SYMLINKS:
    p = REPO_ROOT / rel
    if not p.is_symlink():
      problems.append(f"{rel}: expected relative symlink to {expected_target}, found non-symlink")
      continue
    actual = str(p.readlink())
    if actual != expected_target:
      problems.append(f"{rel}: symlink points to {actual}, expected {expected_target}")
    if not p.exists():
      problems.append(f"{rel}: dangling symlink (target {actual} does not exist)")

  if problems:
    print(f"FAIL: {len(problems)} symlink problem(s):", file=sys.stderr)
    for prob in problems:
      print(f"  {prob}", file=sys.stderr)
    return 1

  print(f"OK: {len(REQUIRED_SYMLINKS)} agent symlinks resolve to canonical .agents/ targets.")
  return 0


if __name__ == "__main__":
  sys.exit(main())
