# syntax=docker/dockerfile:1
# Waarom: één image voor Thuis en Partner (amd64 en arm64).
# Bouwen vanuit de hoofdmap van de repo:
#   docker build -f deploy/Dockerfile -t waarom-server:dev .
# Basisimage op de index-digest (multi-arch: amd64 en arm64/v8); de tag blijft leesbaar, de digest wint.
# Bijwerken: docs/release-checklist.md ("Basisimages bijwerken").
ARG NODE_IMAGE=node:24-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8

# --- 1. Bouwen (webapp en server) ---
FROM ${NODE_IMAGE} AS bouw
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false
WORKDIR /bron
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --ignore-scripts
COPY tsconfig.base.json ./
COPY server server
COPY web web
# De web-build leest vaste crisis- en hulplijnteksten uit prompts/vast en de privacyteksten uit
# docs/ (?raw). Bewaakt door server/test/docker-bouwstage.test.ts.
COPY prompts prompts
COPY docs/privacy-kind.md docs/privacyverklaring-thuis.md docs/
COPY docs/partner/privacyverklaring.md docs/partner/
RUN npm run build --workspace web && npm run build --workspace server

# --- 2. Alleen productie-afhankelijkheden ---
FROM ${NODE_IMAGE} AS afhankelijkheden
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --omit=dev --ignore-scripts --workspace server --include-workspace-root=false

# --- 3. Stem: Piper (rhasspy/piper 2023.11.14-2, MIT) en de Nederlandse stemmen (zie deploy/piper/README.md), met vaste checksums ---
# Variant: de MIT-binary, niet de GPL-opvolger (beslissingen V7). Stemmen: rhasspy/piper-voices v1.0.0.
FROM ${NODE_IMAGE} AS stem
COPY deploy/piper/haal.mjs /haal.mjs
RUN node /haal.mjs /opt/piper \
 && tar -xzf /opt/piper/piper.tar.gz -C /opt/piper && rm /opt/piper/piper.tar.gz \
 && test -x /opt/piper/piper/piper && chmod -R a+rX /opt/piper

# --- 4. Draaien ---
FROM ${NODE_IMAGE}
LABEL org.opencontainers.image.title="Waarom" \
      org.opencontainers.image.description="Veilige AI-vragen voor kinderen via het eigen account van de ouder" \
      org.opencontainers.image.licenses="EUPL-1.2"
# Geen WAAROM_MODUS als standaard: zonder modus start de server niet (fail-closed).
ENV NODE_ENV=production \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    WAAROM_DATA_MAP=/data \
    WAAROM_WEB_MAP=/app/web/dist \
    WAAROM_POORT=8080 \
    WAAROM_PIPER_MAP=/opt/piper
WORKDIR /app
COPY --from=afhankelijkheden /app/node_modules node_modules
COPY server/package.json server/
COPY server/migraties server/migraties
COPY --from=bouw /bron/server/dist server/dist
COPY --from=bouw /bron/web/dist web/dist
COPY prompts prompts
COPY LICENSE ./
COPY --from=stem /opt/piper /opt/piper
COPY deploy/piper/README.md /opt/piper/README.md
RUN mkdir -p /data && chown node:node /data && chmod 700 /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.WAAROM_POORT||8080)+'/api/gezondheid').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server/dist/index.js"]
