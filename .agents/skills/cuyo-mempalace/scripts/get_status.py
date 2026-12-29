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
"""Check status of MemPalace wing 'cuyo'."""

import shutil
import subprocess
import sys
from pathlib import Path

WING = "cuyo"


def find_mempalace() -> str:
  """Locate mempalace CLI."""
  venv_bin = Path.cwd() / ".venv" / "bin" / "mempalace"
  if venv_bin.exists():
    return str(venv_bin)
  system_bin = shutil.which("mempalace")
  if system_bin:
    return system_bin
  print("mempalace CLI not found (checked .venv/bin/mempalace and PATH).", file=sys.stderr)
  sys.exit(1)


def main() -> None:
  """Print MemPalace status and cuyo scope isolation summary."""
  mp = find_mempalace()
  print(f"Cuyo MemPalace Status (isolated wing: {WING})")
  subprocess.run([mp, "status"], text=True, check=False)


if __name__ == "__main__":
  main()
