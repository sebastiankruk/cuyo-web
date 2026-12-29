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
"""Scan cuyo-web for credentials using pinned gitleaks, failing closed."""

import argparse
import re
import shutil
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
PINNED_VERSION = "8.30.1"
VERSION_PATTERN = re.compile(r"(\d+\.\d+\.\d+)")
INSTALL_HINT = (
  "gitleaks is one static binary with no runtime dependencies:\n"
  "    https://github.com/gitleaks/gitleaks/releases/tag/v{PIN}\n"
  "  Install gitleaks_{PIN}_linux_x64.tar.gz (or darwin_arm64) onto PATH."
)


class ScannerMissing(Exception):
  """Raised when gitleaks is absent from PATH."""


def find_scanner() -> str:
  path = shutil.which("gitleaks")
  if path is None:
    raise ScannerMissing(INSTALL_HINT.format(PIN=PINNED_VERSION))
  return path


def scanner_version(executable: str) -> str:
  try:
    result = subprocess.run(
      [executable, "version"], capture_output=True, text=True, timeout=30, check=False
    )
  except (subprocess.SubprocessError, OSError):
    return ""
  match = VERSION_PATTERN.search(result.stdout + result.stderr)
  return match.group(1) if match else ""


def run_gitleaks(executable: str, cwd: Path, *arguments: str) -> tuple[int, str]:
  result = subprocess.run(
    [executable, *arguments], cwd=cwd, capture_output=True, text=True, check=False
  )
  return result.returncode, (result.stdout + result.stderr)


def summarise(output: str) -> list[str]:
  return [
    line.strip()
    for line in output.splitlines()
    if "Finding:" in line or "leaks found:" in line or "Secret:" in line
  ]


def scan(executable: str, cwd: Path, label: str, arguments: list[str]) -> bool:
  status, output = run_gitleaks(executable, cwd, *arguments)
  for line in summarise(output):
    print(f"  {line}", file=sys.stderr)
  if status == 0:
    print(f"OK: {label}: no credential found.")
    return True
  print(f"FAIL: {label}: gitleaks reported findings (exit {status}).", file=sys.stderr)
  return False


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("--tree", action="store_true", help="scan only the working tree")
  parser.add_argument("--history", action="store_true", help="scan only the full history")
  parser.add_argument("--target", type=Path, default=REPO_ROOT, help="directory to scan")
  args = parser.parse_args()

  both = not args.tree and not args.history
  do_history = both or args.history
  do_tree = both or args.tree
  target = args.target.resolve()

  try:
    executable = find_scanner()
  except ScannerMissing as missing:
    print("FAIL: the secret scan did not run (failing closed).", file=sys.stderr)
    print(f"  {missing}", file=sys.stderr)
    return 2

  found = scanner_version(executable)
  if found != PINNED_VERSION:
    print("FAIL: gitleaks version mismatch (failing closed).", file=sys.stderr)
    print(f"  pinned: {PINNED_VERSION}   found: {found or 'unreadable'}", file=sys.stderr)
    return 2

  print(f"gitleaks {found}")
  clean = True
  if do_history:
    clean &= scan(executable, target, "full history", ["git", "--redact", "--no-banner"])
  if do_tree:
    clean &= scan(executable, target, "working tree", ["dir", ".", "--redact", "--no-banner"])

  if clean:
    print("OK: the secret scan is green.")
    return 0
  return 1


if __name__ == "__main__":
  sys.exit(main())
