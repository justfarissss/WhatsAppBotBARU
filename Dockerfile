# syntax=docker/dockerfile:1
# Image untuk server Ubuntu (Docker). Sudah berisi ffmpeg dan yt-dlp.
FROM node:24-bookworm-slim

ENV NODE_ENV=production \
    TZ=Asia/Jakarta

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt/lists,sharing=locked \
    apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg ca-certificates curl iputils-ping procps util-linux \
 && curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux -o /usr/local/bin/yt-dlp \
 && chmod a+rx /usr/local/bin/yt-dlp

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .
RUN mkdir -p /app/auth /app/data

# Sesi WhatsApp (auth) dan database lokal (data) disimpan di volume agar tidak hilang saat container dibuat ulang.
VOLUME ["/app/auth", "/app/data"]

CMD ["node", "."]
