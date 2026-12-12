import { atom } from 'nanostores'

/** Open feedback sheet: the screenshot taken when the button was tapped (JPEG base64) and the screen it came from. */
export type FeedbackDraft = { id: number; shot: string | null; screen: string }

export const $feedback = atom<FeedbackDraft | null>(null)
