#!/bin/sh
set -e

echo "Applying database migrations..."
node dist/db/migrate.js

echo "Seeding exercise library (skips rows that already exist)..."
node dist/db/seed.js

echo "Starting server..."
exec node dist/index.js
