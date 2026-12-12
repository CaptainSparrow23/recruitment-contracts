import type {
  CopilotNotesEditChange,
  CopilotPromptImage,
  QualificationFieldState,
  QualificationFieldStatus,
  SessionArtifactKind,
  TranscriptProviderMetadata,
  TranscriptSpeakerMetadata,
  TranscriptWord
} from "./ws.js";
import type {
  CalendarEvent
} from "./calendar.js";
import type { AiModelId } from "./aiModels.js";
import type {
  SharedNotesBackground,
  SharedNotesPattern,
  ShareScope
} from "./sharedNotesStyle.js";
import { PROTOCOL_VERSION, WEBSOCKET_PATH } from "./ws.js";

export const HEALTH_PATH = "/health";
export const READY_PATH = "/ready";
export const ME_PATH = "/me";
export const ME_WELCOME_PATH = "/me/welcome";
export const ME_ONBOARDING_COMPLETE_PATH = "/me/onboarding/complete";
export const CALENDAR_PATH = "/calendar";
export const CALENDAR_MANUAL_EVENTS_PATH = "/calendar/manual-events";
// GET /calendar/events?allowPartial=1: a failing provider comes back in
// `failedProviders` instead of failing the whole request with a 502.
export const CALENDAR_EVENTS_ALLOW_PARTIAL_PARAM = "allowPartial";
export const SESSIONS_PATH = "/sessions";
export const RECALL_SDK_UPLOAD_PATH = "/recall/sdk-upload";
export const RECALL_WEBHOOK_PATH = "/webhooks/recall";
// Public, unauthenticated read of a meeting's shared notes by share token.
export const SHARED_NOTES_PATH = "/shared-notes";

export interface HealthResponse {
  status: "ok";
  service: "recruitment-backend";
  protocolVersion: typeof PROTOCOL_VERSION;
  timestamp: string;
  uptimeSeconds: number;
  websocketPath: typeof WEBSOCKET_PATH;
}

export interface ReadinessResponse {
  status: "ready" | "not_ready";
  service: "recruitment-backend";
  timestamp: string;
  dependencies: {
    database: "ready" | "not_ready";
    objectStore: "ready" | "not_ready";
  };
}

export type SessionFinalizationStatus = "pending" | "ready" | "failed" | "draft";

export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: unknown[];
  marks?: unknown[];
  text?: string;
};

export type TiptapDoc = {
  type: "doc";
  content?: unknown[];
};

// A transcript citation attached to an enhanced-notes block, carried on the
// node's `attrs.evidence`. The notes-tidying model cites the segment(s) that
// justify a detail it pulled from the call; the UI renders a magnifier that
// jumps to the cited segment. Lean by design — the magnifier shows no speaker;
// the transcript drawer it opens labels each row (the cited one included) from
// the loaded transcript by segmentIndex.
export type NoteBlockEvidence = {
  segmentIndex: number;
  quote: string;
};

// The attribute key under which NoteBlockEvidence[] rides on a Tiptap block
// node's attrs. Shared so the backend writer and the frontend extension agree.
export const NOTE_EVIDENCE_ATTR = "evidence";

// A real attendee on the call (recruiter included). From the Recall roster captured
// at finalization; absent for phone/manual_audio and pre-feature sessions. Recall
// exposes no profile photos, so this is just identity for the "and N more" subtitle.
export interface SessionParticipant {
  id: string;
  name: string | null;
  email: string | null;
  // "Known to be the local Sorinai user." True ONLY on system-audio captures,
  // where Recall labels by audio source and the mic channel is the user.
  //
  // Supported-app captures always report false — not because the user isn't
  // present, but because Recall's is_host there means the MEETING PLATFORM's host
  // (whoever owns the Zoom/Meet/Teams meeting), which is a different question and
  // frequently a different person. That value is deliberately not propagated, so
  // this flag never changes meaning between rows.
  //
  // Therefore: `true` ⇒ this is the user. `false` ⇒ not the user, OR unknown.
  // On supported-app sessions, identifying the user is name matching, client-side.
  isHost: boolean;
}

export interface SessionSummary {
  id: string;
  startedAt: string;
  endedAt: string;
  templateId: string | null;
  fieldCount: number;
  capturedFieldCount: number;
  counterpartName: string | null;
  meetingTitle: string | null;
  userMeetingTitle: string | null;
  userNotes: TiptapDoc | null;
  // Enhanced (AI-tidied) notes once finalization has produced them; the grid
  // prefers these for the card preview and falls back to userNotes.
  userNotesTidied: TiptapDoc | null;
  calendarEvent: CalendarEvent | null;
  createdAt: string;
  // Always null from the 2.2.0 backend, which sends folderIds; kept until the
  // release so released builds still compile.
  folderId: string | null;
  // The folders the reader sees that hold this note (a note can be in many).
  // Absent from a backend that predates them.
  folderIds?: string[];
  finalizationStatus?: SessionFinalizationStatus;
  finalizationErrorMessage?: string | null;
  // A template fill job is running for this meeting: the automatic post-meeting
  // document render, or a switch/refill the user started. Lets a row show that work
  // is still happening after `finalizationStatus` has already flipped to "ready" —
  // the two cover DISJOINT windows (values first, then the render).
  //
  // NOTE the deliberate asymmetry with `SessionDetail.activeFillJob` below, which
  // EXCLUDES finalization-mode jobs. That field makes a page present a template
  // operation in progress and lock the qualification sheet, so it may only reflect
  // work the user started. This one drives an ambient spinner on a list row, where
  // the automatic render is exactly what you want to see. Do not "fix" one to match
  // the other — the difference is the point.
  //
  // Sent explicitly false rather than omitted: the sessions list is persisted to
  // localStorage, so a positive false is what overwrites a stale true after a cold
  // relaunch.
  hasLiveFillJob?: boolean;
  // Real attendee roster (recruiter included). Optional: old/phone sessions omit it.
  participants?: SessionParticipant[];
  // "viewer" = a teammate's meeting listed in a shared folder: read-only. Absent
  // means "owner". Same shapes as on SessionDetail.
  access?: "owner" | "viewer";
  owner?: { name: string | null };
  // The meeting's face on Home and the meeting cards: the first person saved to
  // it, preferring someone from outside the user's company. Null when nobody is
  // saved; absent on older backends.
  face?: MeetingFace | null;
}

export interface MeetingFace {
  name: string;
  photoUrl: string | null;
}

