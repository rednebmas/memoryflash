# MIDI recordings

MIDI Trainer records every MIDI event from Sam's keyboard and uploads each finished session here. The server keeps the logs; a script on the Mac downloads them and turns each into a Standard MIDI File for analysis.

## Who may record

Recording is for Sam's own account only: `sam@riker.tech`. The list of accounts lives in `apps/server/src/services/midiRecordingPermission.ts` and is compared with the signed-in user's email, ignoring case. Setting the `MIDI_RECORDING_EMAILS` environment variable to a comma-separated list replaces it (tests and a local server use this to allow a test user); unset or empty means the default.

## Endpoints

All four need a signed-in session (the same cookie as the rest of the API) and answer `401` without one. Upload, list and fetch answer `403 { "msg": "MIDI recording is not available for this account" }` to an account that may not record, and only ever see the caller's own recordings. Code: `apps/server/src/routes/midiRecordingsRouter.ts`, `apps/server/src/services/midiRecordingService.ts`.

### `GET /midi-recordings/permission`

Answers `200 { "mayRecord": true }` or `200 { "mayRecord": false }` for any signed-in user. MIDI Trainer asks this, and deletes the recordings it holds when the answer is `false`.

### `POST /midi-recordings`

```json
{
	"sessionId": "5B0C1A2E-0000-4000-8000-000000000001",
	"deviceName": "Sam's iPad",
	"startedAt": "2026-11-29T20:00:00.000Z",
	"endedAt": "2026-11-29T20:10:30.000Z",
	"eventCount": 1234,
	"log": "<base64>"
}
```

- `sessionId` is made up by the app: letters, digits and hyphens, at most 100 characters.
- `eventCount` is the number of MIDI lines in the log.
- `log` is the session log file (below), compressed as raw DEFLATE (RFC 1951, no zlib or gzip header) and then base64 encoded. This is what Foundation's `NSData.compressed(using: .zlib)` produces and what Node's `zlib.inflateRawSync` reads; `zlib.inflateSync` rejects it.
- Answers `200 { "sessionId": "<the same id>" }`. The app deletes its local file only after this answer.
- Uploading a `sessionId` the user already has answers the same `200` and stores nothing, so a retry after a lost answer is safe. The first upload wins.
- `400` if the body is malformed, the log is not base64, or it does not inflate. `413` if `log` is longer than 6,000,000 base64 characters. The log may inflate to at most 16 MB.
- The JSON body limit is 8 MB (`app.ts`). The app caps a session's raw log at 4 MB, which fits even if it did not compress at all (checked over HTTP: a 4 MB log of random bytes is about 5.3 million base64 characters and is accepted).

### `GET /midi-recordings?since=<ISO-8601>&limit=<n>`

Answers `{ "recordings": [{ sessionId, deviceName, startedAt, endedAt, eventCount, bytes }] }`, oldest `startedAt` first. `since` keeps sessions that started at or after that instant. `limit` is 1 to 1000 and defaults to 500. `bytes` is the size of the inflated log.

### `GET /midi-recordings/:sessionId`

The same fields plus `log`, exactly as it was uploaded. `404` if the user has no such session.

## Storage

Collection `midirecordings` (model `MidiRecording`): `userId`, `sessionId`, `deviceName`, `startedAt`, `endedAt`, `eventCount`, `bytes`, `log` (the compressed bytes), plus `createdAt` and `updatedAt`. Unique index on `(userId, sessionId)`; index on `(userId, startedAt)`.

The server inflates a log once, to check it and measure it, and never reads what is inside.

## Session log format, version 1

UTF-8 JSON Lines: one object per line, keys sorted. Every line has:

- `wall`: the wall-clock time in ISO-8601 UTC with milliseconds. For a MIDI line it is when the app received the packet.
- `host`: `mach_absolute_time` ticks, a monotonic clock. Ticks × `ticksNumer` ÷ `ticksDenom` (from the first line) is nanoseconds.

A MIDI line also has:

- `source`: the name of the endpoint the bytes came from.
- `transport`: `"ble"` for the app's own Bluetooth LE MIDI link, `"coremidi"` for a CoreMIDI source.
- `bytes`: lowercase hex.
    - `coremidi`: one CoreMIDI packet of MIDI 1.0 bytes, which can hold several messages. `host` is the packet's own timestamp.
    - `ble`: the BLE-MIDI characteristic value untouched. The first byte is a header carrying the high 6 bits of a 13-bit millisecond timestamp; each message is preceded by a timestamp byte carrying the low 7 bits; running status is allowed. The 13-bit clock belongs to the keyboard and wraps every 8.192 seconds. `host` is when the packet was received.

A marker line has `marker` (a name) and sometimes `info` (an object of strings):

