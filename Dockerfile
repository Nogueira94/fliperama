FROM node:24-alpine

WORKDIR /srv/hugatto
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 HUGATTO_DATA_DIR=/data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && \
    mkdir /data && chown node:node /data
COPY tools/server.js tools/http.js tools/leaderboard.js tools/telegram*.js ./tools/
COPY public/ ./public/

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/ && wget -q -O /dev/null http://127.0.0.1:8080/api/scores || exit 1
CMD ["node", "tools/server.js"]
