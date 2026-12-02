// Where a new user says they heard about Sorinai: the last set-up step. The
// slug is what gets stored on their profile; the app shows its own labels.
// Plain text on the wire and in the column, like the user's role: the list
// will change as channels come and go.
export const REFERRAL_SOURCE_IDS = [
  "google",
  "ai_chat",
  "linkedin",
  "youtube",
  "instagram",
  "tiktok",
  "email",
  "friend",
  "other"
] as const;

export type ReferralSourceId = (typeof REFERRAL_SOURCE_IDS)[number];
