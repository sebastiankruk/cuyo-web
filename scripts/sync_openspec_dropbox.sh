#!/usr/bin/env bash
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
#
# sync_openspec_dropbox.sh — Mirror repo openspec/ to Dropbox/Obsidian (.context/notes/openspec).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="${REPO_ROOT}/openspec/"
if [ -n "${CUYO_OBSIDIAN_OPENSPEC:-}" ]; then
  DST="${CUYO_OBSIDIAN_OPENSPEC}"
else
  if [ ! -d "${REPO_ROOT}/.context/notes" ]; then
    echo "Skipping OpenSpec Dropbox sync: .context/notes symlink not present."
    exit 0
  fi
  DST="${REPO_ROOT}/.context/notes/openspec/"
fi

mkdir -p "${DST}"
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete "${SRC}" "${DST}"
else
  rm -rf "${DST:?}"/*
  cp -a "${SRC}." "${DST}"
fi
echo "OK: synced openspec/ -> ${DST}"