export interface SessionDetail {
  id: string;
  startedAt: string;
  endedAt: string;
  templateId: string | null;
  // Whether the active template has a fillable document (so the sheet can offer
  // a download/re-fill). False/absent for the Default sheet and any
  // document-less (fields-only) template.
  templateHasDocument?: boolean;
  // The active template's document format ("pdf" | "docx"), or null for the
  // Default sheet / any document-less template. Present even before the filled
  // artifact exists (during the async render window, when there's no artifact
  // `contentType` to read) so the download button can label "Filling out your
  // PDF/Word doc".
  templateDocumentFormat?: "pdf" | "docx" | null;
  qualificationState: QualificationFieldState[];
  counterpartName: string | null;
  meetingTitle: string | null;
  userMeetingTitle: string | null;
  userNotes: TiptapDoc | null;
  userNotesTidied: TiptapDoc | null;
  // Last-write timestamps for the notes staleness signal: the Enhanced doc is
  // stale when userNotesUpdatedAt > userNotesTidiedAt. Null until first written.
  userNotesUpdatedAt: string | null;
  userNotesTidiedAt: string | null;
  calendarEvent: CalendarEvent | null;
  artifacts: SessionArtifactDetail[];
  // Saved qualification states for OTHER templates (the "shelf"). The active
  // state is `qualificationState` above; `templateId` is the active template.
  qualificationStates: QualificationStateSummary[];
  createdAt: string;
  // As in SessionSummary: null from the 2.2.0 backend, which sends folderIds.
  folderId: string | null;
  folderIds?: string[];
  finalizationStatus?: SessionFinalizationStatus;
  finalizationErrorMessage?: string | null;
  // Ticked in person when the note was made. A start uses it only while the note
  // is still a draft, so a retry keeps it and a start after a recording doesn't.
  inPerson?: boolean;
  // The async document render for the active template terminally FAILED (the fill
  // worker gave up after all attempts) and hasn't since been regenerated. Durable
  // (derived from the persisted fill job) so the download button can offer a
  // regenerate across reloads/navigation instead of a stuck "Generating…". Absent =
  // no terminal failure (still rendering, succeeded, or no document template).
  documentRenderFailed?: boolean;
  // Recall finished the upload, so /media has links. Absent on older backends.
  hasRecording?: boolean;
  // A template operation is running for this session right now — a switch resolving
  // a new template's values, or a document being (re)rendered. Present for as long as
  // the job is live; null once it completes or terminally fails.
  //
  // This is a RESUME TOKEN, not a progress predicate. In-flight progress is client
  // state (it starts before any response comes back), but that state dies with the
  // view that owns it and with the app itself — so on load a client re-attaches to
  // whatever this points at instead of showing an idle button over running work.
  // `startedAt` is the job's creation time, for the elapsed caption.
  //
  // Only work the USER STARTED appears here. The automatic post-meeting render is
  // excluded: it runs after every call, and re-attaching to it made the client lock
  // the qualification sheet the user had just opened to read — for the length of the
  // render, while finalizationStatus already said "ready". That render reports itself
  // through the document's own pending state, not through this field.
  activeFillJob?: { jobId: string; startedAt: string } | null;
  isManualAudio: boolean;
  // Real attendee roster, rendered as the people label on the detail header
  // (and, via SessionSummary, the recent-meetings rows). Optional: old/phone
  // sessions omit it.
  participants?: SessionParticipant[];
  // User-given speaker names keyed by the raw transcript speaker id. Applied at
  // render; the stored transcript keeps its original labels. Optional: older
  // backends omit it.
  speakerNames?: Record<string, string>;
  // "viewer" = a teammate shared this meeting with the caller: read-only. Absent
  // (older backends) means "owner".
  access?: "owner" | "viewer";
  // Who owns the meeting. Sent to viewers only.
  owner?: { name: string | null };
  // People saved to this meeting (from "Who did I speak to", or matched by their
  // invite email after the call), oldest first. Viewers see them too. Absent on
  // older backends.
  savedPeople?: SavedPerson[];
  // Where the caller's "Who did I speak to" answer for this meeting lives, so a
  // second press opens it instead of running again. Null when there is none;
  // never sent to viewers.
  peopleAnswer?: { chatSessionId: string; messageId: string } | null;
}

export const USER_MEETING_TITLE_MAX_LENGTH = 200;

export interface RenameSessionRequest {
  userMeetingTitle: string | null;
}

export interface RenameSessionResponse {
  userMeetingTitle: string | null;
}

export const SPEAKER_NAME_MAX_LENGTH = 100;

// PUT /sessions/:sessionId/speaker-names — one speaker at a time; null clears
// that speaker's name. Answers with the whole merged map.
export interface RenameSpeakerRequest {
  speakerId: string;
  name: string | null;
}

export interface RenameSpeakerResponse {
  speakerNames: Record<string, string>;
}

export const USER_NOTES_MAX_BYTES = 256 * 1024;

export interface UpdateSessionNotesRequest {
  userNotes?: TiptapDoc | null;
  userNotesTidied?: TiptapDoc | null;
}

export interface UpdateSessionNotesResponse {
  userNotes: TiptapDoc | null;
  userNotesTidied: TiptapDoc | null;
}

// PUT /sessions/:sessionId — creates a note before any recording, on a
// client-minted id. Answers with SessionDetailResponse.
export interface CreateSessionNoteRequest {
  calendarEvent?: CalendarEvent | null;
  // The New Note window's "Is this an in-person meeting?" tick, saved on the note.
  inPerson?: boolean;
  // The client's IANA zone, so the note's date reads as the user's local day.
  timeZone?: string;
}

// POST /sessions/:sessionId/share-link — mints (or returns the existing)
// reusable public link for a meeting's notes. The optional style picks how the
// public page is dressed; re-posting an existing link with a new style updates
// it (same URL). Omitted fields fall back to the defaults.
export interface CreateSessionShareLinkRequest {
  pattern?: SharedNotesPattern;
  background?: SharedNotesBackground;
  // What the public page exposes: notes, the qualification sheet, or both.
  // Omitted falls back to "notes" (today's behavior).
  scope?: ShareScope;
}

export interface CreateSessionShareLinkResponse {
  // Full public URL, e.g. "https://<site>/n/<token>" — the backend composes it.
  shareUrl: string;
  // The opaque token alone (the URL's secret), for client-side use if needed.
  shareToken: string;
  createdAt: string;
  // When the link stops working (ISO). null only for legacy links minted before
  // expiry existed; all new links get a 30-day window.
  expiresAt: string | null;
  // The saved look, echoed back so the modal can reflect what's stored.
  pattern: SharedNotesPattern;
  background: SharedNotesBackground;
  // The saved scope, echoed back so the modal reflects what's stored.
  scope: ShareScope;
}

// GET /sessions/:sessionId/share-link — authed read of the session's current
// active link so the Share modal can rehydrate on open (and edits then persist to
// the live link). `shareLink` is null when the meeting has no active link — a
// valid 200 result, NOT a 404, since the client throws on any non-2xx.
export interface GetSessionShareLinkResponse {
  shareLink: CreateSessionShareLinkResponse | null;
}

// DELETE /sessions/:sessionId/share-link — revokes the meeting's active link
// (sets revoked_at). `revoked` is false when there was no active link to kill.
export interface RevokeSessionShareLinkResponse {
  revoked: boolean;
}

// One qualification field as exposed on the PUBLIC page: the question and the
// candidate's answer only. Deliberately omits `evidence` (verbatim transcript
// quotes + speaker identity), `origin`, and internal ids — the server strips
// them before this ever leaves the backend, mirroring the notes evidence rule.
export interface SharedQualificationField {
  question: string;
  // Plain text; "N/A" for a not-applicable field with no captured value.
  value: string;
  status?: QualificationFieldStatus;
}

// GET /shared-notes/:token — the public (no-auth) payload rendered by the
// website. Notes are pre-serialized to markdown server-side (evidence stripped).
// `markdown` is empty when the share scope excludes notes; `qualification` is
// present only when the scope includes the sheet.
export interface SharedNotesResponse {
  title: string;
  markdown: string;
  createdAt: string;
  // The sharer-chosen look the public page renders.
  pattern: SharedNotesPattern;
  background: SharedNotesBackground;
  qualification?: SharedQualificationField[];
}

export const QUALIFICATION_FIELD_VALUE_MAX_LENGTH = 4000;

// A recruiter override of a single qualification field. Asserting a value
// implicitly confirms the field, so `status` is optional and defaults to
// "confirmed" server-side when omitted.
export interface UpdateQualificationFieldRequest {
  value: string;
  status?: QualificationFieldStatus;
}

export interface UpdateQualificationFieldResponse {
  field: QualificationFieldState;
}

// Overwrite a set of qualification fields wholesale (matched by fieldId),
// preserving each field's evidence + origin. Used by the chat review's Undo to
// restore the pre-edit state that the agent's edit_qualification replaced — the
// per-field PUT can't do this (it forces origin:"user" and drops evidence).
export interface RestoreQualificationFieldsRequest {
  fields: QualificationFieldState[];
}

export interface RestoreQualificationFieldsResponse {
  fields: QualificationFieldState[];
}

// A saved qualification state for one template (the "shelf"). `templateId` is
// null for the built-in "Default" (no-document) state.
export interface QualificationStateSummary {
  templateId: string | null;
  capturedFieldCount: number;
  totalFieldCount: number;
  updatedAt: string;
}

// Switch the session's active template. `regenerate: true` (only sent by the
// explicit Regenerate action) forces a fresh fill even when a saved state
// exists; default false reactivates a saved state or fills a new one.
export interface SwitchSessionTemplateRequest {
  templateId: string | null;
  regenerate?: boolean;
}

export type SwitchSessionTemplateResponse =
  // `artifact` is the reactivated template's current filled doc (null for a
  // document-less/Default template) — lets a caller preview the reused doc
  // without waiting for a separate refetch.
  | {
      status: "activated";
      templateId: string | null;
      artifact: SessionArtifactDetail | null;
    }
  | { status: "pending"; job: SessionTemplateFillJobDetail };

// Re-fill the active template's document from the CURRENT field values
// (preserving manual edits) — no transcript re-extraction. Always async.
export interface RefillTemplateDocumentResponse {
  job: SessionTemplateFillJobDetail;
}

export interface SessionArtifactDetail {
  artifactId: string;
  kind: SessionArtifactKind;
  fileName: string;
  contentType: string;
  createdAt: string;
  // The template this document was generated for. Null on legacy rows written
  // before artifacts were attributed to a template.
  templateId: string | null;
}

