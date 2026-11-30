#!/bin/bash
# Read-only listing of one user's lesson results from prod: every pass MIDI Trainer recorded and the time spent,
# lesson by lesson and section by section.
# Usage: lesson-results.sh <email> [--since YYYY-MM-DD]
exec "$(dirname "$0")/prod-ts.sh" src/scripts/lessons/lessonResults.ts "$@"
