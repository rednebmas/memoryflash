#!/bin/bash
# Stores the piano coach's feed for MIDI Trainer's Lessons tab in one user's account in prod, in place of the last one.
# The feed's format is ~/code/brain/piano/lessons-tab-feed.md. The app reads it from GET /lessons/tab.
# Usage: lesson-tab.sh <email> <feed.json>
#        lesson-tab.sh <email> --show      prints the stored feed
exec "$(dirname "$0")/prod-ts.sh" src/scripts/lessons/uploadTab.ts "$@"