| Marker                                                | `info`                                                                                                                  |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `sessionStarted` (always the first line)              | `format` (`"1"`), `session`, `device`, `app`, `ticksNumer`, `ticksDenom`, `appState`, `link`                            |
| `sessionEnded` (missing if the app was killed)        | `reason`: `silence`, `full`, or `stopped` (recording was switched off because the account signed out or may not record) |
| `enteredBackground`, `enteredForeground`              |                                                                                                                         |
| `bluetoothLinkConnected`, `bluetoothLinkDisconnected` | `name`                                                                                                                  |
| `audioInterruptionBegan`, `audioInterruptionEnded`    |                                                                                                                         |
| `midiSetupChanged`                                    |                                                                                                                         |
| `backgroundAudioStarted`, `backgroundAudioStopped`    |                                                                                                                         |

Readers skip any line they cannot parse (the last line of a log can be cut off mid-write) and keep markers they do not know.

```
{"host":1000,"info":{"app":"2.1 (10)","appState":"foreground","device":"Sam's iPad","format":"1","link":"MD-BT01","session":"5B0C1A2E-0000-4000-8000-000000000001","ticksDenom":"3","ticksNumer":"125"},"marker":"sessionStarted","wall":"2026-11-29T20:00:00.000Z"}
{"bytes":"8080903c64","host":1200,"source":"MD-BT01","transport":"ble","wall":"2026-11-29T20:00:10.000Z"}
{"bytes":"903c64","host":1300,"source":"Nord Stage 4","transport":"coremidi","wall":"2026-11-29T20:00:10.100Z"}
{"host":1400,"marker":"enteredBackground","wall":"2026-11-29T20:00:40.000Z"}
```

## Downloading and converting on the Mac

```bash
scripts/midi-recordings.sh sam@riker.tech [--since YYYY-MM-DD]
```

It reads prod Mongo through `scripts/prod-ts.sh` and writes nothing to the database. For each session it saves `<start in UTC>-<first 8 characters of the session id>.jsonl` and a `.mid` beside it in `~/Library/Application Support/piano-coach/midi/` (set `MIDI_RECORDINGS_DIR` to use another folder), skips sessions whose log is already there, and prints every session's local start time, length, note count and device. `--since` is a local date. A note is a note-on with a velocity above zero.

Code: `apps/server/src/scripts/midiRecordings/`.

## Converting session logs already on the Mac

```bash
scripts/midi-sessions.sh <session.jsonl or folder>…
```

For logs copied straight off the iPad. It uses no database, no network and no `.env`, and runs from any directory. For each `.jsonl` named, and each one directly inside a folder named (in name order), it writes the `.mid` beside it, replacing an older one, because a log the app is still writing grows between copies. Then it prints one line per session, oldest first:

```
   Sun, 29 Nov 2026, 18:00  last MIDI 18:00:02        1 note  enteredBackground×2 backgroundAudioStarted×1 enteredForeground×1  ended (silence)  session-20261129T180000Z-ended.mid
   Sun, 29 Nov 2026, 19:10  last MIDI 19:10:03       2 notes  enteredBackground×1  open  session-20261129T200000Z-open.mid  1 cut-off line
   session-broken.jsonl  could not be read: log has no usable sessionStarted line
```

- The columns are the local start time, the time of the last MIDI line, the note count, each marker with how many times it was seen (`sessionStarted` and `sessionEnded` are left out), the state, and the MIDI file.
- The state is `open` when the log has no `sessionEnded` line (the app is still writing it, or was killed), otherwise `ended (<reason>)`.
- A log copied while the app was writing can end mid-line. That line is skipped and the session's line ends with `1 cut-off line`.
- A log with no usable `sessionStarted` line (none, or one without `ticksNumer` and `ticksDenom`) gets a `could not be read` line and no `.mid`; the rest are still converted.
- It exits 0, unless no `.jsonl` was found at all, which prints one line and exits 1.

Both commands use the same parser and converter.

### What is in the MIDI file

- Type 1, 500 ticks per quarter note at 120 BPM, so one tick is one millisecond. Time zero is the `sessionStarted` line.
- Track 1 holds the tempo and every marker as a marker event, with its `info` as `key=value` (the `sessionStarted` marker is written bare).
- One more track per transport and source, named like `MD-BT01 (ble)`.
- Every channel voice message is kept with its channel. System real-time, system common and SysEx messages are dropped.
- A note still held when the session ends gets a note-off at that track's last event.

### How events are timed

- `coremidi`: the line's `host`.
- `ble`: the keyboard's own clock, so that notes delivered late or several at once keep the spacing they were played with. The 13-bit clock is unwrapped using the time between packets, then mapped onto session time using the smallest delivery delay (receive time minus keyboard time) seen in the last 30 seconds. An event is never placed after the moment its packet was received. The mapping starts over at each `bluetoothLinkConnected`. Until a keyboard's clock has been seen to change, its events are placed at their receive time, because an adapter that always sends zero would otherwise collapse every note onto the first.

This timing is an estimate. The raw log stays beside the `.mid`, so a better one can be computed later from the same data; delete a `.mid` and run the script again to regenerate it.
