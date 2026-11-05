# The app image. Build:  docker build -t bahamberim .
# NEXT_PUBLIC_TILE_URL is baked into the browser code, so it is a build argument.

FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN --mount=type=cache,id=bahamberim-npm,target=/root/.npm,sharing=locked npm ci

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_TILE_URL
ENV NEXT_PUBLIC_TILE_URL=$NEXT_PUBLIC_TILE_URL
ARG NEXT_PUBLIC_MAP_PROVIDER
ARG NEXT_PUBLIC_NESHAN_MAP_KEY
ENV NEXT_PUBLIC_MAP_PROVIDER=$NEXT_PUBLIC_MAP_PROVIDER
ENV NEXT_PUBLIC_NESHAN_MAP_KEY=$NEXT_PUBLIC_NESHAN_MAP_KEY
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_OUTPUT=standalone
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-slim AS run
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# database migrations are applied by the app when it starts
COPY --from=build /app/drizzle ./drizzle
# Only runtime cache data is writable; application files stay root-owned.
RUN install -d -o node -g node -m 0755 /app/.next/cache
USER node
EXPOSE 3000
CMD ["node", "server.js"]
