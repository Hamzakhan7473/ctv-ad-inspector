FROM node:22-alpine AS deps
WORKDIR /app
COPY api/package.json api/package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY api/package.json api/package-lock.json api/tsconfig.json ./
COPY api/src ./src
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV MIGRATIONS_DIR=/app/migrations
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY db/migrations ./migrations
EXPOSE 4000
USER node
CMD ["node", "dist/index.js"]
