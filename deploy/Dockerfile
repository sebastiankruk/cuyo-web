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

FROM node:22-alpine AS builder
RUN apk add --no-cache bash

WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG APP_VERSION=0.3.0
ARG VITE_OTEL_ENABLED=false
ENV VITE_OTEL_ENABLED=${VITE_OTEL_ENABLED}

RUN bash scripts/copy-level-data.sh \
  && npm run build \
  && bash scripts/check-no-upstream-art.sh

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

ARG APP_VERSION=0.3.0
LABEL org.opencontainers.image.title="cuyo-web" \
      org.opencontainers.image.description="Browser reimplementation of Cuyo falling-blob puzzle game" \
      org.opencontainers.image.source="https://github.com/sebastiankruk/cuyo-web" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later" \
      org.opencontainers.image.version="${APP_VERSION}"

USER root
RUN mkdir -p /var/log/cuyo && chown -R 101:101 /var/log/cuyo

COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=101:101 /src/dist /usr/share/nginx/html

USER 101
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
