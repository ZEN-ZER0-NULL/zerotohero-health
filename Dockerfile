# Zero to Hero Health: Web-App bauen und zusammen mit PocketBase ausliefern.

# --- Web-App ------------------------------------------------------------------
FROM node:22-alpine AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
# Module werden beim Bauen eingebunden und geprüft (Entscheidung 2)
COPY modules/ /app/modules/
COPY backend/ /app/backend/
COPY scripts/ /app/scripts/
# Katalog-Datei aus den mitgelieferten BLS-Daten und optionalen Dateien des Betreibers (katalog/);
# der Server übernimmt sie beim Start
COPY katalog/ /app/katalog/
RUN npm run build \
 && node /app/scripts/server-dirs.mjs /app/server \
 && node /app/modules/ernaehrung/scripts/katalog-datei.mjs /app/server/hooks/ernaehrung/katalog.json /app/modules/ernaehrung/data /app/katalog

# --- Server -------------------------------------------------------------------
FROM alpine:3.21

ARG PB_VERSION=0.40.6
ARG TARGETARCH=amd64

# tzdata: Erinnerungen kommen zur Ortszeit der Person (Entscheidung 39)
RUN apk add --no-cache ca-certificates tzdata unzip wget \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -O /tmp/pb.zip \
 && unzip -q /tmp/pb.zip pocketbase -d /usr/local/bin \
 && rm /tmp/pb.zip \
 && apk del unzip \
 && adduser -D -H -u 10001 zth \
 && mkdir -p /pb/pb_data && chown zth /pb/pb_data

WORKDIR /pb
# Kern und Server-Teile der Module, zusammengestellt von scripts/server-dirs.mjs
COPY --from=web /app/server/migrations ./pb_migrations
COPY --from=web /app/server/hooks ./pb_hooks
COPY --from=web /app/web/dist ./pb_public

USER zth
EXPOSE 8090
VOLUME /pb/pb_data

HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8090/api/health >/dev/null || exit 1

CMD ["pocketbase", "serve", "--automigrate=false", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", "--migrationsDir=/pb/pb_migrations", "--hooksDir=/pb/pb_hooks", "--publicDir=/pb/pb_public"]
