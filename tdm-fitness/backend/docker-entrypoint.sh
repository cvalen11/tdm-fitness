#!/bin/sh
set -e

echo "Applying database migrations..."
node dist/db/migrate.js

echo "Starting server..."
exec node dist/index.js
