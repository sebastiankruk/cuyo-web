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
# Validate deploy/nginx.conf using a real nginx -t inside nginx-unprivileged.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NGINX_CONF="${1:-${REPO_ROOT}/deploy/nginx.conf}"
NGINX_IMAGE="${CUYO_NGINX_IMAGE:-nginxinc/nginx-unprivileged:1.27-alpine}"

if ! command -v docker >/dev/null 2>&1; then
  echo "FAIL: docker is required to validate ${NGINX_CONF}" >&2
  exit 1
fi

docker run --rm \
  --user root \
  -v "${NGINX_CONF}:/etc/nginx/conf.d/default.conf:ro" \
  "${NGINX_IMAGE}" \
  sh -c 'mkdir -p /var/log/cuyo && chown 101:101 /var/log/cuyo && nginx -t'