export type SessionTemplateFillJobStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

export interface SessionTemplateFillJobDetail {
  jobId: string;
  sessionId: string;
  templateId: string;
  status: SessionTemplateFillJobStatus;
  // Renders attempted so far. Needed to read `status` correctly: "failed" is the
  // RETRY state, not an outcome — the worker gives up only once this reaches its
  // cap. A client that settles on "failed" alone reports a permanent failure over a
  // job that is about to be retried and usually succeeds.
  attemptCount: number;
  createdAt: string;
  updatedAt: string;
  artifact: SessionArtifactDetail | null;
  errorMessage: string | null;
}

export interface SessionTranscriptEntry {
  eventId?: string;
  languageCode?: string | null;
  provider?: TranscriptProviderMetadata | null;
  providerTranscriptId?: string | null;
  receivedAt: string;
  role?: "user" | "counterpart";
  segmentEndNs?: string;
  segmentIndex: number;
  segmentStartNs?: string;
  speaker?: TranscriptSpeakerMetadata | null;
  text: string;
  words?: TranscriptWord[];
}

export interface UserProfile {
  actorId: string;
  email: string | null;
  fullName: string | null;
  pictureUrl: string | null;
  sendFollowUpEmails: boolean;
  hideInCallFromScreenShare: boolean;
  onboardingCompletedAt: string | null;
  // What the user told us about themselves in Settings. Both feed the identity
  // block every prompt renders, so the assistant knows who it is helping instead
  // of inferring it from the transcript. Null = not set (the default).
  userContext: string | null;
  // A USER_ROLE_IDS slug. Typed as a plain string on the wire so a client running
  // an older build never fails to parse a role added since it shipped; the server
  // validates against the allow-list on write.
  userRole: string | null;
  // Where they said they heard about us, asked once in set-up: one or more
  // REFERRAL_SOURCE_IDS, comma-separated ("google,linkedin"). Null = never
  // answered. Missing on servers from before the field.
  referralSource?: string | null;
  // Set by the sign-in sync (POST /me) only. `workspaceId` is the workspace to
  // open: the token's, else the default. The app refreshes its token into it.
  // `defaultWorkspaceId` is the workspace made for the person, recorded once:
  // the one they can't delete and land in after leaving another.
  workspaceId?: string | null;
  defaultWorkspaceId?: string | null;
}

export interface SyncProfileRequest {
  email: string | null;
  fullName: string | null;
  pictureUrl: string | null;
  // The language the app is running in, one of APP_LANGUAGES. A plain string on
  // the wire, like userRole: the server keeps it only if it knows it. Apps from
  // before languages send nothing.
  language?: string;
}

export interface UpdateProfilePreferencesRequest {
  sendFollowUpEmails?: boolean;
  hideInCallFromScreenShare?: boolean;
  // Per-field-optional, like the toggles above: clients PATCH only what changed.
  // Send null to clear either one.
  userContext?: string | null;
  userRole?: string | null;
  referralSource?: string | null;
}

export interface SessionListResponse {
  sessions: SessionSummary[];
}

export interface SessionDetailResponse {
  session: SessionDetail;
}

export interface SessionTranscriptResponse {
  entries: SessionTranscriptEntry[];
}

// GET /sessions/:sessionId/media — fresh pre-signed links (they expire); 404
// `no_media` when there is none. video null = not filmed (or not ready, see processing).
export interface SessionMediaResponse {
  video: { url: string } | null;
  audio: { url: string } | null;
  // The file to play is still being produced: ask again. Absent on older backends.
  processing?: boolean;
}

// ─── Sharing a meeting with teammates ───
// View-only access for people in the meeting's workspace. Only the owner can
// share, list or remove recipients.
export const WORKSPACE_MEMBERS_PATH = "/workspace/members";
export const SHARED_WITH_ME_PATH = "/shared-with-me";
// Characters, not words: about 80-100 words. The note is stored on every
// recipient's row and sent in each notification.
export const MEETING_SHARE_NOTE_MAX_LENGTH = 500;
export const MEETING_SHARE_MAX_RECIPIENTS = 50;
// New email addresses one person may share to in 24 hours.
export const MEETING_SHARE_EMAILS_PER_DAY = 20;
// How long a share to an address with no account waits for a sign-up.
export const MEETING_SHARE_WAIT_DAYS = 90;

// GET /workspace/members — active members of the token's workspace, caller left out.
export interface WorkspaceMember {
  actorId: string;
  name: string | null;
  email: string | null;
  pictureUrl: string | null;
  // Holds the Admin role. Absent from a backend that predates it.
  isAdmin?: boolean;
}

export interface WorkspaceMembersResponse {
  members: WorkspaceMember[];
}

// POST /sessions/:sessionId/shares. People who already have access are left
// as they are. Answers with MeetingSharesResponse.
export interface ShareMeetingRequest {
  // Teammates. May be empty when emails names someone.
  actorIds: string[];
  // Anyone, in the workspace or not. Each gets an email.
  emails?: string[];
  note?: string | null;
}

// Names come from GET /workspace/members: a recipient who is no longer an
// active member can't open the meeting, so the share window leaves them out.
export interface MeetingShareRecipient {
  // On a share made by address this is the address itself until that person
  // signs up.
  actorId: string;
  sharedAt: string;
  // The address typed, on a share made by address.
  email?: string;
  // Once an account holds a share made by address: that person's name and
  // picture, as their own profile has them.
  name?: string | null;
  pictureUrl?: string | null;
}

// GET/POST /sessions/:sessionId/shares, DELETE /sessions/:sessionId/shares/:actorId:
// who has access now. The delete also takes the address of a share made by
// address in place of :actorId.
export interface MeetingSharesResponse {
  recipients: MeetingShareRecipient[];
}

// GET /sessions/:sessionId/share-lookup?email=: who a typed address is, when a
// verified account holds it. Both null for an address nobody holds.
export interface ShareLookupResponse {
  name: string | null;
  pictureUrl: string | null;
}

export interface SharedMeetingSummary {
  sessionId: string;
  title: string;
  startedAt: string;
  endedAt: string | null;
  // email: the sharer's sign-in address, on a share made by address. Their
  // name is whatever their profile says.
  sharedBy: { name: string | null; email?: string | null };
  note: string | null;
  sharedAt: string;
  // Not opened yet: the dot in "Shared with me".
  unread: boolean;
  // The meeting's notes, as in SessionSummary, for the card's preview. Absent
  // from a backend that predates them.
  userNotes?: TiptapDoc | null;
  userNotesTidied?: TiptapDoc | null;
  // The recipient's own folder for it. Absent from a backend that predates
  // filing, and from 2.2.0, which sends folderIds.
  folderId?: string | null;
  // The folders the recipient sees that hold it.
  folderIds?: string[];
}

// GET /shared-with-me — teammates' shares in the token's workspace and every
// share made to the person's address, newest share first.
export interface SharedWithMeResponse {
  meetings: SharedMeetingSummary[];
}

// ─── Notifications (the bell) ───
// Read from where each piece of news already lives, so a line goes when what
// it's about does (a share removed, a meeting taken out, you off a folder).
// Shares stay on GET /shared-with-me; the app merges the two.
export const NOTIFICATIONS_PATH = "/notifications";
// How far back the bell looks.
export const NOTIFICATIONS_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// `at` is ISO: when the reader could first see it. `by.actorId` tells two
// people apart (the bell folds by it); `by.name` is null for someone with no
// profile, as after deleting their account.
export type AppNotification =
  | {
      kind: "added_to_folder";
      at: string;
      by: { actorId: string; name: string | null };
      folder: { id: string; name: string };
    }
  | {
      // One per meeting; the bell folds them per person, folder and day.
      kind: "meeting_added";
      at: string;
      by: { actorId: string; name: string | null };
      folder: { id: string; name: string };
      meeting: { sessionId: string; title: string };
    }
  | {
      // The meeting's current document, at its latest render, named by the
      // template it filled in.
      kind: "document_ready";
      at: string;
      meeting: { sessionId: string; title: string };
      template: { name: string };
    };

// GET /notifications — for the token's workspace, newest first; empty without one.
export interface NotificationsResponse {
  notifications: AppNotification[];
}

