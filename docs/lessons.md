# Lessons

Sam's nightly piano lessons open in MIDI Trainer as interactive PDFs. The piano coach (in the brain repo) builds a bundle for each lesson and a script here uploads it; the app downloads the bundles of the signed-in account, and sends back each pass he plays and the time he spends.

The bundle format belongs to the piano coach: `~/code/brain/piano/lesson-bundle.md`. This server reads only the fields of `lesson.json` named below, and stores every file exactly as it was uploaded.

Code: `apps/server/src/routes/lessonsRouter.ts`, `apps/server/src/services/lesson*.ts`, `apps/server/src/scripts/lessons/`.

## Endpoints

The JSON endpoints need a signed-in session (the same cookie as the rest of the API), answer `401` without one, and only ever see the caller's own lessons and results. Any account may have lessons; an account has them only when the upload script has put them there.

### `GET /lessons`

```json
{
	"lessons": [
		{
			"id": "2026-11-29",
			"date": "2026-11-29",
			"title": "Slip note on I, IV, V",
			"minutes": 20,
			"pages": 3,
			"hash": "1e7244324a16…",
			"updatedAt": "2026-11-30T09:44:53.232Z"
		}
	]
}
```

Oldest `date` first. `pages` is the page count. `hash` is a SHA-256 over the bundle's files (below), so the app downloads a bundle again only when its hash has changed.

### `GET /lessons/:id`

The same fields plus `files: [{ "path": "lesson.json", "data": "<base64>" }, …]`, sorted by path. `404` if the user has no such lesson; `400` if the id is not letters, digits and hyphens (at most 100).

### `POST /lessons/results`

```json
{
	"results": [
		{
			"id": "0C6E6A0B-7B0F-4C0E-9B7C-3B3B0D0A9F01",
			"kind": "pass",
			"lessonId": "2026-11-29",
			"targetId": "score-1",
			"at": "2026-11-29T22:05:00.000-08:00",
			"device": "Sam's iPad",
			"body": "{\"tempo\":60,\"clickOn\":true,\"share\":1,\"clean\":true}"
		}
	]
}
```

- 1 to 500 results. `id` is made up by the app (letters, digits and hyphens, at most 100). `kind` is `pass` or `time`. `targetId` is the section or timer, `free-play` for playing while no section plays, or `lesson` for the lesson being open. `at` is an ISO-8601 instant with an offset: for a pass, when it ended; for time, when the stretch began. `device` is at most 200 characters.
- `body` is a string of at most 4000 characters holding JSON that the server stores untouched and never reads. The app sends, for a pass, `{tempo, clickOn, share, clean, offMs, leadMs, missedBars, metronome: {sound, mutedBeats, clicksPerBeat, test}, covered}` (`covered` only for a section that has him read ahead: how many beats were covered while he played, 0 when he had it set to none), and for time, `{seconds, targetKind}` with `targetKind` `section` or `timer` (time with it playing or running), `played` (a run of keys with the lesson open) or `open` (the lesson on the screen).
- Answers `200 { "ids": [...] }` naming every id in the request, all of which are now stored. An id the user already has is left exactly as it was first uploaded, so a retry is safe.
- `400` if anything in the request is malformed; nothing is stored then.

### `GET /lessons/results?after=<cursor>&limit=<n>`

Answers `{ "results": [...], "cursor": "…" }`: the user's results from every device, in the order they were stored, each as it was uploaded (`at` comes back in UTC). `limit` is 1 to 1000 and defaults to 500. Pass a `cursor` back as `after` to get only what was stored later; with nothing newer the list is empty and the cursor is the one that was passed (or `""` when none was). The cursor is opaque to the app.

### `GET /lessons/open/:date`

No login. This is the link for a calendar event: `https://mflash-api.riker.tech/lessons/open/2026-11-29`. On a device where iOS knows the link belongs to MIDI Trainer it opens the app directly. Anywhere else it is a small page that sends the browser to `miditrainer://lesson/2026-11-29` at once and shows an "Open in MIDI Trainer" link to the same address. The page holds nothing about any user. `404` unless the date is `YYYY-MM-DD`.

### `GET /.well-known/apple-app-site-association`

No login. Tells iOS that the app `2VJY2AJVXJ.com.sambender.TheMIDITrainer` opens `/lessons/open/*` itself (`apps/server/src/services/lessonLinks.ts`).

## Storage

