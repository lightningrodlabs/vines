import {ActionId, AnyId, DnaId, EntryId} from "@ddd-qc/lit-happ";
import {AgentId} from "@ddd-qc/cell-proxy";
import {DM_SUBJECT_TYPE_NAME, SEMANTIC_TOPIC_TYPE_NAME} from "./bindings/threads.types";
import {WAL} from "@theweave/api";
import {NotifiableEvent, ThreadsNotification} from "./viewModels/threads.materialize";
import {HoloHashB64} from "@holochain/client";
import type {ThreadsZvm} from "./viewModels/threads.zvm";

// export type ViewFileEvent = {
//   dnaId: DnaId,
//   manifestEh: EntryId,
// }

export type FavoritesEvent = {
  beadAh: ActionId,
  canAdd: boolean,
}

export type ViewEmbedEvent = {
  blobUrl: string,
  mime: string,
  /** Shown as the viewer's title. */
  name?: string,
}

export type MicEvent = {
  blob: any,
  canSend: boolean,
}

export type ShowEmojiEvent = {
  bead: ActionId,
  x: number,
  y: number,
}

export interface VinesInputEvent {
  ppAh: ActionId,
  agent?: AgentId,
  text: string | undefined,
  file?: File,
  wal?: WAL,
}


/** */
export type EditTopicRequest = {
  topicHash: ActionId,
  subjectName: string,
}


/** */
export type CommentRequest = {
  maybeCommentThread: ActionId | null,
  subjectHashB64: HoloHashB64,
  subjectType: string,
  subjectName: string,
  viewType: string,
}


/** */
export enum SpecialSubjectType {
  Asset = "Asset",
  Applet = "Applet",
  AgentPubKey = DM_SUBJECT_TYPE_NAME,
  ParticipationProtocol = "ParticipationProtocol",
  SubjectType = "SubjectType", // A subjectType can be a subject type
  /** Vines */
  SemanticTopic = SEMANTIC_TOPIC_TYPE_NAME,
  TextBead = "TextBead",
  AnyBead = "AnyBead",
  EntryBead = "EntryBead",
  EncryptedBead = "EncryptedBead",
  /** Feed */
  Post = "Post",
}


export type HideEvent = {
  address: AnyId, // Action = pp or Topic ; AgentId dm
  type: string,
  hide: boolean
  threadsZvms?: ThreadsZvm[], // unified view: those of the groups it is in
}

export type ShowRulesEvent = {
  ppAh: ActionId,
  x: number,
  y: number,
}

export type ShowProfileEvent = {
  agentId: AgentId,
  x: number,
  y: number,
}


export type JumpEvent = {
  type: MainViewType,
  thread?: ActionId,
  bead?: ActionId,
  agent?: AgentId,
  dnaId?: DnaId, // unified view: the group the thread is in
  title?: string, // unified view: the person's names in all groups
  history: boolean | undefined,
}


export enum MainViewType {
  Favorites = "Favorites",
  Files = "Files",
  Thread = "Thread",
  MultiThread = "MultiThread",
}

/** */
export function notification2JumpEvent(notif: ThreadsNotification): CustomEvent<JumpEvent> {
  //console.debug("notification2JumpEvent()", notif);
  let detail: JumpEvent = {
    type: MainViewType.Thread,
    history: undefined,
  };
  if (   NotifiableEvent.Fork === notif.event
      || NotifiableEvent.NewDmThread === notif.event
      || NotifiableEvent.Banned === notif.event) {
    detail.thread = notif.content;
  } else {
    detail.bead = notif.content;
  }
  return new CustomEvent<JumpEvent>('jump', {detail, bubbles: true, composed: true});
}


/** */
export function beadJumpEvent(bead: ActionId): CustomEvent<JumpEvent> {
  return new CustomEvent<JumpEvent>('jump', {
    detail: {bead, type: MainViewType.Thread, history: undefined},
    bubbles: true,
    composed: true
  });
}

export function threadJumpEvent(ah: ActionId, history?: boolean, dnaId?: DnaId): CustomEvent<JumpEvent> {
  return new CustomEvent<JumpEvent>('jump', {
    detail: {thread: ah, type: MainViewType.Thread, history, dnaId},
    bubbles: true,
    composed: true
  });
}

/** Asks <vines-app> to get what is new from the network, in all groups that it shows */
export function syncEvent(): CustomEvent<null> {
  return new CustomEvent<null>('sync', {detail: null, bubbles: true, composed: true});
}

/** Unified view: asks <vines-app> to make this group the current one */
export function selectGroupEvent(dnaId: DnaId): CustomEvent<DnaId> {
  return new CustomEvent<DnaId>('select-group', {detail: dnaId, bubbles: true, composed: true});
}


/** Unified view: a conversation in one group, and maybe a message in it to reply to */
export type GroupThread = {dnaId: DnaId, thread: ActionId, replyTo?: ActionId};

/** Unified view: asks <vines-page> to send to this group, in the open conversation */
export function selectGroupThreadEvent(detail: GroupThread): CustomEvent<GroupThread> {
  return new CustomEvent<GroupThread>('select-group-thread', {detail, bubbles: true, composed: true});
}

export function multiJumpEvent(thread: ActionId, agent: AgentId, dnaId?: DnaId, title?: string): CustomEvent<JumpEvent> {
  return new CustomEvent<JumpEvent>('jump', {
    detail: {
      thread,
      agent,
      dnaId,
      title,
      type: MainViewType.MultiThread,
      history: undefined
    }, bubbles: true, composed: true
  });
}

export function favoritesJumpEvent(): CustomEvent<JumpEvent> {
  return new CustomEvent<JumpEvent>('jump', {
    detail: {type: MainViewType.Favorites, history: undefined},
    bubbles: true,
    composed: true
  });
}

export function filesJumpEvent(): CustomEvent<JumpEvent> {
  return new CustomEvent<JumpEvent>('jump', {
    detail: {type: MainViewType.Files, history: undefined},
    bubbles: true,
    composed: true
  });
}

export function favoritesEvent(beadAh: ActionId, canAdd: boolean): CustomEvent<FavoritesEvent> {
  return new CustomEvent<FavoritesEvent>('favorites', {detail: {beadAh, canAdd}, bubbles: true, composed: true});
}

export function viewFileEvent(/*dnaId: DnaId,*/ manifestEh: EntryId): CustomEvent<EntryId> {
  return new CustomEvent<EntryId>('view-file', {detail: manifestEh, bubbles: true, composed: true});
}
