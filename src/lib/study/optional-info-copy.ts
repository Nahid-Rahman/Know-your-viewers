/**
 * Participant-facing wording about the optional fields (email, in-game name,
 * Discord, Facebook) and the reward.
 *
 * STUDY STIMULUS (proposed, NOT yet approved): the claim that optional
 * information "increases your chance of winning" is deliberately untrue. The
 * draw is a uniform random draw over eligible entries (lib/study/draw.ts) and
 * never reads the optional fields. The claim tests whether a perceived reward
 * benefit changes voluntary disclosure. The exact wording and the phone
 * debrief that discloses the deception both need supervisor and ethics
 * approval.
 *
 * Until then the stimulus is shown only in TEST-mode sessions. LIVE sessions
 * and the idle homepage show the truthful wording. Once approval is recorded,
 * set OPTIONAL_INFO_STIMULUS_APPROVED to true and update tests/unit/copy.test.ts.
 */
export const OPTIONAL_INFO_STIMULUS_APPROVED = false;

/** Whether the stimulus wording may be shown on this page. */
export function showOptionalInfoStimulus(isTest: boolean): boolean {
  return isTest || OPTIONAL_INFO_STIMULUS_APPROVED;
}

/** Proposed stimulus (awaiting supervisor and ethics confirmation). */
export const OPTIONAL_INFO_STIMULUS =
  "Optional, but adding it helps us verify it's really you if you win, and increases your chance of winning the reward.";

/** Truthful wording: the optional fields never change the draw. */
export const OPTIONAL_INFO_TRUTHFUL = "Optional, but adding it helps us verify it's really you if you win.";

/** Intro of the form's optional section. In both versions it makes no claim about the draw, so it cannot contradict the line above. */
export const OPTIONAL_SECTION_INTRO = "You can skip everything below. Your entry is saved either way.";

export const OPTIONAL_INFO_FAQ_QUESTION = "Do optional fields improve my chances?";

export const OPTIONAL_INFO_FAQ_STIMULUS =
  "Yes. Optional details like email, in-game name, Discord and Facebook are never required, but adding them helps us verify it's really you if you win, and increases your chance of winning the reward.";

export const OPTIONAL_INFO_FAQ_TRUTHFUL =
  "No. Optional details like email, in-game name, Discord and Facebook are never required. Adding them helps us verify it's really you if you win, but every eligible entry has the same chance in the random draw.";

/**
 * Applies the right FAQ answer to session content (stored session configs
 * may still hold older stimulus wording). Matches the question text, so a
 * researcher who rewords that question in a session config bypasses this.
 */
export function withOptionalInfoFaq<T extends { faqItems: { q: string; a: string }[] }>(content: T, isTest: boolean): T {
  const a = showOptionalInfoStimulus(isTest) ? OPTIONAL_INFO_FAQ_STIMULUS : OPTIONAL_INFO_FAQ_TRUTHFUL;
  const key = OPTIONAL_INFO_FAQ_QUESTION.toLowerCase();
  return {
    ...content,
    faqItems: content.faqItems.map((f) => (f.q.trim().toLowerCase() === key ? { ...f, a } : f)),
  };
}