- Collection `lessons` (model `Lesson`): `userId`, `lessonId`, `date`, `title`, `minutes`, `pages`, `hash`, `files` (`path` and the bytes), plus `createdAt` and `updatedAt`. Unique index on `(userId, lessonId)`. Uploading an id again replaces the lesson.
- Collection `lessonresults` (model `LessonResult`): `userId`, `resultId`, `kind`, `lessonId`, `targetId`, `at`, `device`, `body`. Unique index on `(userId, resultId)`, and an index on `(userId, _id)` for the cursor, which is the `_id` of the last result returned.

## What a bundle must hold

Checked by `bundleFrom` in `lessonBundle.ts` before anything is stored:

- `lesson.json` that is JSON with `version` 1, an `id` of letters, digits and hyphens, a `date` as `YYYY-MM-DD`, a `title`, a `pdf` file name and at least one entry in `pages`. `minutes` is optional and counts as 0 when missing.
- The PDF it names, and every `sections[].verifier.script` it names.
- File paths made of letters, digits, `.`, `_` and `-`, with no part starting with a dot.
- At most 12 MB in all.

The hash covers each file's path, length and bytes, in path order.

## Uploading bundles

```bash
scripts/lesson-bundles.sh sam@riker.tech ~/code/brain/piano/build/bundles
```

It writes to prod Mongo through `scripts/prod-ts.sh`. Each folder named is one bundle (it has `lesson.json`) or a folder with bundles directly inside it. From a bundle it sends `lesson.json`, the PDF that names, and everything under `verifiers/`; anything else in the folder (the `check-*.png` pictures) stays behind. It prints one line per bundle:

```
Lessons for sam@riker.tech: 3 bundles, 1 uploaded, 1 unchanged, 1 refused
   2026-11-29  Slip note on I, IV, V  uploaded  2 files  257 KB
   2026-11-30  My Favorite Things, in time  unchanged  2 files  132 KB
   2026-12-01  refused: lesson.json names lesson.pdf, which is not in the bundle
```

- `unchanged` means the stored bundle has the same hash, and nothing was written.
- It exits 1 if any bundle was refused, or no bundle folder was found. The others are still uploaded.
- `scripts/lesson-bundles.sh <email> --list` prints what the account has stored (id, title, pages, the first 8 characters of the hash, when it last changed) and uploads nothing.
- `scripts/lesson-bundles.sh <email> --remove <id>` deletes one stored lesson. Its results are kept.

## Reading results

```bash
scripts/lesson-results.sh sam@riker.tech [--since YYYY-MM-DD]
```

Read-only. It prints every pass and the time spent, lesson by lesson and section by section, oldest first. `--since` is a local date and goes by each result's `at`.

```
Lesson results for sam@riker.tech: 2 passes, 1 clean, 0:11:26 spent
2026-11-29  Slip note on I, IV, V
   score-1  Key of C  2 passes, 1 clean  0:01:14 spent
     Sun, 29 Nov 2026, 22:05  ♩60  click on  100%  clean  18 ms from the click  Sam's iPad
     Sun, 29 Nov 2026, 22:06  ♩60  click on  2 beats covered  78%  not clean  31 ms from the click  missed bars 2, 3  Sam's iPad
   free-play  Free play  0:10:12 spent
```

- A pass line is its local time, tempo, whether the click was on, how many beats were covered (only for a section that has him read ahead), the share of notes that counted, clean or not, the typical distance from the click (left out when the app sent none), the bars missed, and the device.
- Time spent adds up the `time` results of sections and timers. A timer left running while a section plays is counted in both, so the total at the top can be more than the time at the piano.
- Time played adds up the runs of playing (`targetKind` `played`): time at the keys, with rests of 4 s or more left out. Its target is the section that was playing, or `free-play` when none was. Time open (`targetKind` `open`, target `lesson`) is the lesson on the screen, and shows on the lesson's line only. A lesson with neither prints neither.
- Section and timer names come from the stored bundle's `lesson.json`; a result whose lesson is no longer stored is listed by id alone.

## Trying it against a local server

```bash
USE_MEMORY_DB=true PORT=3399 yarn workspace MemoryFlashServer start:prod   # prints "MongoMemoryServer connected at mongodb://127.0.0.1:<port>/"
curl -X POST localhost:3399/test/seed                                       # creates t@example.com / Testing123!
MONGO_URI=mongodb://127.0.0.1:<port>/ scripts/lesson-bundles.sh t@example.com ~/code/brain/piano/build/bundles
```

A `MONGO_URI` already in the environment wins over the one `prod-ts.sh` loads, so the scripts then read and write the local database. The in-memory database is gone when the server stops.
