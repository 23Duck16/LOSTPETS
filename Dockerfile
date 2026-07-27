FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S lostpets && adduser -S lostpets -G lostpets
COPY --from=build --chown=lostpets:lostpets /app/package.json /app/package-lock.json ./
COPY --from=build --chown=lostpets:lostpets /app/node_modules ./node_modules
COPY --from=build --chown=lostpets:lostpets /app/server ./server
COPY --from=build --chown=lostpets:lostpets /app/dist ./dist
USER lostpets
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:8787/api/health || exit 1
CMD ["node", "server/index.js"]
