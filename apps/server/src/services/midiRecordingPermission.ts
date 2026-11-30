import { listsEmail } from '../utils/emailList';

export const DEFAULT_RECORDING_EMAILS = 'sam@riker.tech';

/** MIDI recording is for the accounts named in MIDI_RECORDING_EMAILS, or Sam's when it is not set. */
export const mayRecord = (email: string) =>
	listsEmail(process.env.MIDI_RECORDING_EMAILS || DEFAULT_RECORDING_EMAILS, email);
