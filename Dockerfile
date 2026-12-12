# syntax=docker/dockerfile:1

# Сборка. Контекст — корень репозитория: Astro читает статьи из ../docs.
FROM node:24-alpine AS build

WORKDIR /app/site

COPY site/package.json site/package-lock.json ./
# postinstall патчит node_modules, поэтому скрипт нужен до npm ci.
COPY site/scripts/patch-shiki-singleton.mjs ./scripts/
RUN npm ci

COPY site/ ./
COPY docs/ /app/docs/

RUN npm run build

# Node-рантайм: статика и on-demand страницы отдаёт standalone-сервер Astro.
FROM node:24-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080

COPY --from=build /app/site/dist ./dist
COPY --from=build /app/site/node_modules ./node_modules
COPY --from=build /app/site/package.json ./package.json
COPY --from=build /app/site/drizzle ./drizzle
COPY --from=build /app/site/scripts/db-migrate.mjs ./scripts/db-migrate.mjs

EXPOSE 8080

CMD ["node", "./dist/server/entry.mjs"]
