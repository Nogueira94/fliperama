FROM node:24-alpine

WORKDIR /srv/fliperama
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 FLIPERAMA_DATA_DIR=/data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && \
    mkdir /data && chown node:node /data
COPY server/ ./server/
COPY games/ ./games/
COPY tools/telegram-webhook.js ./tools/

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server/server.js"]
