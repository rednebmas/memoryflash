#!/bin/bash
# Read-only summary of one user's practice from prod: days practiced and per-deck speed trends.
# Usage: practice-stats.sh <email> [--days 14] [--weeks 8]
exec "$(dirname "$0")/prod-ts.sh" src/scripts/practiceStats/practiceStats.ts "$@"
