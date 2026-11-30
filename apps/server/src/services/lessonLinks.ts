const MIDI_TRAINER_APP_ID = '2VJY2AJVXJ.com.sambender.TheMIDITrainer';

/** Tells iOS that MIDI Trainer opens this server's lesson links itself. */
export const APP_SITE_ASSOCIATION = {
	applinks: {
		details: [{ appIDs: [MIDI_TRAINER_APP_ID], components: [{ '/': '/lessons/open/*' }] }],
	},
};

export const lessonAppUrl = (date: string) => `miditrainer://lesson/${date}`;

/** What a browser gets for a lesson link when iOS has not handed it to the app: it goes to the app itself. */
export const openLessonPage = (date: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lesson ${date}</title>
<script>location.replace('${lessonAppUrl(date)}')</script>
</head>
<body style="font: 17px -apple-system, system-ui, sans-serif; text-align: center; padding: 48px 24px">
<a href="${lessonAppUrl(date)}">Open in MIDI Trainer</a>
</body>
</html>
`;
