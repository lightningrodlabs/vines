import {ActionId, DnaId} from "@ddd-qc/cell-proxy";
import {msg} from "@lit/localize";
import {
  latestThreadName,
  parseSearchInput,
  SearchParameters,
  SpecialSubjectType,
  TextBeadMat,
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
 * Deleted threads are left out. The messages are those this agent already loaded.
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
    for (const ppAh of perspective.threads.keys()) {
      if (!perspective.deletedThreads.has(ppAh.b64)) threadOf(ppAh);
    }
  }
  for (const [beadAh, beadInfo] of perspective.searchTextBeads(parameters)) {
    if (perspective.deletedThreads.has(beadInfo.bead.ppAh.b64)) continue;
    const bead = perspective.getBaseBead(beadAh) as TextBeadMat | undefined;
    const thread = threadOf(beadInfo.bead.ppAh);
    if (!bead || !thread) continue;
    thread.beads.push({ahB64: beadAh.b64, text: bead.value, time: beadInfo.creationTime});
  }
  return {dnaId: dvm.cell.address.dnaId, keywords, threads: Array.from(byThread.values())};
}
