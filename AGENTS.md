# Guidelines for MemoryFlash Contributors

This project prefers a highly componentized React codebase that avoids duplicate code.

- **DRY Code (CRITICAL)**: Before writing ANY new code, ALWAYS search the codebase for existing implementations that might already solve your problem. Never duplicate logic - if similar code exists, refactor to share it. If you find yourself writing similar patterns, extract it into a helper function or component. Violating DRY is unacceptable.
- **Componentization**: Extract reusable JSX into components whenever possible. Keep components small and focused refactoring them as needed.
- **Encapsulation**: Components should own their own logic. If a component needs to compute something from props (like whether to show itself, or how to render data), that logic belongs inside the component—not in the parent. Parents should pass raw data (like an entire `card` object), not pre-computed derived values. This keeps parent components simple and makes child components self-contained and reusable.
- **Code Size**: Keep individual functions under 25 lines. Keep files under 150 lines when possible. If code grows larger, refactor into smaller components to keep it readable, maintainable, and elegant.
- **Refactoring**: You are empowered to rewrite or refactor existing code to avoid duplication and to simplify the code base. It's prefered to delete lines of code than to add lines of code to solve problems.
- **Styling**: Use Tailwind CSS utility classes. Share common styling through base components rather than repeating class strings.
- **Git**: Do not commit .png files, except Playwright baselines under `apps/react/tests/*-snapshots/` and iOS app icons (sources in `apps/ios/AppIcon/`)
- **Formatting**: Code is formatted with Prettier using tabs. Run `npx prettier --write` before committing. Don't add comments to code unless absolutely necessary.
- **Type Safety**: You are not allowed to use `any` or `unknown`.
- **Redux**: Compose selectors and helpers rather than copy/pasting logic. UI components should avoid data manipulation—use Redux selectors to transform and format data instead of doing it in components.
- **Error Handling**: Keep error handling reasonable but not excessive. This is a small app - simple null checks and basic 404s are fine. Don't over-engineer with detailed error types for every edge case.
- **Unit Tests**: Write unit tests for important service functions, especially those involving business logic or data transformations.
- **Testing**: After changes, run `yarn test:codex` from the repository root to ensure all tests pass. Requires `dangerouslyDisableSandbox` (MongoMemoryServer binds to `0.0.0.0`).

## Screenshot Tests (Local)

Playwright screenshot tests run locally. Ports are derived from the checkout path (override with `MF_API_PORT`/`MF_WEB_PORT`), so multiple worktrees can run them in parallel.

- Run all: `yarn test:screenshots` (from the repo root; `dangerouslyDisableSandbox` required)
- Run one: `yarn workspace MemoryFlashReact test:screenshots tests/<spec>.spec.ts`
- Update baselines after an intentional visual change: `yarn workspace MemoryFlashReact test:screenshots:update tests/<spec>.spec.ts`, then Read the new PNGs to confirm them

- **Screenshots for Sam:** save every screenshot or recording you show Sam under `~/.memoryflash/screenshots/<task>/` (`<task>` is the worktree's folder name, or a short name in the main checkout) and give him that absolute path. Never give a path inside a worktree, `/tmp`, a build folder or a test-snapshot folder: worktrees are deleted when a task finishes, and Sam often opens the message later, from his phone.

Run the relevant specs after any change under `apps/react/src`.

## MIDI Recordings

MIDI Trainer uploads everything played on the keyboard as session logs to `/midi-recordings`. The endpoint, storage, log format and timing rules are in `docs/midi-recordings.md`.

- Recording is for Sam's account only (`sam@riker.tech`, in `midiRecordingPermission.ts`). Every other account gets `403` from upload, list and fetch, and `mayRecord: false` from `GET /midi-recordings/permission`; the app deletes the recordings it holds when it sees that.
- Recordings never go through practice sync: every device downloads every practice-sync batch.
- The server stores each log exactly as uploaded and never interprets it. Conversion happens on the Mac, from the raw log, so it can be redone.
- `scripts/midi-recordings.sh sam@riker.tech [--since YYYY-MM-DD]` downloads his sessions from prod (read-only) and writes a Standard MIDI File beside each log.
- `scripts/midi-sessions.sh <session.jsonl or folder>…` converts and lists logs already on the Mac (copied off the iPad), with no database or network. MIDI Trainer's pull script calls it, so keep its one-line-per-session output and exit codes stable.

## Lessons

Sam's piano lessons reach MIDI Trainer through `/lessons`: the app downloads the signed-in account's lesson bundles and uploads each pass and the time spent. Endpoints, storage, the scripts and the calendar link are in `docs/lessons.md`.

- The bundle format belongs to the piano coach (`~/code/brain/piano/lesson-bundle.md`). The server reads only the `lesson.json` fields `docs/lessons.md` lists, stores every file as uploaded, and never reads a result's `body`.
- `scripts/lesson-bundles.sh sam@riker.tech <bundle folder>…` uploads bundles to prod (it writes); `--list` shows what is stored and `--remove <id>` deletes one. Keep its one-line-per-bundle output and exit codes stable: the coach's lesson top-up calls it.
- `scripts/lesson-tab.sh sam@riker.tech <feed.json>` stores the coach's feed for the Lessons tab (`GET /lessons/tab`) in prod, in place of the last one; `--show` prints it. The coach's Mac refreshes it on a clock, so keep its output and exit codes stable.
- `scripts/lesson-results.sh sam@riker.tech [--since YYYY-MM-DD]` prints every time through (passes through a section, passes on bars on repeat, passes with a hand left out, passes with the keyboard playing the notes along with him, and runs he left before the end) and the time kept, kind by kind (read-only). The coach reads it in place of the old lessons page's timers. `--json` prints the stored results as they are, each with its exact time, for scripts to read.
- A result is stored once: the first upload of an id wins, so the app can retry safely. Results never go through practice sync.
- The calendar link is `https://mflash-api.riker.tech/lessons/open/<date>`. `/.well-known/apple-app-site-association` lets iOS hand that link to MIDI Trainer; changing the app's team or bundle id means changing `lessonLinks.ts`.

## Bug Reports (bug-watch)

Users file reports from the floating bug button. `/bug-watch` (`.claude/skills/bug-watch/`) watches prod Mongo and dispatches an agent per admin report that fixes it in its own worktree and ships it via `finish-task.sh`.

Follow these guidelines to keep the codebase clean and maintainable.

## Checking your own work

**Fix what your own checks show.** When a screenshot, recording or other check of your change shows something Sam would likely call wrong (clipping, overlap, misalignment, a broken dark or light look, cut-off text, or anything that contradicts what he asked for), it is a bug in the change: fix it and check again before reporting. Never hand it back as an optional follow-up. Before choosing a layout rule, try it on the real data and the hard cases, not only the easiest screen.