// ─── Folders ───
// Lightweight, per-account groupings for organizing sessions; a note can be in
// many. A folder owns no data: deleting one takes its notes out of it rather
// than deleting them.
export const FOLDERS_PATH = "/folders";
export const FOLDER_NAME_MAX_LENGTH = 100;
// `icon` holds EITHER a Lucide icon key (kebab-case ASCII, e.g. "briefcase") for
// folders created/edited since the icon revamp, OR a legacy emoji glyph for older
// folders not yet re-saved. The two are told apart at render time: an all-ASCII
// `[a-z0-9-]` value is an icon key, anything else (i.e. containing an emoji) is a
// glyph. The cap is generous to allow legacy ZWJ emoji sequences; icon keys are
// far shorter.
export const FOLDER_ICON_MAX_LENGTH = 24;
// `color` is a hex string ("#rrggbb") from the client's curated tint palette,
// used to tint the icon chip. Capped just past a 7-char hex for a little slack.
export const FOLDER_COLOR_MAX_LENGTH = 9;
// A space icon can instead be an uploaded picture, stored inline as a small
// `data:image/...` URL (the client resizes to ~128px before upload). The cap
// bounds a resized icon and rejects unresized full-size uploads.
export const FOLDER_ICON_IMAGE_MAX_LENGTH = 200_000;

// GET /sessions folder filter. Omit the param to get every session; pass a
// folder uuid to scope to it.
export const SESSIONS_FOLDER_QUERY_PARAM = "folderId";

export interface Folder {
  id: string;
  name: string;
  // The folder's icon: a Lucide icon key (kebab-case) or a legacy emoji glyph.
  // See FOLDER_ICON_MAX_LENGTH for how the two are distinguished.
  icon: string | null;
  // Optional uploaded picture, as a `data:image/...` URL. Mutually exclusive
  // with `icon` — setting one clears the other. Renders in place of the icon.
  iconImage: string | null;
  // Hex tint ("#rrggbb") applied to the icon chip. Only meaningful for icon-key
  // icons; null for legacy emoji, uploaded pictures, and un-iconed folders.
  color: string | null;
  // The seeded All notes folder, one per account in each workspace. It holds no
  // notes but lists every one of its owner's; it can't be deleted and nothing
  // is added to it.
  isDefault: boolean;
  // User-controlled sort order in the sidebar (ascending). Set by dragging
  // spaces to reorder them; every folder has one (lower = higher in the list).
  position: number;
  createdAt: string;
  updatedAt: string;
  // Number of notes in it (All notes: all your own, welcome notes aside).
  // Populated by GET /folders; may be omitted on create/rename responses
  // (clients re-list to refresh counts).
  sessionCount?: number;
  // Listed under Shared folders: its owner and `people` see it. Absent = private.
  isShared?: boolean;
  // false = a teammate's shared folder. Absent = the caller's own.
  isOwn?: boolean;
  // Who made it: an actor id, as in WorkspaceMember.
  ownerId?: string;
  // On a shared folder: the actor ids on its list, the owner not among them.
  people?: string[];
}

export interface FolderListResponse {
  folders: Folder[];
}

// The most people one PATCH /folders/:folderId/people may add or remove.
export const FOLDER_PEOPLE_MAX = 200;

// PUT /folders/:folderId/sharing makes a folder private: its whole list goes,
// and everyone's meetings but the owner's leave it. Sharing is by people only.
export interface SetFolderSharingRequest {
  isShared: false;
}

// Also the answer to PATCH /folders/:folderId/people.
export interface SetFolderSharingResponse {
  // As the caller now sees it; null once they no longer can (they left, or
  // made someone else's folder private).
  folder: Folder | null;
}

// PATCH /folders/:folderId/people changes who a folder is shared with, in one
// go. Adds are workspace members; removing someone takes their meetings out of
// the folder, and your own id is leaving. Never the owner. A private folder
// with people added is shared; one with nobody left is private again.
export interface UpdateFolderPeopleRequest {
  add?: string[];
  remove?: string[];
}

export interface CreateFolderRequest {
  name: string;
  // A Lucide icon key or a legacy emoji glyph.
  icon?: string | null;
  // A `data:image/...` URL to use as the icon instead of an icon/emoji.
  iconImage?: string | null;
  // Hex tint for the icon chip ("#rrggbb"), or null.
  color?: string | null;
}

export interface CreateFolderResponse {
  folder: Folder;
}

export interface RenameFolderRequest {
  name: string;
  // A Lucide icon key or a legacy emoji glyph. Omit the key to leave the
  // existing icon untouched; pass null to clear it.
  icon?: string | null;
  // A `data:image/...` URL to use as the icon instead of an icon/emoji. Omit the
  // key to leave the existing icon untouched; pass null to clear it.
  iconImage?: string | null;
  // Hex tint for the icon chip ("#rrggbb"). Omit to leave unchanged; null clears.
  color?: string | null;
}

export interface RenameFolderResponse {
  folder: Folder;
}

export interface DeleteFolderResponse {
  deleted: boolean;
}

// Reorder this account's spaces. `orderedIds` is the full list of folder ids in
// their new top-to-bottom order; the server writes each folder's `position` to
// its index. Returns the re-sorted folders (a FolderListResponse).
export interface ReorderFoldersRequest {
  orderedIds: string[];
}

export interface SessionTemplateFillJobResponse {
  job: SessionTemplateFillJobDetail;
}

// How the desktop app captured this session's audio. Selects which Recall
// diarization strategy the backend asks for:
//   supported_app → the detected meeting window itself is recorded, so Recall's
//                   speaker-timeline diarization (the meeting platform's own
//                   active-speaker events) labels every segment with a REAL
//                   participant.
//   system_audio  → the synthetic whole-desktop "adhoc" window: one mic channel
//                   plus one loopback channel and no participants at all, so the
//                   transcription provider's machine diarization is the only
//                   thing that can separate voices.
// Deliberately NOT inferred from `meetingWindow.platform`: a meeting can be
// detected while the user starts the note some other way (which captures system
// audio), and `platform` is optional, so a detected-but-unclassified meeting
// would silently get the wrong strategy.
export type SessionCaptureMode = "supported_app" | "system_audio";

export interface CreateRecallSdkUploadRequest {
  // Optional on the wire: a client that doesn't send it is treated as
  // system_audio, i.e. exactly the behaviour that shipped before this existed.
  captureMode?: SessionCaptureMode | null;
  meetingWindow: {
    id: string;
    platform?: string | null;
    title?: string | null;
    url?: string | null;
  } | null;
  sessionId: string;
  // true only where filming can't raise the macOS Screen Recording prompt.
  video?: boolean | null;
  // The New Note window's "Is this an in-person meeting?" tick. Only a plain
  // recording acts on it; absent means no.
  inPerson?: boolean | null;
}

export interface CreateRecallSdkUploadResponse {
  sdkUploadId: string;
  uploadToken: string;
}

export const SEARCH_PATH = "/search";
export const CHAT_PATH = "/chat";
// Persisted chat conversations ("Recent" history). A child path of CHAT_PATH so
// it inherits auth; the AI rate limiter is POST-only so these GETs are exempt.
export const CHAT_SESSIONS_PATH = "/chat/sessions";
// Max length of a conversation title (model-generated on the first turn, or
// derived from the first user message).
export const CHAT_TITLE_MAX_LENGTH = 100;
// Max length of ChatRequest.displayText (the short user-visible stand-in for a
// longer instruction — see ChatRequest).
export const CHAT_DISPLAY_TEXT_MAX_LENGTH = 200;
// The persisted user turn of an in-call Quick Help tap. The server's help
// ladder reads earlier "Help me" turns as "that help missed, go deeper", so the
// stored text must be exactly this on every backend and client.
export const CHAT_QUICK_HELP_DISPLAY_TEXT = "Help me";

// ─── Files added to a chat ───
// Uploaded on their own (multipart, field "file") as soon as they're added; the
// turn that carries them sends only their ids. A child of CHAT_PATH, so it
// inherits auth.
export const CHAT_FILES_PATH = "/chat/files";

export type ChatFileKind = "image" | "pdf" | "docx" | "xlsx" | "pptx" | "csv" | "text";

// `pages` is what the file counts against the chat's limit: a PDF's pages, 1 for
// a picture, and one per CHAT_FILE_TEXT_CHARS_PER_PAGE characters of the text the
// AI reads from any other file.
export interface ChatFile {
  id: string;
  name: string;
  kind: ChatFileKind;
  mediaType: string;
  sizeBytes: number;
  pages: number;
}

export interface ChatFileUploadResponse {
  file: ChatFile;
}

