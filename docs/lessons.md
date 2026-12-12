# Lessons

Sam's nightly piano lessons open in MIDI Trainer as interactive PDFs. The piano coach (in the brain repo) builds a bundle for each lesson and a script here uploads it; the app downloads the bundles of the signed-in account, and sends back each pass he plays and the time he spends.

The bundle format belongs to the piano coach: `~/code/brain/piano/lesson-bundle.md`. This server reads only the fields of `lesson.json` named below, and stores every file exactly as it was uploaded.

Code: `apps/server/src/routes/lessonsRouter.ts`, `apps/server/src/services/lesson*.ts`, `apps/server/src/scripts/lessons/`.

## Endpoints

The JSON endpoints need a signed-in session (the same cookie as the rest of the API), answer `401` without one, and only ever see the caller's own lessons, results and ink. Any account may have lessons; an account has them only when the upload script has put them there.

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

### `GET /lessons/tab`

The piano coach's feed for the top of MIDI Trainer's Lessons tab: his playing each day, his goals, the coach's picks, and each lesson's shelf, one line of why and Next line. Answers `{ "tab": <the feed> }`, or `404` when the account has none. The feed's format belongs to the coach (`~/code/brain/piano/lessons-tab-feed.md`); the server checks only that it is a JSON object with a whole-number `format` and an ISO-8601 `generatedAt`, at most 200,000 characters, and stores it as written, one per account (`LessonTab`, `lessonTabService.ts`). `scripts/lesson-tab.sh <email> <feed.json>` stores it in prod, in place of the last one, and `--show` prints what is stored.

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

- 1 to 500 results. `id` is made up by the app (letters, digits and hyphens, at most 100). `kind` is `pass` or `time`. `targetId` is the section or timer. `at` is an ISO-8601 instant with an offset: for a pass, when it ended; for time, when the stretch began. `device` is at most 200 characters.
- `body` is a string of at most 4000 characters holding JSON that the server stores untouched and never reads. What the app sends:
    - For a pass through the whole section, `{tempo, clickOn, share, clean, offMs, leadMs, missedBars, metronome: {sound, mutedBeats, clicksPerBeat, test}, covered}` (`covered` only for a section that has him read ahead: how many beats were covered while he played, 0 when he had it set to none).
    - For a pass on bars on repeat, a time through he left before its end, one with the keyboard playing the notes along with him, and one he played with a hand left out, a `pass` result too, with those fields one level down: `{pass: {…}, bars: {from, to}, leftAtBar}`. `bars` is the first and last bar on repeat as numbered on the page, left out for the whole section. `leftAtBar` is the bar the music was on when he left it, left out when he played to the end; such a run is never `clean`, and its `missedBars` are only the bars the music had passed. These never count toward a section in the app. The nesting is what keeps an older build of the app, which reads the body as a pass, from counting one.
    - A time through is rated on the hands he played, which the app works out from his keys: `share`, `clean` and `missedBars` are of those hands' notes. When they were not every hand the music is written for, the pass has `hands`, their names from the top of the music down: `["right hand"]` or `["left hand"]` on a keyboard, and on a drum kit each drum by its written number, `["drum 42", "drum 38"]`. It is left out for every hand. A pass with `playAlong: true` was played with the app playing the written notes on his keyboard; it is left out otherwise.
    - For time, `{seconds, targetKind}`: `section` is a section running, from play to stop, `timer` a step's timer, `played` a run of his keys with the lesson open (a rest of 4 s or more ends a run; `targetId` is the section that was running, or `free-play`), and `open` the lesson on the screen (`targetId` `lesson`).
- Answers `200 { "ids": [...] }` naming every id in the request, all of which are now stored. An id the user already has is left exactly as it was first uploaded, so a retry is safe.
- `400` if anything in the request is malformed; nothing is stored then.

### `GET /lessons/results?after=<cursor>&limit=<n>`

