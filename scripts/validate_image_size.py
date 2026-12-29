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
"""Verify a built Docker image stays within deploy/image-size-budget.txt (in MB)."""

import argparse
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
BUDGET_FILE = REPO_ROOT / "deploy" / "image-size-budget.txt"


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("--image", required=True, help="Docker image tag to inspect")
  parser.add_argument("--budget-file", type=Path, default=BUDGET_FILE)
  args = parser.parse_args()

  budget_mb = float(args.budget_file.read_text(encoding="utf-8").strip())
  res = subprocess.run(
    ["docker", "image", "inspect", "--format={{.Size}}", args.image],
    capture_output=True,
    text=True,
    check=False,
  )
  if res.returncode != 0:
    print(f"FAIL: could not inspect image {args.image}: {res.stderr.strip()}", file=sys.stderr)
    return 1

  size_bytes = int(res.stdout.strip())
  size_mb = size_bytes / (1024 * 1024)
  if size_mb > budget_mb:
    print(
      f"FAIL: image {args.image} is {size_mb:.1f} MB (exceeds budget of {budget_mb:.1f} MB).",
      file=sys.stderr,
    )
    return 1
  print(f"OK: image {args.image} is {size_mb:.1f} MB (budget {budget_mb:.1f} MB).")
  return 0


if __name__ == "__main__":
  sys.exit(main())