// The `error` codes an upload or a turn with files can answer with.
export type ChatFileErrorCode =
  | "unsupported_format"
  | "file_too_large"
  | "file_too_long"
  | "unreadable_file"
  | "chat_files_full"
  // A send named a file that isn't the sender's or was already sent.
  | "chat_file_unavailable";

export const CHAT_FILE_MAX_BYTES = 10 * 1024 * 1024;
export const CHAT_FILES_PER_MESSAGE = 5;
// Per chat, because every file is sent to the AI again on each later turn.
export const CHAT_FILES_MAX_PAGES = 100;
// Pictures and PDFs go to the AI as themselves; other files as the text read
// from them.
export const CHAT_FILE_KINDS_SENT_WHOLE: readonly ChatFileKind[] = ["image", "pdf"];
export function chatFileSentWhole(kind: ChatFileKind): boolean {
  return CHAT_FILE_KINDS_SENT_WHOLE.includes(kind);
}
// Per chat, for the files sent whole: each turn reads them back from storage,
// and they cost the server many times their size in memory while it runs. The
// others weigh nothing there and count by their pages alone. One PDF or picture
// can be no bigger than this either.
export const CHAT_FILES_MAX_PICTURE_PDF_BYTES = 8 * 1024 * 1024;
export const CHAT_FILE_TEXT_CHARS_PER_PAGE = 3000;
// The app redraws pictures to at most this many pixels on the long side.
export const CHAT_FILE_IMAGE_MAX_EDGE = 2000;

// The files a chat accepts, by extension.
export const CHAT_FILE_TYPES: Readonly<
  Record<string, { kind: ChatFileKind; mediaType: string }>
> = {
  png: { kind: "image", mediaType: "image/png" },
  jpg: { kind: "image", mediaType: "image/jpeg" },
  jpeg: { kind: "image", mediaType: "image/jpeg" },
  webp: { kind: "image", mediaType: "image/webp" },
  gif: { kind: "image", mediaType: "image/gif" },
  pdf: { kind: "pdf", mediaType: "application/pdf" },
  docx: {
    kind: "docx",
    mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  },
  xlsx: {
    kind: "xlsx",
    mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  },
  pptx: {
    kind: "pptx",
    mediaType: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  },
  csv: { kind: "csv", mediaType: "text/csv" },
  txt: { kind: "text", mediaType: "text/plain" },
  md: { kind: "text", mediaType: "text/markdown" }
};

// By extension first; the media type only for a name without a known one.
export function chatFileTypeFor(
  name: string,
  mediaType?: string
): { kind: ChatFileKind; mediaType: string } | null {
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  if (extension && CHAT_FILE_TYPES[extension]) {
    return CHAT_FILE_TYPES[extension];
  }
  const media = mediaType?.toLowerCase();
  return Object.values(CHAT_FILE_TYPES).find((type) => type.mediaType === media) ?? null;
}

export const BILLING_PATH = "/billing";
export const BILLING_PRICING_PATH = "/billing/pricing";
export const BILLING_CHECKOUT_PATH = "/billing/checkout";
export const BILLING_CHECKOUT_RESULT_PATH = "/billing/checkout-result";
export const BILLING_PORTAL_PATH = "/billing/portal";
export const BILLING_DETAILS_PATH = "/billing/details";
export const STRIPE_WEBHOOK_PATH = "/webhooks/stripe";
export const WORKOS_WEBHOOK_PATH = "/webhooks/workos";

export type SubscriptionTier = "starter" | "personal" | "business";

export type SubscriptionStatus =
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "trialing"
  | "unpaid"
  | "paused";

export type BillingInterval = "monthly" | "annual";

export interface BillingPriceInfo {
  amount: number;
  currency: string;
  interval: string;
}

export interface BillingTierPricing {
  monthly: BillingPriceInfo | null;
  annual: BillingPriceInfo | null;
}

// A time-limited discount on one plan and billing interval, taken off at
// checkout by itself. Today: the Christmas offer on Business, annual.
export interface BillingOffer {
  tier: "business";
  interval: "annual";
  // Off the first year's price, e.g. 25.
  percentOff: number;
  // The last moment a checkout gets it (ISO).
  endsAt: string;
}

export interface BillingPricing {
  personal: BillingTierPricing;
  business: BillingTierPricing;
  // The running offer, or null. Left out by older servers.
  offer?: BillingOffer | null;
}

export interface BillingState {
  tier: SubscriptionTier;
  status: SubscriptionStatus | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  stripeCustomerId: string | null;
  quantity: number;
  // What a paid plan is billed: monthly or yearly. Left out with no paid plan,
  // when Stripe bills its price some other way or can't be asked, and by
  // older servers.
  interval?: BillingInterval;
  // Set when the resolved billing customer belongs to an organization. Lets
  // clients display "Business · Acme Recruiting" without a separate /org call,
  // and lets desktop clients (whose tokens carry no org claim) still see the
  // plan their org is on, since the user's access tier is the org's tier.
  organizationId: string | null;
  organizationName: string | null;
  // Filled-template downloads the current tier has left this calendar month;
  // null means unlimited (paid tiers). Computed server-side in getBillingState
  // from a per-month counter — the limit value and period logic stay on the
  // backend (internal policy, not a wire contract); only this derived remaining
  // count crosses the wire, so client display + pre-check can't drift.
  documentDownloadsRemaining: number | null;
  // AI actions (chat turns + Copilot prompts, one shared allowance) the current
  // tier has left TODAY; null means unlimited (paid tiers). Daily rather than
  // monthly so a user who exhausts it is unblocked tomorrow instead of for the
  // rest of the month. Same convention as documentDownloadsRemaining: the limit
  // and the period key stay backend-only, only this derived count crosses.
  aiActionsRemaining: number | null;
  // ISO instant when aiActionsRemaining refills; null when unlimited. Sent
  // rather than derived client-side because deriving it would require the
  // client to know the period is daily-and-UTC — exactly the internal policy
  // this convention keeps on the backend.
  aiActionsResetAt: string | null;
  // For each plan, the refusal a purchase of it would get right now, or null.
  // Sent only to someone who can manage the workspace, so a client can say it
  // before the click. Absent means not known: an older server, or it couldn't
  // be worked out.
  purchaseRefusals?: Record<"personal" | "business", CheckoutRefusalReason | null>;
  // Whole recording minutes left in the account's current cycle; null means no
  // limit. Absent means the plan gates are off, or an older server.
  recordingMinutesRemaining?: number | null;
  // ISO instant when recordingMinutesRemaining goes back to the plan's full
  // number. Null when there is no time to give: nothing recorded yet on the
  // free plan, no limit, or the plan ends first. Absent as above. Sent rather
  // than worked out by the client: each account has its own cycle.
  recordingMinutesResetAt?: string | null;
  // ISO instant the workspace's free Business trial ends. Present only while an
  // unpaid trial runs; a plan bought during it is Stripe's own and carries none.
  trialEndsAt?: string;
}

/** Why the backend won't start a purchase. */
export type CheckoutRefusalReason =
  | "workspace_on_business"
  | "teammate_already_pays"
  | "personal_is_for_one_person";

/** The checkout's 422 reply. */
export interface CheckoutRefusedResponse {
  error: CheckoutRefusalReason;
  /** The sentence for the buyer, in English. */
  message: string;
  /** For clients that word the refusal themselves; null when we can't name it. */
  workspaceName: string | null;
}

// ── Billing details (payment method + invoices) ──
// Fetched on-demand from Stripe and rendered; never persisted on our side.

/** Stripe billing-portal deep-link flows we expose. */
export type BillingPortalFlow = "payment_method_update" | "subscription_cancel";