Answers `{ "results": [...], "cursor": "…" }`: the user's results from every device, in the order they were stored, each as it was uploaded (`at` comes back in UTC). `limit` is 1 to 1000 and defaults to 500. Pass a `cursor` back as `after` to get only what was stored later; with nothing newer the list is empty and the cursor is the one that was passed (or `""` when none was). The cursor is opaque to the app.

### `POST /lessons/ink`

The Apple Pencil drawings on lesson pages, so the ink on one device shows on the other.

```json
{
	"ink": [
		{
			"lessonId": "2026-11-29",
			"page": 1,
			"drawing": "<base64>",
			"changedAt": "2026-11-29T22:05:00.000-08:00",
			"device": "Sam's iPad"
		}
	]
}
```

- 1 to 20 entries, one per page. `lessonId` is 1 to 100 characters, `page` counts from 1 (at most 999), `changedAt` is an ISO-8601 instant with an offset: when the device last changed that page's ink. `device` is at most 200 characters.
- `drawing` is the base64 of a PencilKit drawing's data, at most 7,000,000 characters. The server stores it untouched and never reads it. An empty `drawing` is how a page's ink is cleared.
- The newest `changedAt` of each page wins. An entry no newer than the stored copy is left out, and the stored copy stays as it was.
- Answers `200 { "ink": [{ "lessonId", "page", "changedAt" }, …] }` naming every entry in the request once, whether or not it replaced the stored copy, so a retry is safe.
- `400` if anything in the request is malformed; nothing is stored then.

### `GET /lessons/ink?after=<cursor>&limit=<n>`

Answers `{ "ink": [{ "lessonId", "page", "drawing", "changedAt", "device" }, …], "cursor": "…" }`: the user's pages of ink from every device, in the order they were last replaced (`changedAt` comes back in UTC). A page replaced again moves to the end, so a cursor taken before sees it again. `limit` is 1 to 200 and defaults to 50. The cursor works as it does for results: pass it back as `after`; with nothing newer the list is empty and the cursor is the one that was passed (or `""`).

### `GET /lessons/open/:date`

No login. This is the link for a calendar event: `https://mflash-api.riker.tech/lessons/open/2026-11-29`. On a device where iOS knows the link belongs to MIDI Trainer it opens the app directly. Anywhere else it is a small page that sends the browser to `miditrainer://lesson/2026-11-29` at once and shows an "Open in MIDI Trainer" link to the same address. The page holds nothing about any user. `404` unless the date is `YYYY-MM-DD`.

### `GET /.well-known/apple-app-site-association`

No login. Tells iOS that the app `2VJY2AJVXJ.com.sambender.TheMIDITrainer` opens `/lessons/open/*` itself (`apps/server/src/services/lessonLinks.ts`).

## Storage

