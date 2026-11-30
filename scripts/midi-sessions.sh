#!/bin/bash
# Convert MIDI Trainer session logs already on this Mac, and list them. No database, no network.
# For each .jsonl given, or directly inside a folder given: writes the Standard MIDI File beside it (replacing an
# older one) and prints one line: local start, last MIDI, notes, markers, and whether the session ended.
# Usage: midi-sessions.sh <session.jsonl or folder>…
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export MIDI_SESSIONS_CWD="$PWD"
cd "$ROOT/apps/server"
exec "$ROOT/node_modules/.bin/ts-node" --transpile-only src/scripts/midiRecordings/listSessions.ts "$@"
