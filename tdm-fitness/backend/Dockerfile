# --- Stage 1: build the frontend ---
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
# npm ci (not install) installs exactly what's in package-lock.json - no
# version resolution, no surprises if this gets built on a different
# machine than the one the lockfile was generated on.
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: build the backend ---
FROM node:20-alpine AS backend-build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build
# tsc only compiles .ts files - the raw .sql migration files need to be
# copied into dist manually so the compiled migrate.js can find them.
RUN cp -r src/db/migrations dist/db/migrations

# --- Stage 3: final lightweight runtime image ---
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=backend-build /app/backend/package*.json ./
RUN npm ci --omit=dev

COPY --from=backend-build /app/backend/dist ./dist
COPY --from=frontend-build /app/frontend/dist ./public
COPY backend/docker-entrypoint.sh ./
# Strip Windows CRLF line endings (git autocrlf on Windows checkouts adds
# them), otherwise the kernel can't find "/bin/sh\r" and the container
# fails with "exec ./docker-entrypoint.sh: no such file or directory".
RUN sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh

# Run as the non-root "node" user baked into the base image, rather than
# root. Nothing in this container needs root - it only reads its own
# files and talks to Postgres over the network - so there's no reason to
# run with more privilege than that.
USER node

EXPOSE 4000
ENTRYPOINT ["./docker-entrypoint.sh"]