export interface BillingPaymentMethod {
  /** Card network, e.g. "visa", "mastercard". */
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export type BillingInvoiceStatus =
  | "draft"
  | "open"
  | "paid"
  | "uncollectible"
  | "void";

export interface BillingInvoice {
  id: string;
  /** ISO timestamp of the invoice date (Stripe `created`). */
  date: string;
  /** Total in the smallest currency unit (e.g. pence). */
  total: number;
  /** ISO 4217 code, lower-case as Stripe returns it (e.g. "gbp"). */
  currency: string;
  status: BillingInvoiceStatus | null;
  /** Stripe-hosted invoice page; null when Stripe didn't provide one. */
  hostedInvoiceUrl: string | null;
}

/** What Stripe will charge next for a paid plan, in Stripe's own numbers.
 *  Amounts are in the currency's smallest unit. */
export interface BillingNextCharge {
  /** What Stripe will charge: its amount due, after any credit the customer holds. */
  amount: number;
  /** ISO 4217 code, lower-case as Stripe returns it. */
  currency: string;
  /** ISO timestamp of the day Stripe charges it. */
  date: string;
  /** How many members the plan is billed for; 1 on Personal. */
  members: number;
  /** One member for one period. */
  unitAmount: number;
  /** members × unitAmount, worked out by the server so no client multiplies. */
  planAmount: number;
  interval: BillingInterval;
  /** The part of `amount` that is for members who joined or left since the last
   *  bill: above zero for joiners, below zero for leavers, 0 when there are none. */
  memberChangesAmount: number;
  /** Credit the customer already held that Stripe takes off this bill; 0 when
   *  there is none. `amount` is planAmount + memberChangesAmount − this. */
  creditApplied: number;
  /** The card Stripe will charge. Null when it has none, or holds something
   *  that is not a card. */
  card: { brand: string; last4: string } | null;
}

/** The one bill a plan that is set to end is still charged: what is waiting for
 *  members who joined since its last bill. */
export interface BillingLastCharge {
  /** What Stripe will charge, in the currency's smallest unit. Above zero. */
  amount: number;
  currency: string;
  /** ISO timestamp of the day the plan ends and Stripe charges it. */
  date: string;
  /** The card Stripe will charge; null as on `BillingNextCharge`. */
  card: { brand: string; last4: string } | null;
}

/** A bill Stripe tried to collect and could not, and that is still owed. */
export interface BillingOverduePayment {
  /** What is still owed on it, in the currency's smallest unit. */
  amount: number;
  currency: string;
  /** ISO timestamp of the day Stripe first tried to collect it. */
  date: string;
  /** ISO timestamp of Stripe's next try. Null when it has none planned, which
   *  is the case after a decline it won't retry until the card is changed. */
  nextAttempt: string | null;
}

export interface BillingDetails {
  paymentMethod: BillingPaymentMethod | null;
  invoices: BillingInvoice[];
  /** Left out when there is no paid plan, when the plan is set to end, in a
   *  trial or overdue, when Stripe's preview can't be read, and by older servers. */
  nextCharge?: BillingNextCharge;
  /** Sent in place of `nextCharge` for a plan that is set to end and still has
   *  something to pay. */
  lastCharge?: BillingLastCharge;
  /** Sent in place of `nextCharge` while Stripe is retrying a failed payment. */
  overduePayment?: BillingOverduePayment;
}

export type CheckoutResultStatus = "succeeded" | "failed" | "expired";

export interface CheckoutResult {
  status: CheckoutResultStatus;
  tier: "personal" | "business" | null;
  message: string | null;
  createdAt: string;
}

export interface GetCheckoutResultResponse {
  result: CheckoutResult | null;
}

export const WORKSPACE_INVITE_MAX = 50;

export interface CreateOrganizationRequest {
  name: string;
  // Email addresses to invite to the new workspace.
  invite?: string[];
}

export interface CreateOrganizationResponse {
  organizationId: string;
  organizationName: string;
  // Addresses whose invitation wasn't sent. The workspace exists either way.
  invitesFailed?: string[];
}

// POST /org/invitations: invite people into the workspace the caller is in.
// Any member may, except on a workspace with a Business plan, where each join
// is a paid seat: there only an admin can (403 "admin_required").
export interface InviteToOrganizationRequest {
  invite: string[];
}

export interface InviteToOrganizationResponse {
  // Addresses whose invitation wasn't sent.
  invitesFailed: string[];
}

// ─── The admin panel (admin.sorinai.com) ───
// For the admins of the workspace in the token. Every route answers 403
// "admin_required" to anyone else.
export const ORG_ADMIN_PATH = "/org/admin";
export const ORG_ACTIVITY_PATH = "/org/activity";
// DELETE /org/invitations/:id revokes an invitation; POST
// /org/invitations/:id/resend sends it again. Both answer { ok: true }, or 404
// "not_found" for an invitation that isn't this workspace's and waiting.
export const ORG_INVITATIONS_PATH = "/org/invitations";
// DELETE /org/members/:actorId takes someone out of the workspace ({ ok: true }).
// The caller can't remove themself (409 "cannot_remove_self"), nor the last
// admin (409 "last_admin").
export const ORG_MEMBERS_PATH = "/org/members";
export const MY_WORKSPACES_PATH = "/me/workspaces";
// The longest period GET /org/activity answers for, in days.
export const ORG_ACTIVITY_MAX_DAYS = 92;

// The workspace's Business plan: bought, on the free 30-day trial, or neither.
export type BusinessAccess = "business" | "trial" | null;

// GET /org/admin. Answers without Business too, so the panel can offer it.
export interface OrgAdminResponse {
  workspace: { id: string; name: string };
  access: BusinessAccess;
  // When the free trial ends, while access is "trial"; otherwise null.
  trialEndsAt: string | null;
}

// Calls in a period. A call is a recording, not a note typed without one.
export interface ActivityTotals {
  calls: number;
  // The calls' combined length.
  talkSeconds: number;
  // Finished calls whose template caught at least one answer.
  writeUps: number;
  // People in the workspace now who made at least one call.
  activeCallers: number;
}

export interface ActivityMember {
  actorId: string;
  name: string | null;
  email: string | null;
  pictureUrl: string | null;
  isAdmin: boolean;
  calls: number;
  talkSeconds: number;
  writeUps: number;
  // When their latest call started, in any period; null if they've made none.
  lastCallAt: string | null;
}

export interface PendingInvitation {
  id: string;
  email: string;
  invitedAt: string;
  expiresAt: string;
}

export interface ActivityDay {
  // YYYY-MM-DD in the time zone asked for.
  date: string;
  calls: number;
}

export interface TemplateActivity {
  templateId: string;
  calls: number;
}

// GET /org/activity?from&to&compareFrom&compareTo&tz, all times ISO, tz an
// IANA zone such as "Europe/London". 403 "business_required" without Business
// or its trial; 400 "invalid_request" for a bad or too long period.
export interface OrgActivityResponse {
  totals: ActivityTotals;
  previousTotals: ActivityTotals;
  // Everyone in the workspace now, the caller included, with zeros when they
  // made no calls.
  members: ActivityMember[];
  // Calls by people no longer in the workspace; null when there were none.
  formerMembers: Omit<ActivityTotals, "activeCallers"> | null;
  invites: PendingInvitation[];
  // Every day in the period, days without calls included.
  daily: ActivityDay[];
  templates: TemplateActivity[];
}

// GET /org/activity/members/:actorId?from&to&compareFrom&compareTo&tz: one
// person's calls, for the panel's person view. The same period rules and 403
// "business_required" as GET /org/activity; 404 "not_found" for someone who
// isn't in the workspace now.
export const ORG_ACTIVITY_MEMBERS_PATH = "/org/activity/members";

export interface OrgMemberActivityResponse {
  // Who they are, with this period's calls.
  member: ActivityMember;
  previousTotals: Omit<ActivityTotals, "activeCallers">;
  // Every day in the period, days without calls included.
  daily: ActivityDay[];
  templates: TemplateActivity[];
}

export interface MyWorkspace {
  id: string;
  name: string;
  isAdmin: boolean;
}

// GET /me/workspaces: the workspaces the signed-in person is in.
export interface MyWorkspacesResponse {
  workspaces: MyWorkspace[];
}

// Where Stripe sends the browser back after POST /billing/checkout or POST
// /billing/portal, given as `returnTo` in either body. Left out: the desktop
// app's pages on sorinai.com. "admin": the admin panel's Billing page.
export type BillingReturnTo = "admin";

export interface SearchSnippetHighlight {
  start: number;
  end: number;
}

export type SearchResultType = "session" | "template";

// Shared shape across every result kind. The server always supplies a
// display-ready `title` (never null) and an empty `snippetText` when a result
// has no body excerpt to highlight.
interface SearchResultBase {
  id: string;
  title: string;
  subtitle: string | null;
  timestamp: string | null;
  snippetText: string;
  snippetHighlights: SearchSnippetHighlight[];
  relevance: number;
}

export interface SessionSearchResult extends SearchResultBase {
  type: "session";
  // Only on a meeting a teammate shared with the caller.
  sharedBy?: { name: string | null };
}

export interface TemplateSearchResult extends SearchResultBase {
  type: "template";
}

export type SearchResultItem = SessionSearchResult | TemplateSearchResult;

export interface SearchResponse {
  results: SearchResultItem[];
}

export interface ChatRequest {
  // The new user turn. When present the server owns the history — it loads,
  // windows and renders the stored thread itself — and `messages` is ignored.
  message?: string;
  // Deprecated — legacy clients send their full local thread; the server keeps
  // only its last user turn and discards the rest. Accepted for one release so
  // older app builds keep working; new clients send `message` instead.
  // Exactly one of `message` / `messages` must carry the new turn.
  messages?: Array<{ role: "user" | "assistant"; content: string }>;
  // Append to an existing conversation. Omit to start a new one — the server
  // creates it lazily and returns its id on the "done" event.
  chatSessionId?: string;
  // Anchor the conversation to a specific INTERVIEW/meeting session (the id of a
  // SessionDetail / session_records row). When set, the assistant treats that
  // interview as the subject and answers from it by default, while keeping full
  // access to the rest of the corpus for comparison questions. This is the
  // interview id — NOT the conversation id (`chatSessionId`) nor a cited source
  // (`ChatSource.sessionId`). When it names a meeting that is being recorded
  // right now (a draft note with a live session), the turn runs in live mode:
  // low effort, the transcript so far, in-the-room answers. See quickHelp/image.
  anchorSessionId?: string;
  // The folder chip: a Folder id. The turn tells the model which folder it was
  // sent with; a folder the caller can't see is ignored. A meeting chip wins.
  anchorFolderId?: string;
  // Caller-selected model for this turn (from the model picker). Optional for
  // back-compat — the server validates it against its registry and falls back to
  // the chat default when absent/unknown.
  modelId?: AiModelId;
  // Short user-visible stand-in for the new user turn (`message`, or the final
  // user message of legacy `messages`), used by one-tap quick actions whose
  // real message is a longer hidden instruction.
  // The model still sees the full message content for THIS turn; the server
  // persists displayText as the stored user turn instead, so bubbles, replayed
  // history and later turns all carry the short text. ≤
  // CHAT_DISPLAY_TEXT_MAX_LENGTH chars; must be non-empty when present.
  displayText?: string;
  // The client's IANA zone. The server stamps each turn with its own clock;
  // this only decides which calendar day that clock is rendered in. Optional;
  // the server falls back to UTC.
  timeZone?: string;
  // In-call Quick Help: the server supplies the model-facing instruction and
  // persists CHAT_QUICK_HELP_DISPLAY_TEXT as the turn. Only honoured on a live
  // anchor; otherwise the turn runs as the plain `message`, which the client
  // sends as "Help me" so an older backend degrades the same way.
  quickHelp?: boolean;
  // One screenshot riding this turn (the in-call eye). Request-only: never
  // persisted, validated with isCopilotPromptImage, kept only on a live anchor
  // (the chat_session event's hasImage says whether it was).
  image?: CopilotPromptImage;
  // Files added to this turn, by the ids CHAT_FILES_PATH returned (at most
  // CHAT_FILES_PER_MESSAGE). With files, `message` may be empty.
  fileIds?: string[];
  // "Who did I speak to": the server looks up the people on the anchored meeting
  // instead of running a normal turn, and answers with a "people" event. The
  // client sends the button's words as `message` and `displayText`, so an older
  // backend answers them as a plain question. Honoured only on a finished
  // meeting the caller owns.
  peopleLookup?: boolean;
}

// A cited source attached to a persisted assistant turn. Mirrors the live
// "source" stream event shape so persisted and streamed sources are identical.
// Discriminated on `kind`: a "session" source references one of the recruiter's
// own interview transcripts (the original shape); a "web" source is a page
// consulted via web search. Persisted rows written before `kind` existed have no
// discriminant — readers MUST treat a missing `kind` as "session".
export type ChatSource =
  | {
      kind: "session";
      sessionId: string;
      startedAt: string;
      endedAt: string;
      snippet: string;
    }
  | {
      kind: "web";
      url: string;
      title: string;
    };

export type ChatStreamEvent =
  | { type: "delta"; content: string }
  | { type: "status"; message: string }
  | ({ type: "source" } & ChatSource)
  // The conversation this turn is being written to, announced before any
  // content. The row is committed before the stream opens, so sending it first
  // means a turn that dies mid-stream — a terminal error, a dropped connection,
  // a body that just ends — still leaves the client holding the id, and the
  // retry appends to the same conversation instead of orphaning it.
  | {
      type: "chat_session";
      chatSessionId: string;
      // True when the request's `image` rides this turn to the model. Absent
      // or false (older backend, non-live anchor, live mode switched off) means
      // the screenshot was dropped, so the client can caption it as such.
      hasImage?: boolean;
    }
  | {
      type: "done";
      sources: ChatSource[];
      // The same id `chat_session` already announced, kept for clients that
      // only learn it here.
      chatSessionId: string;
    }
  // Terminal failure mid-stream — the server closes the stream after this
  // without a "done", so the client must finalize the message itself.
  | { type: "error"; message: string }
  // The agent used the edit_notes tool to change the anchored meeting's notes:
  // the Enhanced notes, or the user's own notes on a not-yet-recorded or live
  // note (see `target`). Carries the freshly persisted doc (null when the edit
  // emptied it) so the notepad adopts it via applyUserNotesTidiedOverride. Not
  // terminal — the stream continues; tidiedAt is the persisted timestamp.
  | {
      type: "notes_updated";
      sessionId: string;
      doc: TiptapDoc | null;
      tidiedAt: string;
      // Paths of the blocks this edit produced (replaced/inserted), in the new
      // doc's enumeration — [topIdx] or [topIdx, listItemIdx]. The notepad sweeps
      // exactly these. Empty when the edit only removed blocks or emptied the doc.
      changedBlocks: number[][];
      // Which notepad `doc` belongs to. Absent means the Enhanced notes;
      // "original" is an edit to a not-yet-recorded note, whose notepad is the
      // user's own notes.
      target?: "original" | "enhanced";
      // Live anchor only: the same edit as block changes for the in-call editor
      // to apply by signature match (CopilotNotesEditChange semantics; the server
      // persists nothing for a live edit). When present a live notepad applies
      // these and must NOT adopt `doc` whole.
      changes?: CopilotNotesEditChange[];
    }
  // The agent used edit_qualification to change the anchored meeting's
  // qualification sheet answers. Carries the full new state of each changed field
  // (value/status/evidence/origin) so the sheet adopts them live via
  // applyQualificationFieldOverride and can snapshot the prior values for Undo.
  // Not terminal — the stream continues; updatedAt is the persisted timestamp.
  | {
      type: "qualification_updated";
      sessionId: string;
      // The fields the merge engine actually changed, in full. Empty when the
      // model's operations produced no net change (e.g. every quote was dropped).
      updatedFields: QualificationFieldState[];
      // Ids of those fields, so the sheet knows exactly which rows to sweep.
      changedFieldIds: string[];
      updatedAt: string;
    }
  // The answer streamed so far this iteration is being retracted: the model
  // emitted submit_answer alongside other pending tools, so its answer is
  // deferred and re-streams cleanly next iteration. The client resets the
  // accumulated answer text so it isn't duplicated.
  | { type: "answer_reset" }
  // The agent used create_template and the template is saved: the panel offers
  // to open it. Not terminal.
  | { type: "template_created"; templateId: string; name: string }
  // The "Who did I speak to" answer of a peopleLookup turn, sent once before
  // "done". `messageId` is the stored assistant turn the card routes name.
  | { type: "people"; messageId: string; answer: PeopleAnswer };

// ─── Chat session history ───
// One persisted conversation. Drives the "Recent" list.
export interface ChatSessionSummary {
  id: string;
  // Null until the first turn's title is generated; clients fall back to a
  // placeholder ("New chat").
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

// One persisted turn within a conversation.
export interface PersistedChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  // Present only on assistant turns that cited sessions.
  sources?: ChatSource[];
  // The meeting attached when this user turn was sent. Absent on assistant
  // turns and on turns sent before per-turn anchors were persisted. `title` is
  // the meeting's display title as resolved at send time, so a later rename
  // does not rewrite history — clients render it as stored rather than
  // re-resolving the session.
  anchor?: { sessionId: string; title: string };
  // The files the user added to this turn.
  files?: ChatFile[];
  // The "Who did I speak to" answer this assistant turn carries; clients show it
  // as cards in place of `content`.
  people?: PeopleAnswer;
  createdAt: string;
}

// Upper bound on how many sessions the list endpoint returns in one response
// (and its default when no `limit` is given). Caps the "fetch all" payload.
export const CHAT_SESSIONS_MAX_LIMIT = 500;

export interface ChatSessionListResponse {
  chats: ChatSessionSummary[];
}

export interface ChatSessionDetailResponse {
  chat: ChatSessionSummary;
  messages: PersistedChatMessage[];
}

export interface DeleteChatSessionResponse {
  deleted: boolean;
}

// User-initiated rename of a conversation. Unlike sessions (which keep a
// separate AI/user title pair) a chat has a single `title`, so rename always
// sets a non-empty value — never clears it back to the "New chat" placeholder.
export interface RenameChatSessionRequest {
  title: string;
}

export interface RenameChatSessionResponse {
  title: string;
}

// ─── Who did I speak to ──────────────────────────────────────────────────────
// The people on a meeting: found by the "Who did I speak to" button (an answer
// shown in the chat as cards, each confirmed with one click), or matched by
// their invite email after the call. Saved people belong to the meeting.

// One public professional profile the search found.
export interface PeopleProfile {
  name: string;
  title: string | null;
  company: string | null;
  location: string | null;
  linkedinUrl: string;
  photoUrl: string | null;
  // One short line on what from the call agrees with this profile.
  why: string | null;
}

// match = one profile fits; choose = several with that name and the call
// doesn't say which; needs_name = no name was said; not_found = nobody fits.
export type PeopleResult = "match" | "choose" | "needs_name" | "not_found";

// Which part of a person's card shows: the answer itself ("suggest"), the other
// people with that name after "Not them" ("others"), or the name box.
export type PeopleCardView = "suggest" | "others" | "name_box";

export interface PeopleAnswerPerson {
  // Stable within its answer; the card routes name it.
  id: string;
  // Who they were on the call: their participant name, or a role when no name
  // was given.
  label: string;
  // A short role from the call ("HR at the client"): the card's title when no
  // name was said.
  role: string | null;
  result: PeopleResult;
  // match: one profile. choose: up to three, closest to the call first.
  profiles: PeopleProfile[];
  // The other people with the matched name, closest first, for "Not them".
  others: PeopleProfile[];
  // needs_name / not_found: what was heard about them, in a few words.
  heard: string | null;
  view: PeopleCardView;
  // What the user last typed in the name box; set once they press Find.
  typedName: string | null;
  saved: { savedPersonId: string; linkedinUrl: string } | null;
}

export interface PeopleAnswer {
  // The meeting the answer is about.
  sessionId: string;
  people: PeopleAnswerPerson[];
}

export type SavedPersonSource = "confirmed" | "email";

export interface SavedPerson {
  id: string;
  name: string;
  title: string | null;
  company: string | null;
  location: string | null;
  linkedinUrl: string;
  photoUrl: string | null;
  // The participant name (or role) this person stands in for in the people
  // list. Null when it matched no name on the call.
  callLabel: string | null;
  source: SavedPersonSource;
  // Their work email: the invite's, or one found from their LinkedIn link and
  // checked as deliverable. Null until one is found, or when none is.
  email: string | null;
  createdAt: string;
}

// POST /sessions/:sessionId/people: save one profile from an answer card
// ("That's them", or a pick).
export interface SavePersonRequest {
  messageId: string;
  personId: string;
  linkedinUrl: string;
}

export interface SavePersonResponse {
  person: SavedPerson;
  card: PeopleAnswerPerson;
}

// DELETE /sessions/:sessionId/people/:savedPersonId: Undo on a card, or Remove
// in the people list. `card` is the answer card it came from, back as it was
// before saving; null for someone matched by email.
export interface RemoveSavedPersonResponse {
  removed: boolean;
  card: PeopleAnswerPerson | null;
}

// POST /sessions/:sessionId/people/card: "Not them" / "None of these".
export interface SetPeopleCardViewRequest {
  messageId: string;
  personId: string;
  view: PeopleCardView;
}

// POST /sessions/:sessionId/people/find: the name box. Looks up that one person
// by the name the user typed (plus where they work, if they added it).
export interface FindPersonRequest {
  messageId: string;
  personId: string;
  name: string;
}

export interface PeopleCardResponse {
  card: PeopleAnswerPerson;
}

// Longest name-box entry FindPersonRequest.name accepts.
export const PEOPLE_FIND_NAME_MAX_LENGTH = 120;

// GET /people: everyone saved to the meetings the caller can open (theirs,
// shared with them, in a shared folder they're on), one entry per LinkedIn page.
export const PEOPLE_PATH = "/people";

// One meeting a saved person was on, with what its row on the People page draws.
export interface PersonMeeting
  extends Pick<
    SessionSummary,
    | "id"
    | "startedAt"
    | "endedAt"
    | "meetingTitle"
    | "userMeetingTitle"
    | "counterpartName"
    | "calendarEvent"
    | "participants"
    | "folderIds"
  > {
  // Someone else's meeting the caller can open: whose it is. Null: the caller's own.
  sharedBy: { name: string | null } | null;
}

// One person, however many meetings they were saved to. Their details come
// from the latest save; their email is the latest one found.
export interface PeopleListEntry {
  // Their LinkedIn link written one way, so two spellings of it are one person.
  key: string;
  name: string;
  title: string | null;
  company: string | null;
  location: string | null;
  linkedinUrl: string;
  photoUrl: string | null;
  email: string | null;
  // Newest first.
  meetings: PersonMeeting[];
}

// Ordered by the last time each was met, newest first.
export interface PeopleListResponse {
  people: PeopleListEntry[];
}

// ─── Issue reports ───────────────────────────────────────────────────────────
// In-app "Report an issue" surface (Microsoft Store policy 11.16: users must be
// able to report inappropriate AI content to the developer). Reports are emailed
// to the team inbox — there is no DB record in v1.
export const ISSUE_REPORTS_PATH = "/issue-reports";
// Free-text `details` cap (matches the marketing contact form).
export const ISSUE_REPORT_DETAILS_MAX_LENGTH = 4000;
// Cap on the reported assistant message body. Clients slice to this before
// sending; the server rejects anything longer.
export const ISSUE_REPORT_MESSAGE_MAX_LENGTH = 20_000;

// Why a chat assistant message was thumbed down. Runtime arrays so the app
// renders the same options the backend validates against.
export const CHAT_MESSAGE_ISSUE_REASONS = [
  "not_accurate",
  "wrong_meeting_context",
  "incomplete",
  "inappropriate",
  "other"
] as const;
export type ChatMessageIssueReason = (typeof CHAT_MESSAGE_ISSUE_REASONS)[number];
export function isChatMessageIssueReason(
  value: unknown
): value is ChatMessageIssueReason {
  return (CHAT_MESSAGE_ISSUE_REASONS as readonly unknown[]).includes(value);
}

// Reasons for the general "Report an issue" form (Help modal).
export const GENERAL_ISSUE_REASONS = [
  "bug",
  "recording_transcript",
  "inappropriate_ai_content",
  "billing_account",
  "other"
] as const;
export type GeneralIssueReason = (typeof GENERAL_ISSUE_REASONS)[number];
export function isGeneralIssueReason(value: unknown): value is GeneralIssueReason {
  return (GENERAL_ISSUE_REASONS as readonly unknown[]).includes(value);
}

// Reporter's build, for triage. Populated by the app from __APP_VERSION__ and
// the Electron platform (the same values the old Help-modal mailto carried).
export interface IssueReportClient {
  appVersion: string;
  platform: string;
}

export type IssueReportKind = IssueReportRequest["kind"];

export type IssueReportRequest =
  | {
      kind: "chat_message";
      // The conversation the message belongs to. Optional for resilience; when
      // present it must be the caller's own chat (404 otherwise).
      chatSessionId?: string;
      // The assistant turn being reported, verbatim.
      // ≤ ISSUE_REPORT_MESSAGE_MAX_LENGTH.
      messageContent: string;
      reason?: ChatMessageIssueReason;
      // Optional free text. ≤ ISSUE_REPORT_DETAILS_MAX_LENGTH.
      details?: string;
      client?: IssueReportClient;
    }
  | {
      kind: "general";
      reason?: GeneralIssueReason;
      // Required, non-empty. ≤ ISSUE_REPORT_DETAILS_MAX_LENGTH.
      details: string;
      client?: IssueReportClient;
    };

export interface IssueReportResponse {
  ok: true;
}
