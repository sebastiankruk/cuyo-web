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
"""Synchronize runtime deployment assets from repo into a deployment directory."""

import argparse
import shutil
import sys
from pathlib import Path

SYNC_ITEMS = (
  "docker-compose.yml",
  "docker-compose.prebuilt.yml",
  "docker-compose.monitoring.yml",
  ".env.example",
  "deploy",
  "scripts/ensure_env_secrets.py",
)


def sync_deploy_dir(src: Path, dst: Path) -> None:
  dst.mkdir(parents=True, exist_ok=True)
  for rel in SYNC_ITEMS:
    s = src / rel
    d = dst / rel
    if not s.exists():
      continue
    if s.is_dir():
      if d.exists():
        shutil.rmtree(d)
      shutil.copytree(s, d)
    else:
      d.parent.mkdir(parents=True, exist_ok=True)
      shutil.copy2(s, d)
  print(f"OK: synced deployment files {src} -> {dst}")


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("src", type=Path)
  parser.add_argument("dst", type=Path)
  args = parser.parse_args()
  sync_deploy_dir(args.src.resolve(), args.dst.resolve())
  return 0


if __name__ == "__main__":
  sys.exit(main())
