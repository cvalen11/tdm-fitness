#!/bin/sh
set -e

# Skip migrations - database already has schema
# Run seed data
npm run db:seed

# Start server
npm run start