#!/bin/bash
# Read-only download of one user's MIDI recordings from prod: each session's log and a Standard MIDI File beside it,
# into ~/Library/Application Support/piano-coach/midi (override with MIDI_RECORDINGS_DIR), then a listing of the sessions.
# Usage: midi-recordings.sh <email> [--since YYYY-MM-DD]
exec "$(dirname "$0")/prod-ts.sh" src/scripts/midiRecordings/pullRecordings.ts "$@"