- Collection `lessons` (model `Lesson`): `userId`, `lessonId`, `date`, `title`, `minutes`, `pages`, `hash`, `files` (`path` and the bytes), plus `createdAt` and `updatedAt`. Unique index on `(userId, lessonId)`. Uploading an id again replaces the lesson.
- Collection `lessonresults` (model `LessonResult`): `userId`, `resultId`, `kind`, `lessonId`, `targetId`, `at`, `device`, `body`. Unique index on `(userId, resultId)`, and an index on `(userId, _id)` for the cursor, which is the `_id` of the last result returned.
- Collection `lessoninks` (model `LessonInk`): `userId`, `lessonId`, `page`, `drawing`, `changedAt`, `device`, `seq`, plus `createdAt` and `updatedAt`. Unique index on `(userId, lessonId, page)`, and an index on `(userId, seq)` for the cursor. `seq` is a new ObjectId on every write that replaces a page, and the cursor is the `seq` of the last page returned.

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
scripts/lesson-results.sh sam@riker.tech [--since YYYY-MM-DD] [--json]
```

Read-only. It prints every time through and the time kept, lesson by lesson and section by section, oldest first. `--since` is a local date and goes by each result's `at`.

```
Lesson results for sam@riker.tech: 2 passes, 1 clean  ·  on bars: 2 passes, 1 clean  ·  2 left unfinished  ·  0:00:40 at the keys, 0:11:26 running, 0:15:00 open
2026-11-29  Slip note on I, IV, V
   score-1  Key of C  2 passes, 1 clean  ·  on bars: 2 passes, 1 clean  ·  2 left unfinished  0:00:40 at the keys, 0:01:14 running
     Sun, 29 Nov 2026, 22:05  whole section  ♩60  click on  100%  clean  18 ms from the click  Sam's iPad
     Sun, 29 Nov 2026, 22:06  whole section  ♩60  click on  2 beats covered  78%  not clean  31 ms from the click  missed bars 2, 3  Sam's iPad
     Sun, 29 Nov 2026, 22:07  bars 1–16  ♩60  click on  94%  clean  31 ms from the click  Sam's iPad
     Sun, 29 Nov 2026, 22:08  bars 1–16  ♩70  click on  41%  left at bar 9  40 ms from the click  missed bars 7, 8  Sam's iPad
     Sun, 29 Nov 2026, 22:09  bar 5  ♩70  click on  50%  not clean  missed bars 5  Sam's iPad
     Sun, 29 Nov 2026, 22:10  whole section  ♩70  click off  25%  left at bar 3  Sam's iPad
   free-play  Free play  0:10:12 running
   lesson  0:15:00 open
```

- The counts keep five things apart, on the top line and on each section's: passes through the whole section that he played by himself with every hand (the only ones that count toward it in the app), then `on bars:` passes on bars on repeat with every hand, then passes with a hand left out, on bars or not, counted hand by hand (`right hand alone: 3 passes, 2 clean`), then `with the keyboard playing along:` passes, on bars or not, during which the app played the written notes on his keyboard for him to hear (the section's "Hear it on my keyboard" switch), then runs `left unfinished`, of any kind. The last four appear only when there are any.
- A line is one time through: its local time, `whole section` or the bars on repeat, tempo, whether the click was on, `keyboard playing along` when the app was playing the notes on his keyboard too (the pass's `playAlong`), the hands he played when they were not every hand (`right hand alone`, from the pass's `hands`), how many beats were covered (only for a section that has him read ahead), the share of notes that counted, how it ended (`clean`, `not clean`, or `left at bar N` for one he left), the typical distance from the click (left out when the app sent none), the bars missed, and the device.
- The share and the missed bars are of the notes of the hands he played: `right hand alone  86%` is six of the right hand's seven notes, whatever the left hand has written.
- A run he left was judged on what he had played: its share is out of all the notes those hands have in the section or the bars, and its missed bars are only those the music had passed.
- Time is given in three kinds, on the top line and on each target's, and one kind is never added to another, because they overlap: `at the keys` is his keys with the lesson open, in runs that a rest of 4 s or more ends (`played`); `running` is a section playing, from play to stop, or a step's timer running (`section` and `timer`, and a `time` result that names no `targetKind`, which is from a build that kept nothing else); `open` is the lesson on the screen. On the top line `running` adds every section and timer, so a timer left running while a section plays is in it twice. A kind this script does not know is listed under its own name.
- Section and timer names come from the stored bundle's `lesson.json`; a result whose lesson is no longer stored is listed by id alone.

## Trying it against a local server

```bash
USE_MEMORY_DB=true PORT=3399 yarn workspace MemoryFlashServer start:prod   # prints "MongoMemoryServer connected at mongodb://127.0.0.1:<port>/"
curl -X POST localhost:3399/test/seed                                       # creates t@example.com / Testing123!
MONGO_URI=mongodb://127.0.0.1:<port>/ scripts/lesson-bundles.sh t@example.com ~/code/brain/piano/build/bundles
```

A `MONGO_URI` already in the environment wins over the one `prod-ts.sh` loads, so the scripts then read and write the local database. The in-memory database is gone when the server stops.
