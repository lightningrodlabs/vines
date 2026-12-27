import {ActionId, DnaId} from "@ddd-qc/cell-proxy";
import {msg} from "@lit/localize";
import {
  latestThreadName,
  parseSearchInput,
  SearchParameters,
  SpecialSubjectType,
  TextBeadMat,
  Thread,
  ThreadsDvm,
} from "@vines/elements";


/** A message that passed the search filters */
export interface SearchedBead {
  ahB64: string,
  text: string,
  /** Creation time, in microseconds */
  time: number,
}

/** A thread that a search looks at, with the messages in it that matched */
export interface SearchedThread {
  ppAhB64: string,
  name: string,
  /** Time of the thread's newest known message, or its creation time, in microseconds */
  lastModified: number,
  beads: SearchedBead[],
}

/** What one Vines cell holds for a search */
export interface CellSearch {
  dnaId: DnaId,
  /** The plain words of the search, without the "from:" and other filters */
  keywords: string[],
  threads: SearchedThread[],
}


/** True for the thread that holds the later versions of an edited message. It is not a thread that a person opens */
function isEditThread(thread: Thread): boolean {
  return thread.pp.subject.typeName == SpecialSubjectType.TextBead && thread.pp.purpose == "EDIT";
}


/** Name of a thread as a search result shows it */
function threadName(dvm: ThreadsDvm, ppAh: ActionId): string | undefined {
  const perspective = dvm.threadsZvm.perspective;
  const thread = perspective.threads.get(ppAh);
  if (!thread) return undefined;
  if (thread.pp.subject.typeName == SpecialSubjectType.AgentPubKey) {
    for (const [agentId, dmPpAh] of perspective.dmAgents.entries()) {
      if (dmPpAh.equals(ppAh)) {
        const profile = dvm.profilesZvm.perspective.getProfile(agentId);
        return `${msg("Direct messages")}: ${profile ? profile.nickname : agentId.short}`;
      }
    }
    return msg("Direct messages");
  }
  return latestThreadName(thread.title, thread.pp, dvm.threadsZvm);
}


/**
 * The threads of one Vines cell that a search looks at, with their matching messages.
 * With only plain words in the search, every thread is in the list, so that a caller can match thread names.
 * Deleted threads are left out. An edited message is searched in its latest text.
 * The messages are those this agent already loaded.
 */
export function searchThreads(dvm: ThreadsDvm, searchFilter: string): CellSearch {
  const perspective = dvm.threadsZvm.perspective;
  const parameters: SearchParameters = parseSearchInput(searchFilter, dvm.profilesZvm.perspective);
  const keywords = parameters.keywords ?? [];
  const byThread: Map<string, SearchedThread> = new Map();
  const threadOf = (ppAh: ActionId): SearchedThread | undefined => {
    let found = byThread.get(ppAh.b64);
    if (!found) {
      const name = threadName(dvm, ppAh);
      const thread = perspective.threads.get(ppAh);
      if (name === undefined || !thread) return undefined;
      const lastModified = Math.max(thread.creationTime, thread.beadLinksTree.end?.key ?? 0);
      found = {ppAhB64: ppAh.b64, name, lastModified, beads: []};
      byThread.set(ppAh.b64, found);
    }
    return found;
  };
  /** Thread names match plain words only: a search with an author or a date is about messages */
  const onlyKeywords = Object.keys(parameters).every((key) => key == "keywords" || key == "canSearchHidden");
  if (keywords.length && onlyKeywords) {
    for (const [ppAh, thread] of perspective.threads.entries()) {
      if (!perspective.deletedThreads.has(ppAh.b64) && !isEditThread(thread)) threadOf(ppAh);
    }
  }
  for (const [foundAh, foundInfo] of perspective.searchTextBeads(parameters)) {
    let beadAh = foundAh;
    let ppAh = foundInfo.bead.ppAh;
    const editThread = perspective.threads.get(ppAh);
    if (editThread && isEditThread(editThread)) {
      /** A version of an edited message. It counts for that message, in the message's thread, if it is the latest version */
      beadAh = new ActionId(editThread.pp.subject.address);
      const message = perspective.getBeadInfo(beadAh);
      const latest = editThread.getLast(1)[0];
      if (!message || !latest || !latest.beadAh.equals(foundAh)) continue;
      ppAh = message.bead.ppAh;
    } else if (perspective.getEditThread(foundAh)?.[1].getLast(1).length) {
      /** An edited message. Its first text is not shown anymore */
      continue;
    }
    if (perspective.deletedThreads.has(ppAh.b64)) continue;
    const bead = perspective.getBaseBead(foundAh) as TextBeadMat | undefined;
    const thread = threadOf(ppAh);
    if (!bead || !thread) continue;
    thread.beads.push({ahB64: beadAh.b64, text: bead.value, time: foundInfo.creationTime});
  }
  return {dnaId: dvm.cell.address.dnaId, keywords, threads: Array.from(byThread.values())};
}
