import {ActionId, AgentId} from "@ddd-qc/lit-happ";
import {msg} from "@lit/localize";
import {TextBeadMat} from "./viewModels/threads.materialize";
import {SpecialSubjectType} from "./events";
import {parseSearchInput, SearchParameters} from "./search";
import {ThreadsDvm} from "./viewModels/threads.dvm";
import {Thread} from "./viewModels/thread";
import {latestThreadName} from "./utils";


/** A message that passed the search filters */
export interface FoundMessage {
  beadAh: ActionId;
  ppAh: ActionId;
  /** Its latest text */
  text: string;
  /** Time of its latest version, in microseconds */
  time: number;
  /** Time that it was first sent, in microseconds. This is the time that a message shows. */
  sentTime: number;
}


/** True for the thread that holds the later versions of an edited message. It is not a thread that a person opens */
export function isEditThread(thread: Thread): boolean {
  return thread.pp.subject.typeName == SpecialSubjectType.TextBead && thread.pp.purpose == "EDIT";
}


/** Name of a thread as a search result shows it */
export function searchedThreadName(dvm: ThreadsDvm, ppAh: ActionId): string | undefined {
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


/** The loaded messages of one group that match.
 *  An edited message is searched in its latest text. Deleted threads are left out. */
export function searchMessages(dvm: ThreadsDvm, parameters: SearchParameters): FoundMessage[] {
  const perspective = dvm.threadsZvm.perspective;
  const found: FoundMessage[] = [];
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
    if (perspective.deletedThreads.has(ppAh.b64) || !perspective.threads.has(ppAh)) continue;
    const bead = perspective.getBaseBead(foundAh) as TextBeadMat | undefined;
    if (!bead) continue;
    found.push({beadAh, ppAh, text: bead.value, time: foundInfo.creationTime,
      sentTime: perspective.getBeadInfo(beadAh)?.creationTime ?? foundInfo.creationTime});
  }
  return found;
}


/** The search of each group. A person can have another name in each group, so a name that is used in one group
 *  finds that person in all of them. */
export function parseSearchInGroups(input: string, dvms: ThreadsDvm[]): SearchParameters[] {
  const all = dvms.map((dvm) => parseSearchInput(input, dvm.profilesZvm.perspective));
  const author = all.map((p) => p.author).find((agent) => agent && !agent.equals(AgentId.empty()));
  const mention = all[0]?.mentionsAgentByName;
  const mentioned = mention? dvms.map((dvm) => dvm.profilesZvm.perspective.agentByName[mention]?.[0]).find((agent) => !!agent) : undefined;
  return all.map((parameters, i) => {
    const perspective = dvms[i]!.profilesZvm.perspective;
    const result = {...parameters};
    if (author && result.author?.equals(AgentId.empty())) {
      result.author = author;
    }
    if (mention && mentioned && !perspective.agentByName[mention]?.length) {
      result.mentionsAgentByName = perspective.getProfile(mentioned)?.nickname ?? mention;
    }
    return result;
  });
}
