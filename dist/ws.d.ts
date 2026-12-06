import type { CalendarEvent } from "./calendar.js";
import type { TiptapNode } from "./http.js";
export declare const PROTOCOL_VERSION = "2026-04-01";
export declare const WEBSOCKET_PATH = "/ws";
export declare const CLIENT_MESSAGE_TYPES: {
    readonly SESSION_START: "session:start";
    readonly TRANSCRIPT_PARTICIPANT_INGEST: "transcript_participant_ingest";
    readonly TRANSCRIPT_INGEST_PARTIAL: "transcript_ingest:partial";
    readonly TRANSCRIPT_INGEST_FINAL: "transcript_ingest:final";
    readonly SESSION_STOP: "session:stop";
    readonly SESSION_PING: "session:ping";
    readonly SESSION_RESUME: "session:resume";
};
export declare const SERVER_MESSAGE_TYPES: {
    readonly SESSION_STARTED: "session:started";
    readonly TRANSCRIPT_FINAL: "transcript:final";
    readonly QUALIFICATION_STATE: "qualification:state";
    readonly SESSION_ERROR: "session:error";
    readonly SESSION_ENDED: "session:ended";
    readonly SESSION_ARTIFACT_STATUS: "session:artifact_status";
    readonly SESSION_PONG: "session:pong";
    readonly MEETING_SHARED: "meeting:shared";
    readonly FOLDER_ADDED: "folder:added";
    readonly TEMPLATE_ADDED: "template:added";
};
export declare const CAPTURE_TRANSPORTS: {
    readonly RECALL_DESKTOP_SDK: "recall_desktop_sdk";
};
export interface SessionStartMessage {
    type: typeof CLIENT_MESSAGE_TYPES.SESSION_START;
    sessionId: string;
    startedAt: string;
    captureConfig: CaptureConfig;
    calendarContext?: CalendarEvent | null;
    timeZone?: string;
}
export interface RecallDesktopSdkCaptureConfig {
    transport: typeof CAPTURE_TRANSPORTS.RECALL_DESKTOP_SDK;
}
export type CaptureConfig = RecallDesktopSdkCaptureConfig;
export type CaptureTransport = (typeof CAPTURE_TRANSPORTS)[keyof typeof CAPTURE_TRANSPORTS];
export interface SessionStopMessage {
    type: typeof CLIENT_MESSAGE_TYPES.SESSION_STOP;
    sessionId: string;
    endedAt: string;
    reason?: string;
}
export interface SessionPingMessage {
    type: typeof CLIENT_MESSAGE_TYPES.SESSION_PING;
    sessionId?: string;
    sentAt: string;
}
export interface SessionResumeMessage {
    type: typeof CLIENT_MESSAGE_TYPES.SESSION_RESUME;
    sessionId: string;
    resumedAt: string;
}
export interface TranscriptSpeakerMetadata {
    email?: string | null;
    id: string;
    isHost?: boolean;
    name?: string | null;
    platform?: string | null;
    extraData?: Record<string, unknown> | null;
}
export type RecallParticipantMetadata = TranscriptSpeakerMetadata;
export interface TranscriptWord {
    endRelativeSeconds?: number | null;
    startRelativeSeconds?: number | null;
    text: string;
}
export interface TranscriptProviderMetadata {
    eventType: string;
    name: "recall";
    rawPayload?: Record<string, unknown> | null;
}
interface TranscriptMessageBase {
    eventId: string;
    languageCode?: string | null;
    provider?: TranscriptProviderMetadata | null;
    providerTranscriptId?: string | null;
    receivedAt: string;
    segmentEndNs?: string;
    segmentStartNs?: string;
    speaker?: TranscriptSpeakerMetadata | null;
    source: TranscriptSource;
    text: string;
    words?: TranscriptWord[];
}
interface TranscriptIngestMessageBase extends TranscriptMessageBase {
    sessionId: string;
}
export interface TranscriptIngestPartialMessage extends TranscriptIngestMessageBase {
    type: typeof CLIENT_MESSAGE_TYPES.TRANSCRIPT_INGEST_PARTIAL;
}
export interface TranscriptIngestFinalMessage extends TranscriptIngestMessageBase {
    type: typeof CLIENT_MESSAGE_TYPES.TRANSCRIPT_INGEST_FINAL;
}
export interface TranscriptParticipantIngestMessage {
    type: typeof CLIENT_MESSAGE_TYPES.TRANSCRIPT_PARTICIPANT_INGEST;
    eventId: string;
    participant: TranscriptSpeakerMetadata;
    present: boolean;
    provider?: TranscriptProviderMetadata | null;
    receivedAt: string;
    sessionId: string;
}
export type CopilotIntent = "ask" | "help";
export declare const COPILOT_PROMPT_IMAGE_MAX_BASE64_CHARS = 400000;
export interface CopilotPromptImage {
    mediaType: "image/jpeg";
    base64: string;
}
export type ClientMessage = SessionStartMessage | TranscriptParticipantIngestMessage | TranscriptIngestPartialMessage | TranscriptIngestFinalMessage | SessionStopMessage | SessionPingMessage | SessionResumeMessage;
export interface SessionStartedMessage {
    type: typeof SERVER_MESSAGE_TYPES.SESSION_STARTED;
    sessionId: string;
    startedAt: string;
    protocolVersion: typeof PROTOCOL_VERSION;
}
export interface TranscriptFinalMessage extends TranscriptMessageBase {
    type: typeof SERVER_MESSAGE_TYPES.TRANSCRIPT_FINAL;
    sessionId: string;
    segmentIndex: number;
}
export type TranscriptSource = "input_audio" | "model_response";
export type QualificationFieldStatus = "missing" | "partial" | "confirmed" | "not_applicable";
export interface CopilotNotesEditChange {
    path: number[] | null;
    matchNode: TiptapNode | null;
    replaceWith: TiptapNode[] | null;
    insertAfter: TiptapNode[];
}
export interface QualificationFieldEvidence {
    snapshotId: string;
    segmentIndex: number;
    speakerLabel: string | null;
    speakerId?: string | null;
    quote: string;
    receivedAt: string;
}
export interface QualificationFieldState {
    fieldId: string;
    question: string;
    value: string;
    status: QualificationFieldStatus;
    evidence: QualificationFieldEvidence[];
    lastUpdatedAt: string | null;
    origin?: "ai" | "user";
}
export interface QualificationStateMessage {
    type: typeof SERVER_MESSAGE_TYPES.QUALIFICATION_STATE;
    sessionId: string;
    updatedAt: string;
    version: number;
    source: "primary" | "initialize";
    fields: QualificationFieldState[];
}
export interface SessionErrorMessage {
    type: typeof SERVER_MESSAGE_TYPES.SESSION_ERROR;
    sessionId?: string;
    code: "invalid_message" | "rate_limit_exceeded" | "session_conflict" | "session_evicted" | "no_active_session" | "resume_unavailable" | "unsupported_message" | "update_required" | "recording_minutes_used_up";
    message: string;
}
export type SessionArtifactKind = "filled_template";
export interface SessionArtifactRef {
    artifactId: string;
    kind: SessionArtifactKind;
    fileName: string;
}
export interface SessionEndedMessage {
    type: typeof SERVER_MESSAGE_TYPES.SESSION_ENDED;
    sessionId: string;
    endedAt: string;
    reason: "client_stop" | "socket_closed";
    templateArtifactStatus?: "not_requested" | "pending" | "ready" | "failed";
    artifacts?: SessionArtifactRef[];
}
export interface SessionArtifactStatusMessage {
    type: typeof SERVER_MESSAGE_TYPES.SESSION_ARTIFACT_STATUS;
    sessionId: string;
    occurredAt: string;
    status: "pending" | "values_ready" | "ready" | "failed";
    artifact?: SessionArtifactRef;
    message?: string;
}
export interface SessionPongMessage {
    type: typeof SERVER_MESSAGE_TYPES.SESSION_PONG;
    sessionId?: string;
    receivedAt: string;
}
export interface MeetingSharedMessage {
    type: typeof SERVER_MESSAGE_TYPES.MEETING_SHARED;
    sessionId: string;
    organizationId: string;
    title: string;
    sharedBy: {
        name: string | null;
        email?: string | null;
    };
    note: string | null;
    sharedAt: string;
}
export interface FolderAddedMessage {
    type: typeof SERVER_MESSAGE_TYPES.FOLDER_ADDED;
    organizationId: string;
    folderId: string;
}
export interface TemplateAddedMessage {
    type: typeof SERVER_MESSAGE_TYPES.TEMPLATE_ADDED;
    organizationId: string | null;
    templateId: string;
}
export type ServerMessage = SessionStartedMessage | TranscriptFinalMessage | QualificationStateMessage | SessionErrorMessage | SessionEndedMessage | SessionArtifactStatusMessage | SessionPongMessage | MeetingSharedMessage | FolderAddedMessage | TemplateAddedMessage;
export declare function isClientMessage(value: unknown): value is ClientMessage;
export declare function isCalendarEvent(value: unknown): value is CalendarEvent;
export declare function isCopilotPromptImage(value: unknown): value is CopilotPromptImage;
export {};
