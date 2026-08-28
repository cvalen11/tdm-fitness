#!/bin/sh
set -e

# Run migrations first
npm run db:migrate

# Run seed data
npm run db:seed

# Start server
npm run start