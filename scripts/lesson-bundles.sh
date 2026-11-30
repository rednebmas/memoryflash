#!/bin/bash
# Uploads piano lesson bundles for MIDI Trainer to one user's account in prod. A folder is one bundle (it has lesson.json)
# or a folder of bundles, such as ~/code/brain/piano/build/bundles. A bundle already stored unchanged is left alone.
# Usage: lesson-bundles.sh <email> <bundle folder>…
#        lesson-bundles.sh <email> --list            what the account has stored; uploads nothing
#        lesson-bundles.sh <email> --remove <id>     deletes one stored lesson
exec "$(dirname "$0")/prod-ts.sh" src/scripts/lessons/uploadBundles.ts "$@"
