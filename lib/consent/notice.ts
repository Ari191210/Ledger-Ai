/**
 * What a parent is shown before they decide. Versioned, and the version is
 * stored with every answer, so we can always say which words a parent agreed
 * to. Change the text, bump the date.
 */
export const CONSENT_NOTICE_VERSION = "2026-12-13";

export const CONSENT_NOTICE = {
  stores: [
    "Their sign-in email, grade, board, stream, target exam and date of birth.",
    "The study activity they choose to log: past-paper scores, mistakes, syllabus chapters covered, study time, habits and deadlines.",
    "Anything they type into an AI study tool, which is sent to Anthropic to generate the answer and is not used to train its models.",
  ],
  never: [
    "No advertising, no third-party analytics or tracking, and no selling or sharing of data.",
    "Nothing is shown to anyone but your child.",
  ],
  rights: [
    "Your child can export or delete everything from Settings at any time.",
    "You can withdraw consent later from this same link. Their study data is then hidden and nothing new is stored.",
    "Questions or a deletion request: hello@studyledger.in.",
  ],
} as const;
