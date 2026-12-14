# build จาก root ของ repo: docker build -f apps/web/Dockerfile .
FROM node:24-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter "@slotify/web..."
COPY packages/shared packages/shared
COPY apps/web apps/web
# rewrites ถูกฝังตอน build จึงต้องรู้ที่อยู่ API ตั้งแต่ตอนนี้
ARG API_URL=http://api:3001
ENV API_URL=$API_URL
RUN pnpm --filter @slotify/web build

FROM node:24-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
