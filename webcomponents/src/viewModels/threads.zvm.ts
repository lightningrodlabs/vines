import {AgentPubKeyB64, AnyDhtHashB64, HoloHashType, Timestamp} from "@holochain/client";
import {
  AddEntryAsBeadInput,
  AnyBead,
  BaseBeadKind,
  Bead,
  BeadLink,
  CommitGlobalLogInput,
  DM_SUBJECT_TYPE_NAME,
  EncryptedBead,
  EntryBead,
  GetAhInput,
  GetLatestBeadsInput,
  GlobalLastProbeLog,
  Limitations,
  Moderation,
  NotifyPeerInput,
  FLAG_MENTION_ALL,
  NotifySetting,
  ParticipationProtocol,
  PublishTopicInput,
  SemanticTopic,
  SetNotifySettingInput,
  Subject,
  TextBead,
  ThreadLastProbeLog,
  ThreadsEntryType,
} from "../bindings/threads.types";
import {ThreadsProxy} from "../bindings/threads.proxy";
import {MyValidationReceiptSet} from "../bindings/threads.types";
import {
  ActionId,
  ActionIdMap,
  AgentId,
  AnyId,
  AnyIdMap,
  delay,
  DhtId,
  DnaId,
  enc64,
  EntryId,
  EntryPulseMat,
  getIndexByVariant,
  getVariantByIndex,
  holoIdReviver,
  intoAnyId,
  intoDhtId,
  intoLinkableId,
  LinkableId,
  LinkPulseMat,
  StateChangeType,
  TipProtocol,
  ValidatedBy,
  ZomeSignalProtocol,
  ZomeViewModelWithSignals,
} from "@ddd-qc/lit-happ";
import {
  AnyBeadMat,
  base2typed,
  bead2base,
  BaseBeadType,
  BeadInfo,
  BeadType,
  defaultModeration,
  dematerializeEntryBead,
  dematerializePp,
  dematerializeTypedBead,
  EncryptedBeadContent,
  EntryBeadMat,
  FileContent,
  materializeBead,
  materializeTypedBead,
  NotifiableEvent,
  NotificationTipBeadData,
  NotificationTipPpData,
  PpMat,
  TextBeadMat,
  ThreadsAppTip,
  ThreadsNotification,
  ThreadsNotificationTip,
  TypedBaseBead,
  TypedBaseBeadMat,
  TypedBead,
  TypedBeadMat,
  TypedContent,
} from "./threads.materialize";
import {TimeInterval} from "./timeInterval";
import {WAL, weaveUrlFromWal} from "@theweave/api";
//import {prettyTimestamp} from "@ddd-qc/files";
import {Decoder, Encoder} from "@msgpack/msgpack";
import {getThisAppletId, MAIN_SEMANTIC_TOPIC, MAIN_TOPIC_ID, mentionsAll, parseMentions, weaveUrlToWal} from "../utils";
import {AuthorshipZvm} from "./authorship.zvm";
import {ThreadsLinkType} from "../bindings/threads.integrity";
import {SpecialSubjectType} from "../events";
import {ThreadsPerspective, ThreadsPerspectiveMutable, ThreadsSnapshot} from "./threads.perspective";
import {HOLOCHAIN_ID_EXT_CODEC, MyDictionary} from "@ddd-qc/cell-proxy";
import {WeServicesEx} from "@ddd-qc/we-utils";
import {ThreadsDvm} from "./threads.dvm";
import {THIS_APPLET_ID} from "../contexts";
import {GetStrategy} from "@holochain-open-dev/core-types";
import {prettyTimestamp} from "@ddd-qc/files";
import {LitElement} from "lit";


//generateSearchTest();

/** Better way to catch and handle "throttled" error */
/** How long a per-bead pull (reactions, receipts) is considered fresh. */
export const PER_BEAD_PULL_TTL_MS = 2 * 60 * 1000;
/** Receipt reads closer together than this share one answer, forced or not.
 *  Longer than the proxy's 200ms throttle bucket. */
const RECEIPT_COALESCE_MS = 500;


export function catchThrottled<T>(promise: Promise<T>): Promise<[undefined, T] | [Error]> {
    return promise
        .then(data => [undefined, data] as [undefined, T])
        .catch(error => {
            if (error.throttled) {
                return [error];
            }
            throw error;
        })
}


/** Looks a bead up as each kind in turn (text, file, asset, encrypted DM bead) and returns the
 *  kind that found it, or null. A throttled lookup counts as a miss. A lookup that finds the
 *  record emits the pulse that stores it, which is what callers rely on. */
export async function fetchBeadOfAnyKind(
    proxy: Pick<ThreadsProxy, "fetchTextBead" | "fetchEntryBead" | "fetchAnyBead" | "fetchEncBead">,
    input: GetAhInput,
): Promise<"text" | "entry" | "any" | "enc" | null> {
    const lookups: ["text" | "entry" | "any" | "enc", () => Promise<unknown>][] = [
        ["text", () => proxy.fetchTextBead(input)],
        ["entry", () => proxy.fetchEntryBead(input)],
        ["any", () => proxy.fetchAnyBead(input)],
        ["enc", () => proxy.fetchEncBead(input)],
    ];
    for (const [kind, lookup] of lookups) {
        const [throttled, found] = await catchThrottled(lookup());
        if (!throttled && found != null) {
            return kind;
        }
    }
    return null;
}


/**
 *
 */
export class ThreadsZvm extends ZomeViewModelWithSignals {

    static override readonly ZOME_PROXY = ThreadsProxy;

    get zomeProxy(): ThreadsProxy {
        return this._zomeProxy as ThreadsProxy;
    }

    private _encoder = new Encoder(HOLOCHAIN_ID_EXT_CODEC);
    private _decoder = new Decoder(HOLOCHAIN_ID_EXT_CODEC);


    /** -- Perspective -- */

    private _perspective: ThreadsPerspectiveMutable = new ThreadsPerspectiveMutable();

    /* */
    get perspective(): ThreadsPerspective {
        return this._perspective.readonly;
    }

    override comparable(): Object {
        return this._perspective.comparable();
    }


    /** Dump perspective as JSON (caller should call getAllPublicManifest() first) */
    export(authorshipZvm: AuthorshipZvm, selectedChannels?: Set<string>): string {
        this.storeAttributions(authorshipZvm);
        const snapshot = selectedChannels
          ? this._perspective.makePartialSnapshot(selectedChannels)
          : this._perspective.makeSnapshot();
        return JSON.stringify(snapshot, null, 2);
    }


    /** */
    import(json: string, canPublish: boolean, authorshipZvm: AuthorshipZvm) {
      const snapshot = JSON.parse(json, holoIdReviver) as ThreadsSnapshot;
      // TODO: Implement schema validation after reading JSON, with something like zod
      snapshot.pps.map((tuple) => tuple[1].moderation.canDeleteThread = false);
      console.log("Importing perspective", snapshot);
        if (canPublish) {
            this._canNotify = false;
            /*await*/ this.publishAllFromSnapshot(snapshot, authorshipZvm).then(() => {
                this._canNotify = true;
                this.notifySubscribers();
                (this._dvmParent as ThreadsDvm).importDone();
            });
            return;
        }
        /** Done */
        this._perspective.restore(snapshot, authorshipZvm, this.cell);
        this.notifySubscribers();
        (this._dvmParent as ThreadsDvm).importDone();
    }


    /** Store all attributions in authorship zvm */
    private storeAttributions(originalsZvm: AuthorshipZvm) {
        /** subjects */
        for (const subjectAhB64 of this._perspective.subjects.keys()) {
            const anyId = intoAnyId(subjectAhB64);
            if (anyId.hashType != HoloHashType.Agent) {
                /*await*/
                originalsZvm.ascribeTarget("Subject", intoLinkableId(anyId.b64), 0/*TODO: get creationTime of Subject*/, AgentId.empty(), true);
            }
        }
        /** pps */
        for (const [ppAh, thread] of this._perspective.threads.entries()) {
            /*await*/
            originalsZvm.ascribeTarget(ThreadsEntryType.ParticipationProtocol, ppAh, thread.creationTime, thread.author, true);
        }
        /** beads */
        for (const [beadAh, [beadInfo, _typed]] of this._perspective.beads.entries()) {
            /*await*/
            originalsZvm.ascribeTarget(beadInfo.beadType, beadAh, beadInfo.creationTime, beadInfo.author, true);
        }
    }


    /** -- Search -- */


    // /** search Threads */
    // const matchingThreadPurposes = Object.entries(this._threads)
    //   .filter(([_ppAh, thread]) => thread.pp.purpose.toLowerCase().includes(searchLC))
    //   .map(([ppAh, thread]) => thread);


    // beadText(info: BeadInfo, typed: TypedBead): string {
    //   switch (info.beadType) {
    //     case ThreadsEntryType.TextBead: return (typed as TextBead).value; break;
    //     case ThreadsEntryType.EntryBead: return (typed as EntryBead); break;
    //     case ThreadsEntryType.AnyBead: return (typed as AnyBead).value; break;
    //   }
    //   throw Error("Unknown beadType", info.beadType);
    // }


    // /** TODO */
    // async searchAndProbe(parameters: SearchParameters, limit: number): Promise<[ActionId, BeadInfo, string][]> {
    //   console.log("searchAndProbe()", parameters);
    //   let result: [ActionId, BeadInfo, string][] = [];
    //
    //   /** Maybe initial search is enough */
    //   const initialResult = this._perspective.searchTextBeads(parameters);
    //   if (initialResult.length > limit) {
    //     return initialResult;
    //   }
    //
    //   /** Full probe thread if possible */
    //   if (parameters.threadByName && this._perspective.getPpByName(parameters.threadByName)) {
    //     const ppAh = this._perspective.getPpByName(parameters.threadByName);
    //     await this.pullAllBeads(ppAh)
    //     result = this._perspective.searchTextBeads(parameters);
    //   } else {
    //     // TODO: progressive timeframe search
    //     /** Get beads on all threads within timeframe */
    //     for (const ppAh of this._perspective.getAllPps()) {
    //       await this.pullLatestBeads(ppAh, parameters.afterTs, parameters.beforeTs, limit);
    //     }
    //     result = this._perspective.searchTextBeads(parameters);
    //   }
    //   /** */
    //   return result;
    // }


    /** -- Init -- */

    /** Query all entries from local source-chain */
    override async initializePerspectiveFromLocal(): Promise<void> {
        console.debug("threadsZvm.initializePerspectiveFromLocal() START");
        try {
          await this.zomeProxy.queryAll();
          await this.probeAllInnerAsync(GetStrategy.Local);
        } catch(e) {
          console.warn("initializePerspectiveFromLocal() failed.", e);
        }
        console.debug("threadsZvm.initializePerspectiveFromLocal() END");
    }


    /** */
    override async initializePerspectiveFromNetwork(): Promise<void> {
        console.debug("threadsZvm.initializePerspectiveFromNetwork() START");
        await this.probeAllInnerAsync(GetStrategy.Network);
        console.debug("threadsZvm.initializePerspectiveFromNetwork() END");
    }


    async probeAllInnerAsync(strategy: GetStrategy): Promise<void> {
        console.debug("threadsZvm.probeAllInner() subjects counts:", strategy, this._perspective.getAllSubjects().length)
        await this.zomeProxy.probeAllHiddens(strategy);
        await this.zomeProxy.pullAllSemanticTopics(strategy);
        await this.pullAppletIds(strategy);
        await this.pullAllSubjects(strategy);
        await this.zomeProxy.probeDmThreads(strategy);
        /** Throttled here means the notification loop is already probing the
         *  inbox; without catching it the rejection would abort the rest of
         *  this probe -- favorites and every subject's threads. */
        await catchThrottled(this.zomeProxy.probeInbox(strategy));
        await this.pullFavorites(strategy);
        console.debug("threadsZvm.probeAllInner() probing subjects...");
        /** Grab all threads of other subjects to see if there are new ones */
        let probes: Promise<ActionIdMap<[ParticipationProtocol, Timestamp, AgentId]>>[] = [];
        for (const [subjectAdr, _sub] of this._perspective.getAllSubjects()) {
            probes.push(this.pullSubjectThreads(intoAnyId(subjectAdr), strategy));
        }
        await Promise.all(probes);
        console.debug(`threadsZvm.probeAllInner() probed ${probes.length} subjects.`);
        // probeAllLatest() called in firstUpdated()
        //if (strategy == GetStrategy.Network) {
        //    /** Get last elements since last time (global probe log) */
        //    /** WARN: this can commit an entry */
        //    await this.probeAllLatest();
          this._perspective.print();
        //}
    }

    /** */
    override probeAllInner() {
        this.probeAllInnerAsync(GetStrategy.Local).then(
            () => { console.trace("ThreadsZvm.probeAllInner() DONE") },
            (e) => { console.error("ThreadsZvm.probeAllInner() failed", e) },
            );
    }


    /** -- */

    /** */
    storeMainTopic() {
        //const author = this.cell.address.agentId;
        const author = AgentId.empty();
        this._perspective.storeSemanticTopic(MAIN_TOPIC_ID, MAIN_SEMANTIC_TOPIC, author);
    }


    /** -- Probe: Query the DHT, and store the results (async) -- */

    /** */
    async pullAppletIds(strategy: GetStrategy): Promise<EntryId[]> {
        //console.log("threadsZvm.probeAllAppletIds()")
        const entryB64s = await this.zomeProxy.pullApplets(strategy);
        const list = entryB64s.map((b64) => new EntryId(b64));
        this._perspective.storeAllAppletIds(list);
        console.debug("threadsZvm.probeAllAppletIds() list", list);
        this.notifySubscribers();
        return list;
    }

    storeSubject(subject: Subject) {
        this._perspective.storeSubject(subject);
    }

    /** Get all Subjects from the RootAnchor */
    async pullAllSubjects(strategy: GetStrategy): Promise<void> {
        const subjects = await this.zomeProxy.pullAllSubjects(strategy);
        this._perspective.storeAllSubjects(subjects);
        console.log("threadsZvm.pullAllSubjects()", subjects.length);
        this.notifySubscribers();
    }

    // TODO: probeDnaSubjects()
    // TODO: probeEntryTypeSubjects()

    /** Get all Threads for a subject */
    async pullSubjectThreads(subjectId: AnyId, strategy: GetStrategy): Promise<ActionIdMap<[ParticipationProtocol, Timestamp, AgentId]>> {
        //console.log("threadsZvm.pullSubjectThreads() start", subjectId);
        /** Skip Agent as it has dm link type to get its pps */
        if (subjectId.hashType == HoloHashType.Agent) {
            return new ActionIdMap();
        }
        /** */
        let merged: ActionIdMap<[ParticipationProtocol, Timestamp, AgentId]> = new ActionIdMap();
        const subjectIds = this._perspective.getAllSubjectVersions(subjectId);
        //console.debug("threadsZvm.pullSubjectThreads() subjectIds", subjectIds.length, subjectId.b64);
        for (const curSubjId of subjectIds) {
            const [throttleError, tuples] = await catchThrottled(this.pullSubjectVersionThreads(curSubjId, strategy));
            if (throttleError) {
                //console.log("threadsZvm.pullSubjectThreads() throttleError", throttleError, curSubjId);
                continue; // pullSubjectThreads() might be called multiple times for the same subject
            }
            //console.log("threadsZvm.pullSubjectThreads() subjectId", tuples.size, subjectId.short);
            merged = new ActionIdMap([...merged, ...tuples]);
        }
        //console.log("threadsZvm.pullSubjectThreads() end", merged.size, subjectId.short);
        return merged;
    }


    /** In-flight probes by subject, so two passes over the same subject share one
     *  zome call instead of racing and having the second throttled. */
    private _subjectThreadFetches: Map<string, Promise<[Uint8Array, Timestamp][]>> = new Map();

    /** */
    async pullSubjectVersionThreads(subjectId: AnyId, strategy: GetStrategy): Promise<ActionIdMap<[ParticipationProtocol, Timestamp, AgentId]>> {
        let res: ActionIdMap<[ParticipationProtocol, Timestamp, AgentId]> = new ActionIdMap();
        const key = subjectId.b64 + "|" + strategy;
        let probe = this._subjectThreadFetches.get(key);
        if (!probe) {
            probe = this.zomeProxy.probePpsFromSubjectHash({lh: subjectId.hash, strategy})
                .finally(() => this._subjectThreadFetches.delete(key));
            this._subjectThreadFetches.set(key, probe);
        }
        const pps = await probe;
        //console.debug("threadsZvm.pullSubjectVersionThreads() threads", pps.length, subjectId.b64);
        for (const [pp_ah, _linkTs] of pps) {
            const ppAh = new ActionId(pp_ah);
            //console.debug("threadsZvm.pullSubjectVersionThreads() subjectId", subjectId.b64);
            const [throttleError, maybe] = await catchThrottled(this.zomeProxy.fetchPp({ah: pp_ah, strategy}));
            if (throttleError) {
                continue;
            }
            if (maybe) {
                const [pp, ts, author] = maybe;
                res.set(ppAh, [pp, ts, new AgentId(author)]);
            } else {
                console.warn("ParticipationProtocol not found", ppAh.b64);
            }
        }
        return res;
    }


    /** Get all SubjectTypes for a AppletId */
    async pullAppletSubjectTypes(appletId: EntryId, strategy: GetStrategy): Promise<void> {
        //const appletHash = decodeHashFromBase64(appletId);
        console.debug("pullAppletSubjectTypes() appletId", appletId, strategy);
        let subjectTypesRaw = await this.zomeProxy.pullSubjectTypesForApplet([appletId.b64, strategy]);
        this._perspective.storeSubjectTypesForApplet(appletId, subjectTypesRaw);
        this.notifySubscribers();
    }


    /** Get all subjects from a subjectType path */
    async findSubjects(appletId: EntryId, typePathEh: EntryId): Promise<[DnaId, AnyId][]> {
        const subjectType = this._perspective.getSubjectType(appletId, typePathEh);
        if (!subjectType) {
            throw Promise.reject("Unknown appletId or typePathHash");
        }
        const subjects = await this.zomeProxy.findSubjectsByType({appletId: appletId.b64, subjectType, strategy: GetStrategy.Local});
        const subjectB64s: [DnaId, AnyId][] = subjects.map(([dnaHash, subjectHash]) => [new DnaId(dnaHash), intoAnyId(subjectHash)]);
        this._perspective.storeSubjectsWithType(typePathEh, subjectB64s);
        this.notifySubscribers();
        return subjectB64s;
    }


    /** */
    unstoreNewThread(ah: ActionId | undefined | null) {
        if (ah && this._perspective.newThreads.has(ah)) {
            this._perspective.unstoreNewThread(ah);
            this.notifySubscribers();
        }
    }


    /** When I first opened this group. The latest global log does not tell what I read: the group's own view
     *  moves it each time it starts, also when nobody looks at what it found. */
    private async firstGlobalProbeTs(): Promise<Timestamp> {
        if (!this._perspective.globalProbeLogTs) {
            return 0;
        }
        /** Returns the existing first log, does not create one */
        if (!this._firstGlobalProbeTs) {
            this._firstGlobalProbeTs = await this.zomeProxy.commitFirstGlobalLog();
        }
        return this._firstGlobalProbeTs;
    }

    private _firstGlobalProbeTs?: Timestamp;

    /** Threads that are not for me, such as the direct messages of others */
    private _foreignPps: Set<string> = new Set();


    /** Find what peers wrote while this computer or theirs was offline. It comes in by gossip, and
     *  nothing tells us when. Only looks at what is already on this computer, and only adds to what is unread. */
    async probeArrivals(): Promise<void> {
        /** The group's own view must first find what is new since its last start */
        if (this.isMainView && !this._hasProbedLatest) {
            return;
        }
        const now = Date.now() * 1000;
        /** Not further back, since the time index gets long */
        const begin = Math.max(await this.firstGlobalProbeTs(), now - 14 * 24 * 3600 * 1e6);
        const latest = await this.zomeProxy.probeAllBetween({begin, end: now});
        await this.fetchArrivedThreads([...latest.newThreadsBySubject.map(([_subject, ppAh]) => ppAh), ...latest.newBeadsByThread.map(([ppAh, _bl]) => ppAh)]);

        let hasChanged = false;
        for (const [subjectHash, pp_ah] of latest.newThreadsBySubject) {
            const ppAh = new ActionId(pp_ah);
            const thread = this._perspective.threads.get(ppAh);
            if (thread && thread.latestProbeLogTime < thread.creationTime && !thread.author.equals(this.cell.address.agentId)
                && !this.isThreadDm(ppAh) && !this._perspective.newThreads.has(ppAh)) {
                this._perspective.storeAllNewThreads([[ppAh, intoAnyId(subjectHash)]]);
                hasChanged = true;
            }
        }
        const mentionAllBeads = new Set(latest.newBeadFlags.filter(([_ah, flags]) => flags.includes(FLAG_MENTION_ALL)).map(([ah, _flags]) => new ActionId(ah).b64));
        const incomplete: ActionIdMap<true> = new ActionIdMap();
        for (const [pp_ah, bl] of latest.newBeadsByThread) {
            const ppAh = new ActionId(pp_ah);
            const beadAh = new ActionId(bl.beadAh);
            const thread = this._perspective.threads.get(ppAh);
            if (!thread || this.cell.address.agentId.equals(bl.author)) {
                continue;
            }
            /** Show it too, if its thread is already loaded */
            if (thread.probedUnion && !this._perspective.getBeadInfo(beadAh)) {
                incomplete.set(ppAh, true);
            }
            if (this._perspective.storeUnread(ppAh, beadAh, bl.creationTime)) {
                hasChanged = true;
            }
            if (mentionAllBeads.has(beadAh.b64)) {
                this.storeMentionAll(beadAh, ppAh, new AgentId(bl.author), bl.creationTime);
            }
        }
        if (hasChanged) {
            this.notifySubscribers();
        }
        for (const ppAh of incomplete.keys()) {
            await catchThrottled(this.pullLatestBeads(ppAh, undefined, undefined, 20));
        }
        /** Mentions and replies */
        await catchThrottled(this.zomeProxy.probeInbox(GetStrategy.Local));
    }


    /** Load the threads that are not known yet */
    private async fetchArrivedThreads(pp_ahs: Uint8Array[]): Promise<void> {
        const unknowns = new ActionIdMap<true>();
        for (const pp_ah of pp_ahs) {
            const ppAh = new ActionId(pp_ah);
            if (!this._perspective.threads.has(ppAh) && !this._perspective.deletedThreads.has(ppAh.b64) && !this._foreignPps.has(ppAh.b64)) {
                unknowns.set(ppAh, true);
            }
        }
        if (unknowns.size == 0) {
            return;
        }
        /** For their names */
        await catchThrottled(this.zomeProxy.pullAllSemanticTopics(GetStrategy.Local));
        const fetched: ActionId[] = [];
        for (const ppAh of unknowns.keys()) {
            const [throttleError, maybe] = await catchThrottled(this.zomeProxy.fetchPp({ah: ppAh.hash, strategy: GetStrategy.Local}));
            /** Without a result, the index is here before the thread: try again next time */
            if (!throttleError && maybe) {
                fetched.push(ppAh);
            }
        }
        /** They are stored when their signal comes in */
        await delay(1000);
        for (const ppAh of fetched) {
            if (!this._perspective.threads.has(ppAh)) {
                this._foreignPps.add(ppAh.b64);
            }
        }
    }


    private _hasProbedLatest = false;

    /** New threads that an earlier start of the group's own view already found: no need to announce them again */
    readonly announcedPps: Set<string> = new Set();

    /** Find all that is newer than the last look at its own thread.
     *  @param canCommit false to leave the global log as it is: only the group's own view moves it. */
    async probeAllLatest(canCommit: boolean = true): Promise<void> {
        console.log("ThreadsZvm.probeAllLatest()");
        const previousGlobalTs = this._perspective.globalProbeLogTs;
        const latest = await this.zomeProxy.probeAllLatest(await this.firstGlobalProbeTs());
        if (canCommit) {
            await this.commitUpdateGlobalLog(latest.searchedInterval.end);
        }

        /* newThreads (filter out my threads) */
        const newThreads: [ActionId, AnyId][] = [];
        for (const [subject_hash, pp_ah] of latest.newThreadsBySubject) {
            const ppAh = new ActionId(pp_ah)
            //const _ppMat = await this.fetchPp(ppAh);
            let maybeThread = this._perspective.threads.get(ppAh);
            /** The same threads are found again each time: leave out those I opened since */
            const isOpened = !!maybeThread && maybeThread.latestProbeLogTime >= maybeThread.creationTime;
            if (maybeThread && !isOpened && !maybeThread.author.equals(this.cell.address.agentId)) {
                newThreads.push([ppAh, intoAnyId(subject_hash)]);
                if (maybeThread.creationTime <= previousGlobalTs) {
                    this.announcedPps.add(ppAh.b64);
                }
            }
        }
        console.log("ThreadsZvm.probeAllLatest() newThreads", newThreads.length);
        this._perspective.storeAllNewThreads(newThreads);

        /* unreadThreads: Map new beads to their threads */
        let unreadsByThread: ActionIdMap<[AnyId, [ActionId, Timestamp][]]> = new ActionIdMap();
        await Promise.all(latest.newBeadsByThread.map(async ([pp_ah, bl]) => {
            const ppAh = new ActionId(pp_ah);
            let maybeThread = this._perspective.threads.get(ppAh);
            if (!maybeThread) {
                ///* _ppMat = */ await this.fetchPp(ppAh);
                maybeThread = this._perspective.threads.get(ppAh);
                if (!maybeThread) {
                    console.warn("Thread not found", ppAh);
                    return;
                }
            }
            if (bl.creationTime <= maybeThread.latestProbeLogTime || this.cell.address.agentId.equals(bl.author)) {
                return;
            }
            const subjectAddr = intoAnyId(maybeThread.pp.subject.address);
            if (!unreadsByThread.get(ppAh)) {
                unreadsByThread.set(ppAh, [subjectAddr, []]);
            }
            unreadsByThread.get(ppAh)![1].push([new ActionId(bl.beadAh), bl.creationTime]);
        }));
        console.log("threadsZvm.probeAllLatest() unreadThreads done", JSON.stringify(unreadsByThread));
        this._perspective.storeAllUnreads(unreadsByThread);

        /** @all mentions made while I was away */
        const mentionAllBeads = new ActionIdMap<true>();
        for (const [bead_ah, flags] of latest.newBeadFlags) {
            if (flags.includes(FLAG_MENTION_ALL)) {
                mentionAllBeads.set(new ActionId(bead_ah), true);
            }
        }
        for (const [pp_ah, bl] of latest.newBeadsByThread) {
            const beadAh = new ActionId(bl.beadAh);
            if (mentionAllBeads.has(beadAh)) {
                /** The group's own view showed it at an earlier start, and I may have dismissed it */
                if (canCommit && bl.creationTime <= previousGlobalTs) {
                    this._handledMentions.add(beadAh.b64);
                    continue;
                }
                this.storeMentionAll(beadAh, new ActionId(pp_ah), new AgentId(bl.author), bl.creationTime);
            }
        }

        /** Done */
        this._hasProbedLatest = true;
        this.notifySubscribers();
    }


    private _cacheNotifSettings: ActionIdMap<[Timestamp, [AgentId, NotifySetting, ActionId][]]> = new ActionIdMap();

    /** Cache value for a minute */
    async pullNotifSettings(ppAh: ActionId): Promise<[AgentId, NotifySetting, ActionId][]> {
        const now = Date.now();
        const oneMinuteAgo = new Date(now - 60 * 1000).getTime();
        //console.debug("pullNotifSettings()", ppAh, oneMinuteAgo, now);
        const maybe = this._cacheNotifSettings.get(ppAh);
        if (maybe && oneMinuteAgo < maybe[0]) {
            //console.debug("pullNotifSettings() from cache", ppAh);
            return maybe[1];
        }
        //this._perspective.notifSettings.delete(ppAh);
        const [throttleError, notifSettings] = await catchThrottled(this.zomeProxy.pullPpNotifySettings({ah: ppAh.hash, strategy: GetStrategy.Local}));
        if (throttleError) {
            return [];
        }
        const threadNotifSettings: [AgentId, NotifySetting, ActionId][] = notifSettings.map(([a, n, c]) => [new AgentId(a), n, new ActionId(c)]);
        this._cacheNotifSettings.set(ppAh, [now, threadNotifSettings]);
        return threadNotifSettings;
    }


    /**  */
    async pullFavorites(strategy: GetStrategy): Promise<void> {
        const favorites = await this.zomeProxy.probeMyFavorites(strategy);
        for (const fav_ah of favorites) {
            const beadAh = new ActionId(fav_ah);
            await this.fetchUnknownBead(beadAh, strategy);
        }
    }


    /** Probe all emojis on this bead */
    /** When each bead's reactions were last pulled. Every message pulls its own
     *  on mount, so without this a channel of N messages costs N calls on every
     *  open, and N more each time the reader comes back to it. Changes made
     *  while this app is running arrive as signals; the cache is short so
     *  reactions added by a peer while this app was away are still picked up
     *  on the next visit. */
    private _reactionsPulledAt: Map<string, number> = new Map();

    /** When each bead's comment thread was last looked for. See _reactionsPulledAt. */
    private _commentThreadProbedAt: Map<string, number> = new Map();

    /** Find out whether a bead has a comment thread, so the item can show its
     *  count. Was one call per message per batch in the thread views, before
     *  anything rendered; now each message asks once it is on screen. */
    async probeCommentThread(beadAh: ActionId, strategy: GetStrategy = GetStrategy.Local, force: boolean = false): Promise<void> {
        const last = this._commentThreadProbedAt.get(beadAh.b64);
        if (!force && last !== undefined && Date.now() - last < PER_BEAD_PULL_TTL_MS) {
            return;
        }
        this._commentThreadProbedAt.set(beadAh.b64, Date.now());
        await this.pullSubjectThreads(intoLinkableId(beadAh.hash), strategy);
    }


    /** */
    async pullEmojiReactions(beadAh: ActionId, strategy: GetStrategy, force: boolean = false) {
        const last = this._reactionsPulledAt.get(beadAh.b64);
        if (!force && last !== undefined && Date.now() - last < PER_BEAD_PULL_TTL_MS) {
            return;
        }
        this._reactionsPulledAt.set(beadAh.b64, Date.now());
        const [throttled] = await catchThrottled(this.zomeProxy.pullReactions({ah: beadAh.hash, strategy}));
        if (throttled) {
            this._reactionsPulledAt.delete(beadAh.b64);
        }
    }


    /** Get all beads from a thread */
    async pullAllBeads(ppAh: ActionId, strategy: GetStrategy): Promise<BeadLink[]> {
        console.log("pullAllBeads()", ppAh);
        const thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            console.warn("pullAllBeads() Failed. Unknown thread:", ppAh);
            return [];
        }
        /** Probe bans if manual rules */
        const [throttleError0, _] = await catchThrottled(this.pullThreadModeration(ppAh, strategy));
        if (throttleError0) {
            return [];
        }
        /** Probe */
        const [throttleError, maybe] = await catchThrottled(this.zomeProxy.findBeads({ah: ppAh.hash, strategy: GetStrategy.Local}));
        if (throttleError) {
            return [];
        }
        const [interval, beadLinks] = maybe;
        console.log("pullAllBeads()", beadLinks.length, TimeInterval.new(interval).toStringSec(), beadLinks)
        /** Fetch */
        await catchThrottled(this.fetchBeads(ppAh, beadLinks, TimeInterval.new(interval), strategy));
        thread.setHasSearchedOldestBead();
        console.log("setSearchedOldestBead for", ppAh, thread.hasSearchedOldestBead);
        /** Done */
        return beadLinks;
    }


    /** */
    async pullThreadModeration(ppAh: ActionId, strategy: GetStrategy) {
        let thread = this._perspective.threads.get(ppAh);
        /** Probe bans if moderation is enabled */
        if (thread!.pp.moderation.moderators.length > 0) {
            console.log("pullThreadModeration()", ppAh.short);
            const input: GetAhInput = {
                ah: ppAh.hash,
                strategy,
            };
            await this.zomeProxy.probeAllBanned(input);
            await this.zomeProxy.probeAllFlagged(input);
        }
    }


    /** Get all beads from "now" and back until `limit` is reached or `startTime` is reached */
    async pullLatestBeads(ppAh: ActionId, begin_time?: Timestamp, end_time?: Timestamp, target_limit?: number, strategy: GetStrategy = GetStrategy.Local): Promise<BeadLink[]> {
        console.log("pullLatestBeads()", ppAh, strategy);
        let thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            console.error("pullLatestBeads() Failed. ParticipationProtocol not found");
            return [];
        }
        await this.pullThreadModeration(ppAh, strategy);
        /** Probe the latest beads */
        try {
            const input: GetLatestBeadsInput = {
                pp_ah: ppAh.hash, begin_time, end_time, target_limit, strategy,
            };
            const [searchedInterval, beadLinks] = await this.zomeProxy.findLatestBeads(input);
            /** Cache them */
            await this.fetchBeads(ppAh, beadLinks, TimeInterval.new(searchedInterval), strategy);
            /** Check if beginning of time reached */
            console.log("pullLatestBeads() begin", searchedInterval.begin <= thread.creationTime, prettyTimestamp(searchedInterval.begin * 1000), prettyTimestamp(thread.creationTime * 1000));
            //console.log("pullLatestBeads() begin", thread.beadLinksTree.first);
            if (searchedInterval.begin <= thread.creationTime) {
                 thread.setHasSearchedOldestBead();
            }
            /** Done */
            return beadLinks;
        } catch (e: any) {
            if (!e.throttled) {
                return Promise.reject(e);
            }
            return [];
        }
    }


    /** Try to get older beads from the currently known oldest bead of a thread */
    async probePreviousBeads(ppAh: ActionId, limit: number): Promise<BeadLink[]> {
        const thread = this._perspective.threads.get(ppAh);
        console.log("probePreviousBeads", ppAh, thread);
        if (!thread) {
            throw Promise.reject("No Thread data found for given ParticipationProtocol");
        }
        // const oldestTime = thread.beadLinksTree.begin.key;
        const oldestTime = thread.probedUnion ? thread.probedUnion.begin : undefined;
        const endTime = oldestTime ? oldestTime : Date.now() * 1000;
        return this.pullLatestBeads(ppAh, undefined, endTime, limit);
    }


    /** */
    async createNextBead(ppAh: ActionId, prevBeadAh?: ActionId): Promise<Bead> {
        console.log("createNextBead()", ppAh, prevBeadAh);
        /** Figure out last known bead for this thread */
        let thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            // await this.fetchPp(ppAh);
            // thread = this._threads.get(ppAh);
            //if (!thread) {
            throw Promise.reject("Unknown thread: " + ppAh.short);
            //}
        }
        if (!prevBeadAh) {
            const lastKnownBeadOnThread = thread.getLast(1);
            if (lastKnownBeadOnThread && lastKnownBeadOnThread.length > 0) {
                prevBeadAh = lastKnownBeadOnThread[0]!.beadAh;
            }
            if (!prevBeadAh) {
                prevBeadAh = ppAh;
            }
        }
        /** Make bead */
        const bead: Bead = {
            ppAh: ppAh.hash,
            prevBeadAh: prevBeadAh.hash,
        }
        //console.log("createNextBead() bead", prevKnownBeadAh? encodeHashToBase64(prevKnownBeadAh): undefined, ppAh);
        return bead;
    }


    /** -- Edit -- */

    /** */
    async publishEditThread(beadAh: ActionId): Promise<[Timestamp, ActionId]> {
        console.log("publishEditThread()", beadAh);
        const beadInfo = this._perspective.getBeadInfo(beadAh)!;
        const subject: Subject = {
            address: beadAh.b64,
            name: "",
            typeName: SpecialSubjectType.TextBead,
            appletId: THIS_APPLET_ID.b64,
            dnaHashB64: this.cell.address.dnaId.b64,
        };
        /** A copy: the original thread's limitations must not change */
        const limitations = {
            ...this._perspective.threads.get(beadInfo.bead.ppAh)!.pp.limitations,
            allowedAgents: [beadInfo.author.hash],
        };
        const pp: ParticipationProtocol = {
            purpose: "EDIT",
            limitations,
            moderation: defaultModeration(),
            subject,
        }
        //console.debug("ThreadsZvm.publishEditThread() publishParticipationProtocol appletId", pp.subject.appletId);
        const [pp_ah, ts] = await this.zomeProxy.publishParticipationProtocol(pp);
        /** */
        return [ts, new ActionId(pp_ah)];
    }


    /** A peer's EDIT thread, seen for the first time. It always holds at least one bead, posted
     *  right after the thread, and a local search misses it: this node is rarely an authority
     *  for a thread it just learned of, and the periodic probe only looks past its last log
     *  time, so a first edit that slipped through was never shown. Pull from the network, and
     *  retry a few times since the bead may still be on its way. */
    private async pullNewEditThreadBeads(ppAh: ActionId, origTs: Timestamp): Promise<void> {
        for (let attempt = 0; attempt < 4; attempt += 1) {
            const links = await this.pullLatestBeads(ppAh, origTs, undefined, undefined, GetStrategy.Network);
            if (links.length > 0) {
                return;
            }
            await delay(2000 * (attempt + 1));
        }
        console.warn("pullNewEditThreadBeads() no bead found for EDIT thread", ppAh.short);
    }


    /** The encrypted form of `content`, for a bead going to `otherAgent` (a DM). */
    async encryptContent(bead: Bead, content: TypedContent, beadType: BaseBeadType, otherAgent: AgentId): Promise<EncryptedBeadContent> {
        const typed = await this.content2Typed(bead, content, beadType);
        const base = bead2base(typed, beadType);
        const encBead = await this.zomeProxy.encryptBead({base, otherAgent: otherAgent.hash});
        return {encBead, otherAgent};
    }


    /** Posts a new version of my text message to its EDIT thread, creating that thread first
     *  when there is none. In a DM the message is an encrypted bead and each version is one
     *  too, encrypted to the same peer. The EDIT thread itself is public, so the group can
     *  see that the message was edited and how often, but not the text. */
    async editMyTextBead(beadAh: ActionId, value: string) {
        /** make sure it's my text bead */
        const beadInfo = this._perspective.getBeadInfo(beadAh);
        const baseInfo = this._perspective.getBaseBeadInfo(beadAh);
        if (!beadInfo || !baseInfo || baseInfo.beadType != ThreadsEntryType.TextBead || !baseInfo.author.equals(this.cell.address.agentId)) {
            throw Error("Invalid bead to edit");
        }
        let otherAgent: AgentId | null = null;
        if (beadInfo.beadType == ThreadsEntryType.EncryptedBead) {
            otherAgent = this.isThreadDm(beadInfo.bead.ppAh);
            if (!otherAgent) {
                throw Error("Encrypted bead outside a DM thread");
            }
        }
        /** Grab bead's "edit" thread; if none, create one and post the first version off it */
        const pair = this._perspective.getEditThread(beadAh);
        let bead: Bead;
        if (!pair) {
            const [_ts, ppAh] = await this.publishEditThread(beadAh);
            bead = {ppAh: ppAh.hash, prevBeadAh: ppAh.hash};
        } else {
            bead = await this.createNextBead(pair[0]);
        }
        const me = this.cell.address.agentId;
        if (otherAgent) {
            const encContent = await this.encryptContent(bead, value, ThreadsEntryType.TextBead, otherAgent);
            await this.publishTypedBeadAt(ThreadsEntryType.EncryptedBead, encContent, bead, Date.now() * 1000, me);
        } else {
            await this.publishTypedBeadAt(ThreadsEntryType.TextBead, value, bead, Date.now() * 1000, me);
        }
    }


    /** -- Publish: Commit to source-chain (and possibly the DHT) and store it (async because the commit could fail) -- */


    /** */
    async publishTypedBead(type: BeadType, content: TypedContent | EncryptedBeadContent, ppAh: ActionId, author?: AgentId, prevBead?: ActionId): Promise<[ActionId, string, number, TypedBead]> {
        console.log("ThreadsZvm.publishTypedBead()", content);
        const creation_time = Date.now() * 1000;
        const nextBead = await this.createNextBead(ppAh, prevBead);
        const beadAuthor = author ? author : this.cell.address.agentId;
        const [ah, global_time_anchor, tm] = await this.publishTypedBeadAt(type, content, nextBead, creation_time, beadAuthor);
        return [ah, global_time_anchor, creation_time, tm];
    }


    /** */
    async publishTypedBeadAt(
        beadTypeEx: BeadType | "EntryBeadImport",
        content: TypedContent | EntryBeadMat | EncryptedBeadContent,
        nextBead: Bead,
        creationTime: Timestamp,
        author: AgentId)
        : Promise<[ActionId, string, TypedBead]> {
        //const ppAh = new ActionId(nextBead.ppAh);
        /** Commit Entry (& notify peers) */
        let typed: TypedBead;
        let global_time_anchor: string;
        // @ts-ignore
        let bucket_ts: Timestamp;
        let bead_ah: Uint8Array;
        switch (beadTypeEx) {
            case ThreadsEntryType.TextBead:
                typed = {value: content as string, bead: nextBead} as TextBead;
                /** @all goes in the bead's global index entry, which every peer reads when it polls, instead of one inbox link per peer */
                const indexFlags = mentionsAll(typed.value)? [FLAG_MENTION_ALL] : [];
                [bead_ah, global_time_anchor] = await this.zomeProxy.publishTextBeadAt({textBead: typed, creationTime, indexFlags});
                break;
            case ThreadsEntryType.EntryBead: {
                const fileContent = content as FileContent;
                const input: AddEntryAsBeadInput = {
                    eh: fileContent.eh.hash,
                    bead: nextBead,
                    zomeName: "zFiles", // FilesProxy.DEFAULT_ZOME_NAME,
                    roleName: "rFiles", // FILES_CELL_NAME
                    originalCreationTime: creationTime,
                    originalAuthor: author.hash,
                    subType: fileContent.type,
                    size: fileContent.size,
                };
                [bead_ah, typed, global_time_anchor, bucket_ts] = await this.zomeProxy.publishEntryAsBead(input);
            }
                break;
            case "EntryBeadImport":
                const entryBead: EntryBead = dematerializeEntryBead(content as EntryBeadMat);
                entryBead.bead = nextBead;
                beadTypeEx = ThreadsEntryType.EntryBead;
                [bead_ah, typed, global_time_anchor, bucket_ts] = await this.zomeProxy.publishEntryBead({
                    entryBead,
                    creationTime
                });
                break;
            case ThreadsEntryType.AnyBead:
                //const encHrl = encodeHrl(content as Hrl);
                const wurl = weaveUrlFromWal(content as WAL);
                const anyBead: AnyBead = {
                    bead: nextBead,
                    value: wurl,
                    typeInfo: "wal",
                } as AnyBead;
                console.log("publishHrlBeadAt()", wurl, anyBead);
                [bead_ah, global_time_anchor, bucket_ts] = await this.zomeProxy.publishAnyBead({anyBead, creationTime});
                typed = anyBead;
                break;
            case ThreadsEntryType.EncryptedBead:
                const encContent = content as EncryptedBeadContent;
                beadTypeEx = ThreadsEntryType.EncryptedBead;
                typed = encContent.encBead;
                [bead_ah, global_time_anchor, bucket_ts] = await this.zomeProxy.publishEncBead({
                    encBead: encContent.encBead,
                    otherAgent: encContent.otherAgent.hash,
                    creationTime
                });
                break;
        }
        const beadId = new ActionId(bead_ah);
        /** Insert in ThreadInfo */
        console.log("publishTypedBeadAt() added bead", beadId.short, creationTime);
        /** Done */
        return [beadId, global_time_anchor, typed];
    }


    /** */
    async publishNotifSetting(ppAh: ActionId, setting: NotifySetting, agent?: AgentId): Promise<void> {
        if (!ppAh) {
            return;
        }
        if (!agent) {
            agent = this.cell.address.agentId;
        }
        /*const _maybe_link_ah =*/
        await this.zomeProxy.publishNotifySetting({
            pp_ah: ppAh.hash,
            setting,
            agent: agent.hash,
        } as SetNotifySettingInput);
    }


    /** */
    async editThreadTitle(ppAh: ActionId, title: string/*, preventStoring?: boolean*/): Promise<void> {
        /*const link_ah =*/
        await this.zomeProxy.updatePpTitle({ppAh: ppAh.hash, newTitle: title});
    }

    /** */
    async editSemanticTopic(old_ah: ActionId, title: string/*, preventStoring?: boolean*/): Promise<ActionId> {
        const ah = await this.zomeProxy.updateSemanticTopic({ah: old_ah.hash, topic: {title}});
        const newAh = new ActionId(ah);
        // this._perspective.unstoreSemanticTopic(old_eh);
        // if (!preventStoring) {
        //   this._perspective.storeSemanticTopic(newAh, title);
        // }
        // console.log("editSemanticTopic()", title, newAh.short);
        // //console.log("editSemanticTopic()", this._perspective.allSemanticTopics);
        // /** Done */
        // this.notifySubscribers();
        return newAh;
    }


    /** */
    async publishSemanticTopic(title: string): Promise<ActionId> {
        const input: PublishTopicInput = {
            appletId: THIS_APPLET_ID.b64,
            topic: {title},
        };
        const ah = await this.zomeProxy.publishSemanticTopic(input);
        return new ActionId(ah);
    }


    /** */
    async publishParticipationProtocol(pp: ParticipationProtocol): Promise<[Timestamp, ActionId]> {
        console.log("publishParticipationProtocol() appletId", pp.subject.appletId, pp.subject.name);
        const [pp_ah, ts] = await this.zomeProxy.publishParticipationProtocol(pp);
        return [ts, new ActionId(pp_ah)];
    }


    /** */
    async publishThreadFromSemanticTopic(appletId: EntryId, topicAh: ActionId, purpose: string, limitations: Limitations, moderation: Moderation): Promise<[Timestamp, ActionId]> {
        console.log("publishThreadFromSemanticTopic() publishParticipationProtocol appletId", appletId.b64, purpose, limitations, moderation);
        const [semTopicTitle, _semAuthor] = this._perspective.semanticTopics.get(topicAh)!;
        const subject: Subject = {
            address: topicAh.b64,
            name: semTopicTitle,
            typeName: SpecialSubjectType.SemanticTopic,
            appletId: appletId.b64,
            dnaHashB64: this.cell.address.dnaId.b64,
        };
        const pp: ParticipationProtocol = {
            purpose,
            limitations,
            moderation,
            subject,
        }
        const [pp_ah, ts] = await this.zomeProxy.publishParticipationProtocol(pp);
        /** */
        return [ts, new ActionId(pp_ah)];
    }


    /** File a thread under another category. Applied locally first so the drop is instant,
     *  undone if the zome refuses (not author, not moderator). */
    async moveThread(ppAh: ActionId, toTopicAh: ActionId): Promise<void> {
        const current = this._perspective.getThreadSubject(ppAh);
        if (!current) {
            throw Error("Thread is not filed under any subject");
        }
        if (current.b64 == toTopicAh.b64) {
            return;
        }
        const now = Date.now() * 1000;
        this._perspective.fileThread(ppAh, toTopicAh, now);
        this.notifySubscribers();
        try {
            await this.zomeProxy.moveParticipationProtocol({ppAh: ppAh.hash, from: current.hash, to: toTopicAh.hash});
        } catch (e) {
            this._perspective.fileThread(ppAh, current, now + 1);
            this.notifySubscribers();
            throw e;
        }
    }


    /** -- Fetch -- */

    /** In-flight getMyReceipts() calls, by bead.
     *  The proxy throttles an identical request (same fn AND same payload) made
     *  inside its ~200ms bucket or while one is still in flight, and every ack
     *  from every peer used to trigger its own fetch for the same bead. A dozen
     *  peers acking one message is a dozen identical calls, of which one runs
     *  and the rest log "THROTTLING SPAM zThreads::get_my_receipts()" and
     *  resolve to nothing. Sharing the in-flight promise means one call and one
     *  answer for all the callers. */
    private _receiptFetches: Map<string, Promise<MyValidationReceiptSet[] | undefined>> = new Map();

    /** True between firing the first inbox probe and the poll loop being set. */
    private _notifLoopStarting: boolean = false;

    /** The last answer per bead and when it came, so remounting one's own
     *  messages does not ask again straight away. See _reactionsPulledAt. */
    private _receiptCache: Map<string, {at: number, receipts: MyValidationReceiptSet[]}> = new Map();

    /** Returns undefined when the call failed or was throttled -- which is not
     *  the same answer as "no receipts", and callers must not read it as one. */
    fetchMyReceipts(beadAh: ActionId, force: boolean = false): Promise<MyValidationReceiptSet[] | undefined> {
        const cached = this._receiptCache.get(beadAh.b64);
        /** A forced read skips the cache, but not an answer that arrived within
         *  the proxy's throttle bucket: asking again that soon is refused as
         *  spam and comes back as "could not read", which is worse than the
         *  answer just received. */
        const maxAge = force? RECEIPT_COALESCE_MS : PER_BEAD_PULL_TTL_MS;
        if (cached && Date.now() - cached.at < maxAge) {
            return Promise.resolve(cached.receipts);
        }
        const pending = this._receiptFetches.get(beadAh.b64);
        if (pending) {
            return pending;
        }
        const promise = this.zomeProxy.getMyReceipts(beadAh.hash)
            .then((receipts) => {
                this._receiptCache.set(beadAh.b64, {at: Date.now(), receipts});
                return receipts;
            })
            .catch((e: any) => {
                if (!e || !e.throttled) {
                    console.warn("getMyReceipts() failed", beadAh.short, e);
                }
                return undefined;
            })
            .finally(() => this._receiptFetches.delete(beadAh.b64));
        this._receiptFetches.set(beadAh.b64, promise);
        return promise;
    }


    /** Make sure we have a ParticipationProtocol */
    ensurePp(ppAh: ActionId, strategy: GetStrategy): void {
      //console.log("ThreadsZvm.fetchPp()", ppAh);
      const maybeThread = this._perspective.threads.get(ppAh);
      if (maybeThread) {
          return;
      }
      catchThrottled(this.zomeProxy.fetchPp({ah: ppAh.hash, strategy}))
        .then(([throttleError, maybe]) => {
        if (!throttleError && !maybe) {
          console.warn(`ParticipationProtocol not found at hash ${ppAh.b64}`);
        }
      })
    }


    /** */
    async fetchUnknownBead(beadAh: ActionId, strategy: GetStrategy/*canNotify: boolean, alternateCreationTime?: Timestamp*/): Promise<void> {
        //console.debug("fetchUnknownBead()", beadAh.b64);
        /** Return info if bead already stored */
        if (this._perspective.getBeadInfo(beadAh) && this._perspective.isPersistent(beadAh.b64)) {
            return;
        }
        const input: GetAhInput = {
            ah:  beadAh.hash,
            strategy,
        };
        /** catchThrottled always resolves to a tuple, so comparing its result to null stopped
         *  after the text lookup: a DM message, a file or an asset was never fetched here. */
        const kind = await fetchBeadOfAnyKind(this.zomeProxy, input);
        if (!kind) {
            console.warn(`Bead not found at hash ${beadAh.b64}`);
        }
    }


    /** */
    async mustFetchUnknownBead(beadAh: ActionId, strategy: GetStrategy): Promise<[TypedBead, BeadType, Timestamp, AgentId] | null> {
        console.log("mustFetchUnknownBead()", beadAh.short);
        const beadInfo = this._perspective.getBeadInfo(beadAh);
        /** Return info if bead already stored */
        if (beadInfo && this._perspective.isPersistent(beadAh.b64)) {
            const typed = this._perspective.getBead(beadAh);
            return [dematerializeTypedBead(typed!, beadInfo.beadType), beadInfo.beadType, beadInfo.creationTime, beadInfo.author];
        }
        /** */
        let creationTime: Timestamp;
        let author: Uint8Array;
        let typed: TypedBead;
        let type: BeadType;

        const input: GetAhInput = {
            ah:  beadAh.hash,
            strategy,
        };

        const textTuple = await this.zomeProxy.fetchTextBead(input);
        if (textTuple == null) {
            const entryTuple = await this.zomeProxy.fetchEntryBead(input);
            if (entryTuple == null) {
                const anyTuple = await this.zomeProxy.fetchAnyBead(input);
                if (anyTuple == null) {
                    const maybe = await this.zomeProxy.fetchEncBead(input);
                    if (!maybe) {
                        console.warn(`Bead not found at hash ${beadAh.b64}`);
                        return null;
                    }
                    [creationTime, author, typed] = maybe;
                    type = ThreadsEntryType.EncryptedBead;
                } else {
                    type = ThreadsEntryType.AnyBead;
                    [creationTime, author, typed] = anyTuple;
                }
            } else {
                type = ThreadsEntryType.EntryBead;
                [creationTime, author, typed] = entryTuple;
            }
        } else {
            type = ThreadsEntryType.TextBead;
            [creationTime, author, typed] = textTuple;
        }
        return [typed, type, creationTime, new AgentId(author)];
    }


    /** */
    async fetchTypedBead(beadAh: ActionId, beadType: BeadType, strategy: GetStrategy/*, canNotify: boolean, alternateCreationTime?: Timestamp*/): Promise<void> {
        if (this._perspective.getBeadInfo(beadAh) && this._perspective.isPersistent(beadAh.b64)) {
            return;
        }
        const input: GetAhInput = {
            ah:  beadAh.hash,
            strategy,
        };
        try {
            switch (beadType) {
                case ThreadsEntryType.TextBead:
                    await catchThrottled(this.zomeProxy.fetchTextBead(input));
                    break;
                case ThreadsEntryType.EntryBead:
                    await catchThrottled(this.zomeProxy.fetchEntryBead(input));
                    break;
                case ThreadsEntryType.AnyBead:
                    await catchThrottled(this.zomeProxy.fetchAnyBead(input));
                    break;
                case ThreadsEntryType.EncryptedBead:
                    await catchThrottled(this.zomeProxy.fetchEncBead(input));
                    break;
            }
        } catch (e: any) {
            console.error(e);
            throw Promise.reject("Bead not found at " + beadAh.short);
        }
    }


    /** */
    private async fetchBeads(ppAh: ActionId, beadLinks: BeadLink[], probedInterval: TimeInterval, strategy: GetStrategy): Promise<void> {
        //console.log("fetchBeads() len = ", beadLinks.length, probedInterval);
        if (beadLinks.length == 0) {
            return;
        }
        let thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            console.warn("Fetching beads for unknown thread", ppAh);
            return;
            //await this.fetchPp(ppAh, true);
            //thread = this._threads.get(ppAh);
        }
        /** fetch_beads resolves each bead's original author zome-side and
         *  rewrites the pulse before it is stored, so for a bead first seen here
         *  the stored author and time are already the original ones: nothing to
         *  override, and nothing for chat-item to ask about. A bead that was
         *  already known keeps whatever it was stored with (storeTypedBead does
         *  not overwrite), so it is left for the per-item lookup as before. */
        const firstSeen = beadLinks.map((bl) => new ActionId(bl.beadAh)).filter((ah) => !this._perspective.getBeadInfo(ah));
        await this.zomeProxy.fetchBeads({ahs: beadLinks.map((bl) => bl.beadAh), strategy});
        thread.addProbedInterval(probedInterval);
        for (const ah of firstSeen) {
            if (!this._cacheOriginalAuthor.has(ah)) {
                this._cacheOriginalAuthor.set(ah, null);
            }
        }
    }


    /** */
    async hideDmThread(agent: AgentId) {
        const agentEh = EntryId.from(agent);
        await this.hideSubject(agentEh);
    }


    /** */
    async unhideDmThread(agent: AgentId) {
        const agentEh = EntryId.from(agent);
        await this.unhideSubject(agentEh);
    }


    /** */
    async hideSubject(subjectHash: LinkableId) {
        await this.zomeProxy.hideSubject(subjectHash.hash);
    }


    /** */
    async unhideSubject(subjectHash: LinkableId) {
        await this.zomeProxy.unhideSubject(subjectHash.hash);
    }


    /** Mentions of @all that were shown, so that a dismissed one does not come back */
    private _handledMentions: Set<string> = new Set();

    /** Store a Mention notification for a bead that mentions @all. It has no inbox link: its id is the bead's hash.
     *  Returns true if it was stored. */
    private storeMentionAll(beadAh: ActionId, ppAh: ActionId, author: AgentId, creationTime: Timestamp): boolean {
        const me = this.cell.address.agentId;
        if (author.equals(me) || this._handledMentions.has(beadAh.b64) || this._perspective.inbox.get(beadAh)) {
            return false;
        }
        /** The same mentions are found again each time: leave out those I already read */
        const thread = this._perspective.threads.get(ppAh);
        if (thread && thread.latestProbeLogTime >= creationTime) {
            return false;
        }
        if (this._perspective.getNotifSetting(ppAh, me) == NotifySetting.Never) {
            return false;
        }
        const notif: ThreadsNotification = {
            event: NotifiableEvent.Mention,
            author,
            timestamp: creationTime,
            createLinkAh: beadAh,
            content: beadAh,
            isLocal: true,
        };
        this._perspective.storeNotification(notif, ppAh);
        this._handledMentions.add(beadAh.b64);
        this.notifySubscribers();
        return true;
    }


    /** */
    async deleteNotification(linkAh: ActionId): Promise<void> {
        console.log("deleteNotification()", linkAh.short, this._perspective.inbox, this._perspective.inboxByThread);
        if (!this._perspective.inbox.get(linkAh)) {
            return;
        }
        /** Delete all new bead notifications from same author in same thread */
        const [ppAh, notif] = this._perspective.inbox.get(linkAh)!;
        /** A local notification has no link to unpublish. See _handledMentions for what keeps it from coming back. */
        if (notif.isLocal) {
            this._perspective.unstoreNotification(linkAh);
            this.notifySubscribers();
            return;
        }
        if (notif.event == NotifiableEvent.NewBead) {
            const notifs = this._perspective.inboxByThread.get(ppAh)!;
            for (const [_author, createLinkAh] of notifs) {
                const prev = this._perspective.inbox.get(createLinkAh)![1];
                if (prev.event == NotifiableEvent.NewBead && prev.author.equals(notif.author) && !linkAh.equals(createLinkAh)) {
                    console.log("deleteNotification() unpublish similar", createLinkAh.short);
                    await this.zomeProxy.unpublishNotification(createLinkAh.hash);
                }
            }
        }
        /** */
        console.log("deleteNotification() unpublish", linkAh.short);
        try {
            await this.zomeProxy.unpublishNotification(linkAh.hash);
        } catch (e) {
            if (this.isMainView) throw e;
            /** The unified view shows a notification from its tip, before its link is here */
            console.warn("deleteNotification() link not found", linkAh.short, e);
            this._perspective.unstoreNotification(linkAh);
        }
        this.notifySubscribers();
    }


    /** The user saw this thread: remove its notifications */
    async clearNotifications(ppAh: ActionId): Promise<void> {
        for (const [linkAh, _notif] of this._perspective.getAllNotificationsForPp(ppAh)) {
            await this.deleteNotification(linkAh);
        }
    }


    /** */
    async flushInbox(): Promise<void> {
        for (const [linkAh, _pair] of this._perspective.getAllNotifications()) {
            await this.deleteNotification(linkAh);
        }
    }


    flushNewAndUnreads() {
        this._perspective.unreads.clear();
        this._perspective.newThreads.clear();
        this.notifySubscribers();
    }


    /** */
    async addFavorite(beadAh: ActionId): Promise<void> {
        await this.zomeProxy.publishFavorite(beadAh.hash);
    }


    /** */
    async removeFavorite(beadAh: ActionId): Promise<void> {
        await this.zomeProxy.unpublishFavorite(beadAh.hash);
    }


    /** get ppAh of Notif */
    async fetchPpAhFromNotification(notif: ThreadsNotification): Promise<ActionId | null> {
        console.log("getPpFromNotification()", notif.event);
        if (NotifiableEvent.Fork === notif.event || NotifiableEvent.NewDmThread === notif.event) {
            return notif.content;
        } else {
            const maybeBeadInfo = this._perspective.getBeadInfo(notif.content);
            if (maybeBeadInfo) {
                return maybeBeadInfo.bead.ppAh;
            }
            const maybe = await this.mustFetchUnknownBead(notif.content, GetStrategy.Local);
            if (!maybe) {
                return null;
            }
            const [typed, beadType, _ts, _author] = maybe;
            const [base, _baseType] = await this.getBaseTypedBead(notif.content, typed, beadType, notif.author); // WARN: Assuming notif sender is also bead author
            return new ActionId(base.bead.ppAh);
        }
    }


    /** -- -- */

    /** */
    async createDmThread(otherAgent: AgentId, weServices?: WeServicesEx): Promise<ActionId> {
        if (this.cell.address.agentId.equals(otherAgent)) {
            throw Promise.reject("Can't DM self");
        }
        /** Give current if already exists */
        const maybePpAh = this._perspective.dmAgents.get(otherAgent);
        if (maybePpAh) {
            await this.unhideDmThread(otherAgent);
            return maybePpAh;
        }
        /** Create new Thread */
        const pp_ah = await this.zomeProxy.publishDmThread({
            otherAgent: otherAgent.hash,
            appletId: getThisAppletId(weServices)
        });
        const ppAh = new ActionId(pp_ah);
        //let ppMat = await this.fetchPp(ppAh); // trigger storage
        await this.publishNotifSetting(ppAh, NotifySetting.AllMessages);
        /* */
        return ppAh;
    }


    isEditThreadFromPeer(ppAh: ActionId): boolean | null {
        const thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            return null;
        }
        if (thread.pp.subject.typeName == SpecialSubjectType.TextBead && thread.title == "EDIT") {
            return !this.cell.address.agentId.equals(thread.author);
        }
        return false;
    }

    /** */
    isThreadDm(ppAh: ActionId): AgentId | null {
        const thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            return null;
        }
        if (thread.pp.subject.typeName == DM_SUBJECT_TYPE_NAME) {
            let other = thread.author;
            if (this.cell.address.agentId.equals(other)) {
                other = new AgentId(intoAnyId(thread.pp.subject.address).b64);
            }
            return other;
        }
        return null;
    }


    /** */
    async storeTypedBead(beadAh: ActionId, typedBead: TypedBeadMat, beadType: BeadType, creationTime: Timestamp, author: AgentId, validation: ValidatedBy, isNew: boolean) {
        //console.debug("ThreadsZvm.storeTypedBead()", beadAh.short, validation);
        /** If bead already known, just update validation status */
        if (this._perspective.getBeadInfo(beadAh)) {
          //console.debug("ThreadsZvm.storeTypedBead() only setValidation", beadAh.short, validation);
          this.setValidation(beadAh.b64, validation);
            return;
        }
        if (!typedBead) {
            console.error("storeTypedBead() Trying to store a null Bead");
            return;
        }
        /** Check if encrypted */
        let beadInfo: BeadInfo;
        let innerPair: [BeadInfo, TypedBaseBeadMat] | undefined = undefined;
        if (beadType == ThreadsEntryType.EncryptedBead) {
            console.debug("ThreadsZvm.storeTypedBead() EncryptedBead", beadAh.short);
            /** Get inner */
            const [innerTyped, innerBeadType] = await this.getBaseTypedBead(beadAh, dematerializeTypedBead(typedBead, beadType), beadType, author);
            /** Store inner Bead */
            const bead = innerTyped.bead;
            const innerBeadInfo = {
                creationTime,
                author,
                beadType: innerBeadType,
                bead: materializeBead(bead)
            } as BeadInfo;
            beadInfo = {
                creationTime,
                author,
                beadType: ThreadsEntryType.EncryptedBead,
                bead: materializeBead(bead)
            } as BeadInfo;
            innerPair = [innerBeadInfo, materializeTypedBead(innerTyped, innerBeadType) as TypedBaseBeadMat];
            // FIXME: Figure out what this was for
            // /** Check and fetch prevBead */
            // const prev = this._perspective.beads.get(innerBeadInfo.bead.prevBeadAh);
            // if (!prev && !innerBeadInfo.bead.prevBeadAh.equals(innerBeadInfo.bead.ppAh)) {
            //     this.fetchUnknownBead(innerBeadInfo.bead.prevBeadAh, GetStrategy.Local); // TODO: Figure out best strategy
            // }
        } else {
            const bead = (typedBead as TypedBaseBeadMat).bead;
            beadInfo = {creationTime, author, beadType, bead} as BeadInfo;
            //console.debug("storeTypedBead()", beadAh, bead.ppAh, typedBead, author);
            // FIXME: Figure out what this was for
            // /** Check and fetch prevBead */
            // const prev = this._perspective.beads.get(beadInfo.bead.prevBeadAh);
            // if (!prev && !beadInfo.bead.prevBeadAh.equals(beadInfo.bead.ppAh)) {
            //     this.fetchUnknownBead(beadInfo.bead.prevBeadAh, GetStrategy.Local); // TODO: Figure out best strategy
            // }
        }
        /** Store in perspective */
        this._perspective.storeTypedBeadWithMeta(beadAh, beadInfo, typedBead, isNew, validation, isNew && !author.equals(this.cell.address.agentId), innerPair);
    }


    /** */
    _decCache: ActionIdMap<BaseBeadKind> = new ActionIdMap<BaseBeadKind>(); // Cache result to avoid throttle
    async getBaseTypedBead(beadAh: ActionId, typedBead: TypedBead, beadType: BeadType, author: AgentId): Promise<[TypedBaseBead, BaseBeadType]> {
        console.log("getBaseTypedBead()", beadAh.short, beadType);
        if (beadType != ThreadsEntryType.EncryptedBead) {
          return [typedBead as TypedBaseBead, beadType];
        }
        if (this._decCache.get(beadAh)) {
            return base2typed(this._decCache.get(beadAh)!);
        }
        let innerBead: BaseBeadKind;
        if (author.equals(this.cell.address.agentId)) {
            innerBead = await this.zomeProxy.decryptMyBead(typedBead as EncryptedBead);
        } else {
            const [error, innerBead2] = await catchThrottled(this.zomeProxy.decryptBead({
                encBead: typedBead as EncryptedBead,
                otherAgent: author.hash,
            }));
            /** If throttled, wait a bit and try again. The bead should be cached by now */
            if (error) {
              await delay(200);
              return this.getBaseTypedBead(beadAh, typedBead, beadType, author);
            }
            innerBead = innerBead2;
        }
        this._decCache.set(beadAh, innerBead);
        return base2typed(innerBead);
    }


    /** -- commit search logs -- */

    /** */
    async commitAllProbeLogs(): Promise<void> {
        console.log("commitAllProbeLogs() start");
        await this.commitUpdateGlobalLog();
        /** Commit each Thread Log */
        for (const ppAh of this._perspective.getAllPps()) {
            const thread = this._perspective.threads.get(ppAh);
            if (thread && !thread.probedUnion) {
                /** Never opened here, so its messages are not known */
                await this.zomeProxy.commitThreadLog({ppAh: ppAh.hash, ts: Date.now() * 1000});
                continue;
            }
            await this.commitThreadProbeLog(ppAh);
        }
    }


    /** Commit Global Log */
    async commitUpdateGlobalLog(maybe_ts?: Timestamp): Promise<void> {
        const maybeLatest = this._perspective.getLatestThread();
        console.log("commitUpdateGlobalLog() maybeLatest", maybeLatest);
        const input: any = {};
        if (maybe_ts) input.maybe_ts = maybe_ts;
        if (maybeLatest) input.maybe_last_known_pp_ah = maybeLatest[0].hash;
        await this.zomeProxy.commitUpdateGlobalLog(input as CommitGlobalLogInput);
    }


    /** */
    async commitThreadProbeLog(ppAh: ActionId): Promise<void> {
        const probeLog = this.nextThreadProbeLog(ppAh);
        if (probeLog) {
            await this.zomeProxy.commitThreadLog(probeLog);
        }
    }


    /** The user leaves this thread: what is in it now counts as read. Never fails. */
    async markThreadSeen(ppAh: ActionId): Promise<void> {
        /** Read now, so that a retry does not include what arrives later */
        const probeLog = this.nextThreadProbeLog(ppAh);
        this.clearNotifications(ppAh).catch((e) => console.warn("clearNotifications() failed", e));
        /** Calls that follow each other quickly are refused, for example when the user looks through some channels */
        for (let attempt = 0; probeLog && attempt < 4; attempt += 1) {
            try {
                await this.zomeProxy.commitThreadLog(probeLog);
                return;
            } catch (e: any) {
                if (!e.throttled) {
                    console.warn("markThreadSeen() failed", e);
                    return;
                }
                await delay(1000 * (attempt + 1));
            }
        }
    }


    /** What to store as seen in this thread. Nothing if that did not change. */
    private nextThreadProbeLog(ppAh: ActionId): ThreadLastProbeLog | undefined {
        const thread = this._perspective.threads.get(ppAh);
        if (!thread || !thread.probedUnion) {
            return undefined;
        }
        const lastTs = thread.beadLinksTree.end.key || thread.creationTime;
        if (lastTs <= thread.latestProbeLogTime) {
            return undefined;
        }
        console.log(`commitThreadProbeLog() Thread "${thread.pp.purpose}":`, thread.probedUnion, thread.latestProbeLogTime, thread.beadLinksTree, thread.beadLinksTree.length);
        const probeLog: ThreadLastProbeLog = {ppAh: ppAh.hash, ts: 0};
        if (thread.beadLinksTree.end.value) probeLog.maybeLastKnownBeadAh = thread.beadLinksTree.end.value.beadAh.hash;
        probeLog.ts = lastTs;
        console.log(`commitThreadProbeLog() probeLog:`, probeLog);
        return probeLog;
    }


    /** -- Misc. -- */

    /** */
    async publishAllFromSnapshot(snapshot: ThreadsSnapshot, authorshipZvm: AuthorshipZvm) {
        console.debug("PubImp() START");

        /** Reset */
        this._perspective = new ThreadsPerspectiveMutable();

        /** -- SemanticTopics -- */
        const topicMapping: ActionIdMap<ActionId> = new ActionIdMap();
        /** Publish each Latest Topic */
        for (const [topicAhB64, title] of Object.values(snapshot.semanticTopics)) {
            if (topicAhB64 == MAIN_TOPIC_ID.b64) {
                this.storeMainTopic();
                continue;
            }
            const newTopicAh = await this.publishSemanticTopic(title);
            console.debug("PubImp() topic", topicAhB64, title, newTopicAh.short);
            topicMapping.set(new ActionId(topicAhB64), newTopicAh);
        }

        /** -- Subjects -- */
        /** Create mapping between subject hash and subject type */
        const ppAhs = snapshot.pps.map((tuple) => tuple[0]);
        const entryAsSubjects: MyDictionary<ThreadsEntryType> = {};
        for (const [subjectHash, _subject] of Object.values(snapshot.subjects)) {
            if (ppAhs.includes(subjectHash)) {
                entryAsSubjects[subjectHash] = ThreadsEntryType.ParticipationProtocol;
                continue;
            }
            const maybeBeadIndex = snapshot.beads.findIndex(([a, _b, _c]) => a == subjectHash);
            if (maybeBeadIndex > -1) {
                const tuple = snapshot.beads[maybeBeadIndex]!;
                entryAsSubjects[subjectHash] = tuple[1].beadType as ThreadsEntryType;
                continue;
            }
            if (topicMapping.get(ActionId.from(subjectHash))) {
                entryAsSubjects[subjectHash] = ThreadsEntryType.SemanticTopic;
                continue;
            }
            // FIXME: Figure out how to map ppAh used as subjectHash
            // Check if its an ActionHash?
            // or check on export if ppAh has "threads" link off of it and add that to the perspective?
        }
        console.debug("PubImp() entryAsSubjects", entryAsSubjects);

        /** -- Threads & Beads -- */
        const ppAhMapping: ActionIdMap<ActionId> = new ActionIdMap();
        const beadAhMapping: ActionIdMap<ActionId> = new ActionIdMap();
        /* Sort PPs by creation time */
        const sortedPps: [ActionId, PpMat, string, Timestamp, AgentId][] = Object.values(snapshot.pps)
            .sort(([_ppAhA, _ppA, _title, creationTimeA, _author], [_ppAhB, _ppB, _titleB, creationTimeB, _authorB]) => {
                return creationTimeA - creationTimeB
            })
            .map(([a, b, c, d, e]) => [new ActionId(a), b, c, d, new AgentId(e)])
        /* Sort Beads by creation time, so they can get their prev bead mapped ah */
        const sortedBeads: [string, BeadInfo, TypedBeadMat][] = Object.values(snapshot.beads).sort(
            ([_beadAhA, beadInfoA, _typedBeadA], [_beadAhB, beadInfoB, _typedBeadB]) => {
                return beadInfoA.creationTime - beadInfoB.creationTime
            })
        /* loop until all beads & pps have been processed ; check if progress is made, otherwise abort */
        let loopCount = 0;
        while (ppAhMapping.size != sortedPps.length || beadAhMapping.size != sortedBeads.length) {
            const totalStart = ppAhMapping.size + beadAhMapping.size;
            console.debug(`PubImp() Loop ${loopCount}: PP: ${ppAhMapping.size}/${sortedPps.length} | Beads: ${beadAhMapping.size}/${sortedBeads.length}`);
            /* Threads: Publish & Map */
            for (const [ppAh, ppMat, title, creationTime, _a] of Object.values(sortedPps)) {
                if (ppAhMapping.get(ppAh)) {
                    continue;
                }
                /* Grab subject mapping */
                const maybeEntrySubject = entryAsSubjects[ppMat.subject.address];
                if (maybeEntrySubject) {
                    const subjectAh = new ActionId(ppMat.subject.address);
                    switch (maybeEntrySubject) {
                        case ThreadsEntryType.ParticipationProtocol: {
                            const newSubjectHash = ppAhMapping.get(subjectAh);
                            if (!newSubjectHash) {
                                continue;
                            }
                            ppMat.subject.address = newSubjectHash.b64;
                        }
                            break;
                        case ThreadsEntryType.SemanticTopic: {
                            const newSubjectHash = topicMapping.get(subjectAh);
                            if (!newSubjectHash) {
                                continue;
                            }
                            ppMat.subject.address = newSubjectHash.b64;
                        }
                            break;
                        default: {
                            const newSubjectHash = beadAhMapping.get(subjectAh);
                            if (!newSubjectHash) {
                                continue;
                            }
                            ppMat.subject.address = newSubjectHash.b64;
                        }
                    }
                }
                /* Publish pp */
                const pp = dematerializePp(ppMat);
                console.debug("PubImp() import publishParticipationProtocol", ppMat);
                const [throttleError, maybePair] = await catchThrottled(this.zomeProxy.publishParticipationProtocol(pp));
                if (throttleError) {
                    continue;
                }
                const [pp_ah, _ts] = maybePair
                const newPpAh = new ActionId(pp_ah);
                ppAhMapping.set(ppAh, newPpAh);
                /* Publish author of new ppAh */
                let authorshipLog = authorshipZvm.perspective.getAuthor(ppAh);
                if (authorshipLog) {
                    await authorshipZvm.ascribeTarget(ThreadsEntryType.ParticipationProtocol, newPpAh, authorshipLog[0], authorshipLog[1]);
                } else {
                    authorshipLog = [creationTime, this.cell.address.agentId];
                }
                /** Publish title update */
                if (title != ppMat.purpose) {
                    await this.editThreadTitle(newPpAh, title);
                }
                /* Store pp */
                this._perspective.storeThread(this.cell, newPpAh, pp, title, authorshipLog[0], authorshipLog[1], ValidatedBy.Me, false);
                console.log(`PubImp() PP ${ppAh.short} -> ${newPpAh.short}`, authorshipLog[0]);
            }
            // FIXME: use Promise.AllSettled();

            /* Beads */
            for (const [beadAhB64, beadInfo, typedBead] of Object.values(sortedBeads)) {
                const beadAh = new ActionId(beadAhB64);
                if (beadAhMapping.get(beadAh)) {
                    continue;
                }
                //console.debug("PubImp() Bead", prettyTimestamp(beadInfo.creationTime), beadAh.short);
                /* Grab pp mapping */
                const newPpAh = ppAhMapping.get(beadInfo.bead.ppAh);
                if (!newPpAh) {
                    console.warn("PubImp() bead aborted. Pp mapping not found.", beadInfo.bead.ppAh);
                    continue;
                }
                //console.debug(`PubImp() Bead newPpAh: ${newPpAh.short}`);
                /* Grab prev bead mapping */
                let newPrevBeadAh: ActionId | undefined = undefined;
                if (beadInfo.bead.prevBeadAh.equals(beadInfo.bead.ppAh)) {
                    newPrevBeadAh = newPpAh;
                } else {
                    newPrevBeadAh = beadAhMapping.get(beadInfo.bead.prevBeadAh);
                }
                if (!newPrevBeadAh) {
                    console.warn("PubImp() Missing prev Bead", beadInfo.bead.prevBeadAh);
                    continue;
                }
                const nextBead: Bead = {ppAh: newPpAh.hash, prevBeadAh: newPrevBeadAh.hash};
                /* Determine Bead content */
                let content: TypedContent | EntryBeadMat | EncryptedBeadContent;
                switch (beadInfo.beadType) {
                    case ThreadsEntryType.EncryptedBead: {
                        /** Don't do encrypted beads */
                        continue;
                        // const encBead = typedBead as EncryptedBead;
                        // const otherAgent: AgentId = beadInfo.author.b64 != this.cell.address.agentId.b64
                        //   ? beadInfo.author
                        //   : new AgentId(this._perspective.threads.get(beadInfo.bead.ppAh)!.pp.subject.address);
                        // content = {encBead, otherAgent};
                    }
                        break;
                    case ThreadsEntryType.TextBead:
                        content = (typedBead as TextBeadMat).value;
                        break;
                    //case ThreadsEntryType.EntryBead: content = (typedBead as EntryBeadMat).sourceEh; break;
                    case ThreadsEntryType.EntryBead:
                        content = (typedBead as EntryBeadMat);
                        break;
                    case ThreadsEntryType.AnyBead:
                        const typedAny = typedBead as AnyBeadMat;
                        try {
                            content = weaveUrlToWal(typedAny.value);
                        } catch (e) {
                            console.warn("weaveUrlToWal() failed during import & publish:", e);
                            continue;
                        }
                        break;
                }
                /* Publish bead */
                let authorshipLog = authorshipZvm.perspective.getAuthor(beadAh);
                if (!authorshipLog) {
                    authorshipLog = [beadInfo.creationTime, this.cell.address.agentId];
                }
                const beadType = beadInfo.beadType == ThreadsEntryType.EntryBead ? "EntryBeadImport" : beadInfo.beadType as BeadType; // copy entry bead verbatim
                const [newBeadAh, _global_time_anchor, _newTm] = await this.publishTypedBeadAt(beadType, content, nextBead, authorshipLog[0], authorshipLog[1]);
                beadAhMapping.set(beadAh, newBeadAh);
                /** Publish authorship for new bead */
                if (authorshipZvm.perspective.getAuthor(beadAh) != undefined) {
                    await authorshipZvm.ascribeTarget(beadInfo.beadType, newBeadAh, beadInfo.creationTime, beadInfo.author);
                }
                //console.debug(`PubImp() Bead ${beadAh.short} -> ${newBeadAh.short}`, authorshipLog[0]);
            }
            /* Break loop if no progress made */
            const totalEnd = ppAhMapping.size + beadAhMapping.size;
            if (totalEnd == totalStart) {
                console.warn("PubImp() Publish loop ended because no progress made: " + totalEnd + " / " + (sortedPps.length + sortedBeads.length));
                break;
            }
            loopCount += 1
        }
        console.debug(`PubImp() looped ${loopCount} times. pps: ${ppAhMapping.size}/${sortedPps.length} ; beads: ${beadAhMapping.size}`);
        //console.log("PubImp() beads", this._perspective.beads);

        /** -- EmojiReactions -- */
        /** Publish each reaction link with bead mapping */
        for (const [beadAhB64, pairs] of Object.values(snapshot.emojiReactions)) {
            const beadAh = new ActionId(beadAhB64);
            for (const [author, emojis] of pairs) {
                const newBeadAh = beadAhMapping.get(beadAh);
                if (!newBeadAh) {
                    console.warn("PubImp() Bead not found in mapping", beadAh);
                    continue;
                }
                const new_bead_ah = newBeadAh!.hash;
                const from = new AgentId(author).hash;
                for (const emoji of emojis) {
                    await this.zomeProxy.publishReaction({bead_ah: new_bead_ah, from, emoji});
                    ///*const succeeded =*/await this.storeEmojiReaction(beadAh, author, emoji);
                }
            }
        }

        /** -- Favorites -- */
        /** Publish each Favorite link with bead mapping */
        for (const oldBeadAh of snapshot.favorites) {
            const newBeadAh = beadAhMapping.get(new ActionId(oldBeadAh));
            if (!newBeadAh) {
                console.log("Favorite bead not found:", oldBeadAh, beadAhMapping);
                continue;
            }
            await this.addFavorite(newBeadAh);
        }

        /** -- Hidden -- */
        /** Publish each hidden link with mapping if it's an EntryHash */
        for (const anyHashB64 of snapshot.hiddens) {
            const anyHash = intoDhtId(anyHashB64);
            if (anyHash.hashType == HoloHashType.Entry) {
                await this.hideSubject(anyHash);
            } else {
                const ah = new ActionId(anyHashB64);
                const newPpAh = ppAhMapping.get(ah);
                if (!newPpAh) {
                    console.log("Hidden subject unknown:", ah);
                    continue;
                }
                await this.hideSubject(newPpAh);
            }
        }

        /** other */
        await this.pullAllSubjects(GetStrategy.Local); // ?? better to call probeAll ??
    }


    /** Form TypedBasedBead from content and bead */
    async content2Typed(bead: Bead, content: TypedContent, beadType: BaseBeadType): Promise<TypedBaseBead> {
        switch (beadType) {
            case ThreadsEntryType.TextBead:
                return {value: content as string, bead} as TextBead;
                break;
            case ThreadsEntryType.EntryBead:
                const fileContent = content as FileContent;
                const entryInfo: AddEntryAsBeadInput = {
                    eh: fileContent.eh.hash,
                    bead,
                    zomeName: "zFiles", // FilesProxy.DEFAULT_ZOME_NAME,
                    roleName: "rFiles", // FILES_CELL_NAME
                    // creationTime,
                    // author,
                    subType: fileContent.type,
                    size: fileContent.size,
                };
                const [entry_bead, _creation_ts] = await this.zomeProxy.createEntryBead(entryInfo);
                return entry_bead;
                break;
            case ThreadsEntryType.AnyBead:
                //const encHrl = encodeHrl(content as Hrl);
                const wurl = weaveUrlFromWal(content as WAL);
                return {
                    bead,
                    value: wurl,
                    typeInfo: "wal",
                } as AnyBead;
                break;
            default:
                throw Error("Unknown beadType: " + beadType);
                break;
        }
    }


    /** */
    unstoreUnreadThread(threadHash: ActionId) {
        this._perspective.unstoreUnreadThread(threadHash);
        this.notifySubscribers();
    }


    /** */
    isSelfModerator(ppAh: ActionId): boolean {
        //console.log("isSelfModerator()", ppAh);
        const thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            return false;
        }
        if (thread.pp.moderation.moderators.length > 0) {
            const moderators: AgentPubKeyB64[] = thread.pp.moderation.moderators.map((m) => new AgentId(m).b64);
            return moderators.includes(this.cell.address.agentId.b64);
        }
        return false;
    }


    /** */
    async flagBead(beadAh: ActionId) {
        await this.zomeProxy.flagBead(beadAh.hash);
    }


    /** */
    private async attemptBan(ppAh: ActionId, author: AgentId) {
        console.log("AttemptBan()", ppAh.short, author.short);
        /* Grab rules */
        const thread = this._perspective.threads.get(ppAh);
        if (!thread) {
            return;
        }
        if (thread.pp.moderation.moderators.length > 0) {
            /* count flags */
            let infringements: Uint8Array[] = [];
            const flags = this._perspective.flags.get(ppAh);
            if (!flags) {
                return;
            }
            for (const [linkAh, curBeadAh] of flags) {
                const info = this._perspective.beads.get(curBeadAh);
                if (info && author.equals(info[0].author)) {
                    infringements.push(linkAh.hash);
                }
            }
            /* ban if limit reached */
            console.log("AttemptBan() count", infringements.length, thread.pp.moderation.allowedFlags);
            if (infringements.length > thread.pp.moderation.allowedFlags) {
                await this.zomeProxy.banAgent({vilain: author.hash, pp_ah: ppAh.hash, infringements});
            }
        }
    }


    /** */
    canParticipate(ppAh: ActionId, agent: AgentId): boolean {
        const isBanned = this._perspective.hasBan(ppAh, agent);
        const thread = this._perspective.threads.get(ppAh)!;
        const isAllowed = thread.pp.limitations.allowedAgents.length == 0
            || thread.pp.limitations.allowedAgents.map((hash) => new AgentId(hash).b64).includes(agent.b64)
        return isAllowed && !isBanned;
    }


    /** -- Signaling / Notifying -- */

    /** */
    async castNotificationTip(linkAh: ActionId, agent: AgentId, notification: ThreadsNotification, extra: NotificationTipBeadData | NotificationTipPpData): Promise<void> {
        let ppAh = notification.content;
        if (NotifiableEvent.Mention === notification.event || NotifiableEvent.Reply === notification.event
            || NotifiableEvent.NewBead === notification.event) {
            const beadAh = notification.content;
            const beadInfo = this._perspective.getBeadInfo(beadAh);
            ppAh = beadInfo!.bead.ppAh;
        }
        const notificationTip: ThreadsNotificationTip = {
            event: notification.event,
            author: notification.author,
            timestamp: notification.timestamp,
            content: notification.content,
            /** */
            link_ah: linkAh,
            pp_ah: ppAh,
            //data: Array.from(extra),
            data: extra,
        }
        console.log("castNotificationTip()", notificationTip, agent/*, notification.author*/);
        const notifTip: ThreadsAppTip = {type: "notification", data: notificationTip};
        const serTip = this._encoder.encode(notifTip);
        if (this.isMainView) {
            this.broadcastTip({AppCustom: serTip}, [agent]);
        } else if (this._notifiedHere.has(notification.content.b64)) {
            this.castTipTo({AppCustom: serTip}, [agent]);
        }
    }


    /** */
    protected override async handleLinkPulse(pulse: LinkPulseMat, from: AgentId) {
        //const isSignalFromSelf = this.cell.address.agentId.equals(from);
        const isAuthorSelf = this.cell.address.agentId.equals(pulse.author);

        switch (pulse.link_type) {
            case ThreadsLinkType.Inbox:
                //delay(1000).then(() => {this.handleInboxLink(pulse, from); this.notifySubscribers();});
                /*await*/ this.handleInboxLink(pulse, from);
                break;
            case ThreadsLinkType.Hide:
                if (!isAuthorSelf) {
                    return;
                }
                //console.debug("handleLinkPulse() hide", pulse.target);
                this._perspective.storeHidden(pulse.target, StateChangeType.Create == pulse.state);
                break;
            case ThreadsLinkType.Dm: {
                //console.debug("handleLinkPulse() Dm", pulse.base.short);
                const targetAh = new ActionId(pulse.target.b64);
                const forPeer = AgentId.from(pulse.base);
                const isForMe = forPeer.equals(this.cell.address.agentId);
                if (!isAuthorSelf && !isForMe) {
                    return;
                }
                this.ensurePp(targetAh, GetStrategy.Local);
                /** Notify peer of DmThread */
                if (!isForMe && pulse.isNew) {
                    await this.notifyOnce(targetAh, () => this.zomeProxy.notifyPeer({
                        content: targetAh.hash,
                        who: forPeer.hash,
                        event_index: getIndexByVariant(NotifiableEvent, NotifiableEvent.NewDmThread)
                    }));
                }
            }
                break;
            case ThreadsLinkType.EmojiReaction: {
                const baseAh = new ActionId(pulse.base.b64);
                if (StateChangeType.Create == pulse.state) {
                    const decoder = new TextDecoder('utf-8');
                    const emoji = decoder.decode(pulse.tag);
                    //console.warn("EmojiReaction CreateLink:", link.tag, emoji);
                    this._perspective.storeEmojiReaction(baseAh, pulse.author, emoji);
                    this.setValidation(pulse.create_link_hash.b64, pulse.validatedBy);
                }
                if (StateChangeType.Delete == pulse.state) {
                    const decoder = new TextDecoder('utf-8');
                    const emoji = decoder.decode(pulse.tag);
                    //console.warn("EmojiReaction DeleteLink:", link.tag, emoji);
                    this._perspective.unstoreEmojiReaction(baseAh, pulse.author, emoji);
                }
            }
                break;
            case ThreadsLinkType.Banned: {
                const ppAh = new ActionId(pulse.base.b64);
                const agent = AgentId.from(pulse.target.b64);
                if (StateChangeType.Create == pulse.state) {
                    this._perspective.storeBan(ppAh, agent);
                    this.setValidation(pulse.create_link_hash.b64, pulse.validatedBy);
                    if (pulse.isNew && isAuthorSelf) {
                        /** Notify bead author that they have been banned */
                        if (this._canNotify && !this.cell.address.agentId.equals(agent)) {
                            await this.zomeProxy.notifyPeer({
                                content: ppAh.hash,
                                who: agent.hash,
                                event_index: getIndexByVariant(NotifiableEvent, NotifiableEvent.Banned),
                            });
                        }
                    }
                }
            }
                break;
            case ThreadsLinkType.Flagged: {
                const ppAh = new ActionId(pulse.base.b64);
                const beadAh = new ActionId(pulse.target.b64);
                /** Delete */
                // TODO
                // if (StateChangeType.Delete == pulse.state) {
                //   this._perspective.unstoreFlag(ppAh, targetAh);
                // }
                /** Create */
                if (StateChangeType.Create == pulse.state) {
                    this._perspective.storeFlag(ppAh, beadAh, pulse.create_link_hash);
                    this.setValidation(pulse.create_link_hash.b64, pulse.validatedBy);
                    if (pulse.isNew && isAuthorSelf) {
                        let author = await this.getRecordAuthor(intoDhtId(beadAh.b64), GetStrategy.Local); // TODO: Figure out best strategy
                        /** Notify bead author that it has been flagged */
                        if (this._canNotify && !this.cell.address.agentId.equals(author)) {
                            await this.zomeProxy.notifyPeer({
                                content: beadAh.hash,
                                who: author.hash,
                                event_index: getIndexByVariant(NotifiableEvent, NotifiableEvent.Flagged),
                            });
                        }
                        /** Check if self should ban author */
                        await this.attemptBan(ppAh, author);
                    }
                }
            }
                break;
            case ThreadsLinkType.NotifySetting: {
                //console.debug("handleLinkPulse() NotifySetting", pulse.base.short);
                const baseAh = new ActionId(pulse.base.b64);
                if (StateChangeType.Create == pulse.state) {
                    const index = pulse.tag[0] as number;
                    const setting = getVariantByIndex(NotifySetting, index) as NotifySetting;
                    //console.warn("NotifySetting CreateLink:", link.tag, setting, index);
                    const peer = AgentId.from(pulse.target);
                    this._perspective.storeNotifSetting(baseAh, peer, setting);
                }
                // if (StateChangeType.Delete in state) {
                //   this.unstoreNotifSetting(encodeHashToBase64(intoAgentPubKey(decodeHashFromBase64(target))));
                // }
            }
                break;
            case ThreadsLinkType.Favorite: {
                // console.debug("handleLinkPulse() Favorite", pulse.target.short);
                if (pulse.author.equals(this.cell.address.agentId)) {
                    const targetAh = new ActionId(pulse.target.b64);
                    if (StateChangeType.Create == pulse.state) {
                        this._perspective.storeFavorite(targetAh);
                    }
                    if (StateChangeType.Delete == pulse.state) {
                        this._perspective.unstoreFavorite(targetAh);
                    }
                }
            }
                break;
            case ThreadsLinkType.Threads: {
                /** Where a thread is filed. Only creates matter: a probe never returns the
                 *  deleted link of a moved thread, and the newest link wins in fileThread().
                 *  DM threads are reached through Dm links, their agent base is skipped. */
                if (StateChangeType.Create != pulse.state || pulse.base.hashType == HoloHashType.Agent) {
                    return;
                }
                this._perspective.fileThread(new ActionId(pulse.target.b64), intoAnyId(pulse.base.b64), pulse.timestamp);
            }
                break;
            case ThreadsLinkType.TitleFix: {
                //console.log("handleLinkPulse() TitleFix", pulse.target.short);
                const ppAh = new ActionId(pulse.target.b64);
                if (StateChangeType.Create == pulse.state) {
                    const decoder = new TextDecoder('utf-8');
                    const title = decoder.decode(pulse.tag);
                    const maybe = this._perspective.threads.get(ppAh);
                    if (maybe) {
                        maybe.setTitle(title)
                    } else {
                        this._channelTitleCache.set(ppAh, title); // title for unknown thread, cache it for now
                    }
                }
                // if (StateChangeType.Delete == pulse.state) {
                //   this._perspective.unstoreFavorite(targetAh);
                // }
            }
                break;
        }
    }

    _channelTitleCache: ActionIdMap<string> = new ActionIdMap<string>();


    /** */
    _authorCache: AnyIdMap<AgentId> = new AnyIdMap<AgentId>();

    async getRecordAuthor(dh: DhtId, strategy: GetStrategy): Promise<AgentId> {
        /* Skip MAIN_TOPIC_ID */
        if (dh.equals(MAIN_TOPIC_ID)) {
            return this.cell.address.agentId;
        }
        /* */
        const maybe = this._authorCache.get(dh.b64);
        if (maybe) {
            return maybe;
        }
        const a = strategy == GetStrategy.Local
            ? await this.zomeProxy.getRecordAuthorFromLocal(dh.hash)
            : await this.zomeProxy.getRecordAuthorFromNetwork(dh.hash)
        const id = new AgentId(a);
        this._authorCache.set(dh.b64, id);
        return id;
    }


    /** */
    private _validationObservers: ActionIdMap<Set<LitElement>> = new ActionIdMap();
    subscribeBeadValidation(ah: ActionId, el: LitElement) {
      if (!this._validationObservers.get(ah)) {
        this._validationObservers.set(ah, new Set());
      }
      this._validationObservers.get(ah)!.add(el);
    }


    /** */
    setValidation(hash: AnyDhtHashB64, validation: ValidatedBy) {
      this._perspective.setValidation(hash, validation);
      this.notifySubscribers();
    }

    /** */
    protected override async handleEntryPulse(pulse: EntryPulseMat, from: AgentId) {
        //console.debug("ThreadsZvm.handleEntryPulse()", pulse, pulse.ah.b64, from.b64);
        //const isSignalFromSelf = this.cell.address.agentId.equals(from);
        const isEntryFromSelf = this.cell.address.agentId.equals(pulse.author);

        switch (pulse.entryType) {
            case ThreadsEntryType.EncryptedBead:
            case ThreadsEntryType.AnyBead:
            case ThreadsEntryType.EntryBead:
            case ThreadsEntryType.TextBead:
                const encBead = this._decoder.decode(pulse.bytes) as TypedBead;
                if (StateChangeType.Create == pulse.state) {
                    try {
                        const elems = this._validationObservers.get(pulse.ah);
                        if (elems) {
                          elems.forEach((el: LitElement) => el.requestUpdate());
                          if (pulse.validatedBy == ValidatedBy.Network) {
                            this._validationObservers.delete(pulse.ah);
                          }
                        }
                        await this.handleBeadEntryPulse(pulse, encBead, from);
                    } catch (_e) {
                        /** skip encryptedBead not for me */
                    }
                }
                break;
            case ThreadsEntryType.SemanticTopic:
                const semTopic = this._decoder.decode(pulse.bytes) as SemanticTopic;
                if (StateChangeType.Create == pulse.state) {
                    this._perspective.storeSemanticTopic(pulse.ah, semTopic.title, pulse.author);
                }
                if (StateChangeType.Update == pulse.state) {
                    console.log("ThreadsZvm Update SemanticTopic", pulse);
                    this._perspective.updateSemanticTopic(pulse.ah, pulse.origAh!, semTopic.title, pulse.author);
                }
                break;
            case ThreadsEntryType.ParticipationProtocol:
              console.debug("received ParticipationProtocol()", pulse.ah.b64, pulse.validatedBy);
              if (StateChangeType.Delete == pulse.state) {
                //console.log("RECEIVED DELETE PP SIGNAL", pulse.origAh);
                this._perspective.storeDeletedThread(pulse.origAh!);
                /** Return now because the pulse doesn't have the bytes */
                return;
              }
              const pp = this._decoder.decode(pulse.bytes) as ParticipationProtocol;
              /** Skip signal only pp */
              if (pulse.validatedBy == ValidatedBy.None) {
                    console.debug("ThreadsZvm PP received via signal. Don't show and look for gossip");
                    this._signaledPps.add(pulse.ah.b64);
                    delay(5000)
                        .then(() => this.probeAllInner());
                    return;
              }
              /** Skip DM PP's for other agents */
              if (pp.subject.typeName == DM_SUBJECT_TYPE_NAME) {
                    const forAgent = new AgentId(pp.subject.address);
                    if (!isEntryFromSelf && !this.cell.address.agentId.equals(forAgent)) {
                        console.debug("DM PP not for me");
                        return;
                    }
              }
              /** */
              if (StateChangeType.Create == pulse.state) {
                    const maybeTitle = this._channelTitleCache.get(pulse.ah);
                    const maybe = await this.getOriginalAuthor(pulse.ah);
                    const author = maybe? new AgentId(maybe[1]) : pulse.author;
                    const origTs = maybe? maybe[0] : pulse.ts;
                    //console.log("EntryPulse | storeThread", prettyTimestamp(pulse.ts), prettyTimestamp(origTs));
                    const already = this._perspective.threads.get(pulse.ah);
                    const isNewLive = !this.isMainView && !isEntryFromSelf && this._signaledPps.delete(pulse.ah.b64);
                    // @ts-ignore
                    this._perspective.storeThread(this.cell, pulse.ah, pp, maybeTitle, origTs, author, pulse.validatedBy, pulse.isNew || isNewLive);
                    /** grab latest title edit */
                    if (!already) {
                      console.debug("calling getPpTitle()", pulse.ah.b64);
                      this.zomeProxy.getPpTitle({ah: pulse.ah.hash, strategy: GetStrategy.Local})
                        .catch((e) => {
                          console.debug("calling getPpTitle() failed", e);
                        });
                    }
                    /** grab latest text-bead edit if it's an EDIT thread */
                    if (pp.purpose == "EDIT") {
                      if (!already && !isEntryFromSelf) {
                        /*await*/ this.pullNewEditThreadBeads(pulse.ah, origTs);
                      } else {
                        /*await*/ this.pullLatestBeads(pulse.ah, origTs);
                      }
                    }
                    /** */
                    if (pulse.isNew && this._canNotify) {
                        if (isEntryFromSelf) {
                            /** Notify Subject author */
                            if (this.cell.address.dnaId.b64 == pp.subject.dnaHashB64 && pp.subject.typeName != DM_SUBJECT_TYPE_NAME) {
                                let author = await this.getRecordAuthor(intoDhtId(pp.subject.address), GetStrategy.Local); // TODO: Figure out best Get strategy
                                if (!this.cell.address.agentId.equals(author)) {
                                    await this.zomeProxy.notifyPeer({
                                        content: pulse.ah.hash,
                                        who: author.hash,
                                        event_index: getIndexByVariant(NotifiableEvent, NotifiableEvent.Fork),
                                    });
                                }
                            }
                            ///** Dev test: Signal a fake 2nd thread */
                            //pulse.ah = await ActionId.random();
                            //pulse.eh = await EntryId.random();
                            //await this.broadcastTip({Entry: dematerializeEntryPulse(pulse, Object.values(ThreadsEntryType))});
                        }
                        // Should be set when receiving inbox item
                        // else {
                        //   if (pp.subject.typeName == DM_SUBJECT_TYPE_NAME) {
                        //     /* Set NotifSetting for new DmThread */
                        //     console.log("NewDmThread.publishNotifSetting() signal", pulse.ah);
                        //     await this.publishNotifSetting(pulse.ah, NotifySetting.AllMessages);
                        //   }
                        // }
                    }
              }
              break;
            case ThreadsEntryType.GlobalLastProbeLog: {
                const globalLog = this._decoder.decode(pulse.bytes) as GlobalLastProbeLog;
                this._perspective.storeGlobalLog(globalLog.ts);
            }
                break;
            case ThreadsEntryType.ThreadLastProbeLog: {
                const threadLog = this._decoder.decode(pulse.bytes) as ThreadLastProbeLog;
                this._perspective.storeThreadLog(threadLog);
            }
                break;
        }
    }


    /** */
    private async handleInboxLink(pulse: LinkPulseMat, from: AgentId) {
        const forAgent = AgentId.from(pulse.base);
        const isLinkFromMe = this.cell.address.agentId.equals(pulse.author);
        const isForMe = this.cell.address.agentId.equals(forAgent);

        console.debug("handleInboxLink()", isLinkFromMe, this.cell.address.agentId.equals(from), isForMe, pulse.validatedBy, pulse.create_link_hash.b64);

        if (!isForMe && !isLinkFromMe || pulse.validatedBy == ValidatedBy.None) {
            return;
        }

        /** */
        if (StateChangeType.Update == pulse.state) {
            console.error("Not possible to Update a link");
            return;
        }
        if (StateChangeType.Delete == pulse.state) {
            //const isNew = linkInfo.state.Delete;
            console.log("handleInboxLink() Delete", forAgent.short, this.cell.address.agentId.short);
            if (isForMe) {
                await this._perspective.unstoreNotification(pulse.create_link_hash);
            }
            return;
        }
        /** Check & Clear if was requested by AppTip */
        if (this._missingLinkAhs.size > 0) {
            console.debug!("handleInboxLink() this._missingLinkAhs", pulse.create_link_hash.b64, this._missingLinkAhs);
            const maybe = this._missingLinkAhs.get(pulse.create_link_hash)
            if (maybe) {
                console.debug!("handleInboxLink() remove missing");
                (this._dvmParent as ThreadsDvm).addSignaledNotif(maybe);
                this._missingLinkAhs.delete(pulse.create_link_hash);
            }
            if (this._missingLinkAhs.size == 0) {
                console.debug!("handleInboxLink() clearInterval");
                clearInterval(this._notifLoopIntervalId);
                this._notifLoopIntervalId = undefined;
            }
        }
        /** Form ThreadsNotification */
        const index = pulse.tag[0] as number;
        const event = getVariantByIndex(NotifiableEvent, index) as NotifiableEvent;
        console.log("handleInboxSignal() Create ThreadsNotification", pulse.isNew, event, pulse.tag, forAgent.short);
        const notif: ThreadsNotification = {
            event,
            author: pulse.author,
            timestamp: pulse.timestamp,
            createLinkAh: pulse.create_link_hash,
            content: ActionId.from(pulse.target),
        };
        /** Another view of mine can be the one that notifies: see notifyOnce() */
        if (isLinkFromMe && pulse.isNew) {
            this._notifiedContents.add(pulse.target.b64);
        }
        /** I got notified by a peer */
        if (isForMe) {
            /** Store Notification */
            const ppAh = await this.fetchPpAhFromNotification(notif);
            /** make sure we have the content signaled in the notification */
            if (ppAh) {
                this.ensurePp(ppAh, GetStrategy.Local); // We should probably fetch it for future use
                /** Publish a NotifySetting.AllMessages for this thread if non exists */
                if (NotifiableEvent.NewDmThread === event && pulse.isNew) {
                    if (this.isMainView) {
                        const ppAh = new ActionId(notif.content.b64);
                        console.log("NewDmThread notif:", ppAh, notif.createLinkAh);
                        const notifSettings = this._perspective.notifSettings.get(ppAh);
                        if (notifSettings) {
                            const notifSetting = notifSettings.get(this.cell.address.agentId);
                            if (!notifSetting) {
                                await this.publishNotifSetting(ppAh, NotifySetting.AllMessages);
                                console.log("NewDmThread.publishNotifSetting()", ppAh);
                            }
                        } else { // Not sure but should probably publish setting if we didn't find any
                            await this.publishNotifSetting(ppAh, NotifySetting.AllMessages);
                            console.log("NewDmThread.publishNotifSetting() None found", ppAh);
                        }
                        ///* auto delete since we don't want it to show up in UI */
                        //await this.deleteNotification(notif.createLinkAh);
                    }
                } else {
                    this._perspective.storeNotification(notif, ppAh);
                }
            }
            return;
        }
        /** */
        if (!pulse.isNew || !isLinkFromMe) {
            return;
        }
        /** I notified a peer */
        /** Tip peer that we send them a notification */
        let extra: NotificationTipBeadData | NotificationTipPpData;
        if (NotifiableEvent.NewDmThread === event || NotifiableEvent.Fork === event) {
            console.log("Signaling new PP notification to peer", forAgent, pulse.target);
            const ppAh = new ActionId(pulse.target.b64);
            /** This link can arrive before the thread itself is stored */
            this.ensurePp(ppAh, GetStrategy.Local);
            for (let i = 0; i < 50 && !this._perspective.threads.has(ppAh); i++) {
                await delay(100);
            }
            const thread = this._perspective.threads.get(ppAh);
            if (!thread) {
                console.warn("Could not signal the new thread to the peer: thread not found", ppAh.b64);
                return;
            }
            const ppData: NotificationTipPpData = {pp: thread.pp, creationTime: thread.creationTime};
            extra = ppData;
        } else {
            /** NewBead, Mention, Reply */
            console.log("Signaling new Bead notification to peer", forAgent, pulse.target);
            const beadAh = new ActionId(pulse.target.b64);
            const beadInfo = this._perspective.getBeadInfo(beadAh);
            const typed = this._perspective.getBead(beadAh);
            const beadData: NotificationTipBeadData = {
                typed: dematerializeTypedBead(typed!, beadInfo!.beadType),
                beadType: beadInfo!.beadType,
                creationTime: beadInfo!.creationTime
            };
            extra = beadData;
        }
        await this.castNotificationTip(pulse.create_link_hash, forAgent, notif, extra);
    }


    /**
     * Move bead within the BLM tree if necessary. This can be necessary when receiving beads from a channel imported
     * by another peer as the ascribe link would be received after the initial inclusion of the bead.
     */
    moveBead(ah: ActionId, newTs: number) {
        const baseBeadInfo = this._perspective.getBaseBeadInfo(ah);
        if (!baseBeadInfo) {
            //console.debug("ThreadsZvm.moveBead() canceled. no base base info found", prettyTimestamp(newTs));
            return;
        }
        const thread = this._perspective.threads.get(baseBeadInfo.bead.ppAh);
        if (!thread) {
            //console.debug("ThreadsZvm.moveBead() canceled. no thread found", prettyTimestamp(newTs));
            return;
        }
        const maybeTs = thread.findCreationTime(ah);
        const blm = thread.getAtKey(baseBeadInfo.creationTime);
        if (!blm) {
            //console.debug("ThreadsZvm.moveBead() canceled. blm not found", prettyTimestamp(newTs)) ;
            return;
        }
        if (baseBeadInfo.creationTime == newTs && maybeTs && maybeTs == newTs)  {
            //console.debug("ThreadsZvm.moveBead() canceled. same ts", prettyTimestamp(newTs));
            return;
        }
        thread.moveItem(maybeTs!, newTs);
        this.notifySubscribers();
    }


    /** */
    private _cacheOriginalAuthor = new ActionIdMap<[Timestamp, Uint8Array] | null>();

    getCachedOriginalAuthor(ah: ActionId): [Timestamp, Uint8Array] | null {
        return this._cacheOriginalAuthor.get(ah) ?? null;
    }

    /** */
    async getOriginalAuthor(ah: ActionId): Promise<[Timestamp, Uint8Array] | null> {
        /** null is an answer too: "nothing to override". `!= undefined` read a
         *  cached null as a miss and asked the zome again on every mount. */
        if (this._cacheOriginalAuthor.has(ah)) {
            return this._cacheOriginalAuthor.get(ah)!;
        }
        const [throttleError, res] = await catchThrottled(this.zomeProxy.getOriginalAuthor({lh: ah.hash, strategy: GetStrategy.Local})); // FIXME strategy
        if (!throttleError) {
            this._cacheOriginalAuthor.set(ah, res);
            return res;
        }
        return null;
    }


    /** */
    private async handleBeadEntryPulse(pulse: EntryPulseMat, typed: TypedBead, from: AgentId): Promise<void> {
        const beadAh = pulse.ah;
        const beadType = pulse.entryType as BeadType;
        const typedMat = materializeTypedBead(typed, beadType);
        //console.debug("handleBeadEntry()", pulse.validatedBy, beadType, pulse.ah.b64, typedMat);
        /** Store Bead */
        let author = pulse.author;
        let creationTime = pulse.ts;
        await this.storeTypedBead(beadAh, typedMat, beadType, creationTime, author, pulse.validatedBy, pulse.isNew);
        // /** Dev test: Signal a 2nd entry */
        // if (pulse.isNew && this.cell.address.agentId.equals(from) && pulse.visibility == "Public") {
        //   pulse.ah = await ActionId.random();
        //   pulse.eh = await EntryId.random();
        //   await this.broadcastTip({Entry: dematerializeEntryPulse(pulse, Object.values(ThreadsEntryType))});
        // }
        /** Someone else's live @all: make the mention here, since no inbox link is sent for it */
        if (beadType == ThreadsEntryType.TextBead && !this.cell.address.agentId.equals(author)
            && creationTime > this._perspective.globalProbeLogTs && mentionsAll((typed as TextBead).value)) {
            const ppAh = (typedMat as unknown as TypedBaseBeadMat).bead.ppAh;
            if (this.storeMentionAll(beadAh, ppAh, author, creationTime) && this.isMainView) {
                (this._dvmParent as ThreadsDvm).addSignaledThreadsNotif(this._perspective.inbox.get(beadAh)![1]);
            }
        }
        /** Check if I need to notify peers */
        let notifs: NotifyPeerInput[] = [];
        if (pulse.isNew && this.cell.address.agentId.equals(from)) {
            /** Get base info */
            let ppAh: ActionId;
            let prevBeadAh: ActionId;
            if (beadType == ThreadsEntryType.EncryptedBead) {
                console.log("handleBeadEntry() create new EncryptedBead", beadAh.short);
                const decBeadPair = this._perspective.decBeads.get(beadAh)!;
                ppAh = decBeadPair[0].bead.ppAh;
                prevBeadAh = decBeadPair[0].bead.prevBeadAh;
            } else {
                const baseBead = typedMat as unknown as TypedBaseBeadMat;
                ppAh = baseBead.bead.ppAh;
                prevBeadAh = baseBead.bead.prevBeadAh;
                /* Notify Mentions */
                if (beadType == ThreadsEntryType.TextBead) {
                    const textBead = typed as TextBead;
                    /** @all reaches everyone through the bead's index flag, so named mentions need no inbox link either */
                    const mentionees = mentionsAll(textBead.value)? [] : parseMentions(textBead.value, (this._dvmParent as any).profilesZvm);
                    console.log("handleBeadEntry() mentions", mentionees.length, mentionees, textBead.value);
                    for (const mentionee of mentionees) {
                        notifs.push({
                            content: beadAh.hash,
                            who: mentionee.hash,
                            event_index: getIndexByVariant(NotifiableEvent, NotifiableEvent.Mention),
                        });
                    }
                }
            }
            /** Notify Reply */
            /** Notify reply if prevBead in Bead is different from last known bead for pp and not in a DM thread */
            if (this._canNotify && !prevBeadAh.equals(ppAh)) { // Thread's first bead has ppAh equals prevBeadAh
                const isDmThread = this.isThreadDm(ppAh);
                const thread = this._perspective.threads.get(ppAh);
                if (!thread) {
                    throw Promise.reject("Missing thread for BeadEntry");
                }
                const lastKnownBead = thread.getLast(2); // new bead is already stored in thread, get the one before that
                const hasJumpedBead = lastKnownBead.length > 1 && !lastKnownBead[0]!.beadAh.equals(prevBeadAh);
                //console.log("handleBeadEntry() hasJumpedBead", hasJumpedBead, isDmThread, lastKnownBead, prevBeadAh);
                if (hasJumpedBead && !isDmThread) {
                    let reply_author = await this.getRecordAuthor(prevBeadAh, GetStrategy.Local); // TODO: Figure out best strategy
                    notifs.push({
                        content: beadAh.hash,
                        who: reply_author.hash,
                        event_index: getIndexByVariant(NotifiableEvent, NotifiableEvent.Reply)
                    });
                }
            }
            await this.notifyPeers(ppAh, beadAh, notifs);
        }
    }


    /** Handle AppCustomTip */
    private _missingLinkAhs: ActionIdMap<ThreadsNotificationTip> = new ActionIdMap();
    private _notifLoopIntervalId: any | undefined = undefined;

    /** Unified view: who reads the open conversation. Only a main view sends tips, and the group's
     *  own view may not be open, so the unified view sends to these people itself.
     *  The receiver skips the duplicate when both are open. */
    directPeers: AgentId[] = [];

    override broadcastTip(tip: TipProtocol, agents?: AgentId[], timeoutMs?: number): void {
        if (this.isMainView || agents) {
            super.broadcastTip(tip, agents, timeoutMs);
            return;
        }
        this.castTipTo(tip, this.directPeers, timeoutMs);
    }

    private castTipTo(tip: TipProtocol, agents: AgentId[], timeoutMs?: number): void {
        const peers = agents.filter((agent) => !agent.equals(this.cell.address.agentId)).map((agent) => agent.hash);
        if (peers.length == 0) {
            return;
        }
        this.zomeProxy.call('cast_tip', {tip, peers}, undefined, timeoutMs ?? 10 * 1000)
            .catch((e: any) => console.warn("castTipTo() failed: ", e));
    }


    /** Threads that a peer just made: known from a signal, not stored yet */
    private _signaledPps: Set<string> = new Set();

    /** What peers were notified about, by any of my views */
    private _notifiedContents: Set<string> = new Set();
    /** What peers were notified about by this unified view */
    private _notifiedHere: Set<string> = new Set();

    /** Peers get one notification, also when the group's own view and the unified view are both open.
     *  The group's own view sends at once. The unified view sends what is written in its open
     *  conversation, if the other view did not do so after a few seconds. */
    private async notifyOnce(content: LinkableId, send: () => Promise<unknown>): Promise<void> {
        if (this.isMainView) {
            await send();
            return;
        }
        if (this.directPeers.length == 0) {
            return;
        }
        /** Not awaited: the message must show at once */
        delay(3000).then(async () => {
            if (this._notifiedContents.has(content.b64)) {
                return;
            }
            this._notifiedHere.add(content.b64);
            await send();
        }).catch((e) => console.warn("notifyOnce() failed", e));
    }


    override handleCustomTip(serTip: Uint8Array, from: AgentId): ZomeSignalProtocol | undefined {
        const appTip = this._decoder.decode(serTip) as ThreadsAppTip;
        if (appTip.type != "notification") {
            return;
        }
        /** Handle Notification Tip */
        const notifTip = appTip.data;
        console.log(`ThreadZvm.handleCustomTip() Received notifTip of type ${JSON.stringify(notifTip.event)}:`, notifTip, from, this._missingLinkAhs, this._notifLoopIntervalId);
        /** The unified view shows it from the tip. Its link comes later, and has the same id. */
        if (!this.isMainView) {
            if (NotifiableEvent.NewDmThread !== notifTip.event) {
                this._perspective.storeNotification({
                    event: notifTip.event,
                    author: from,
                    timestamp: notifTip.timestamp,
                    createLinkAh: notifTip.link_ah,
                    content: notifTip.content,
                }, notifTip.pp_ah);
                this.notifySubscribers();
            }
            return;
        }
        /** Poll with an interval until we get it from the DHT */
        if (this.isMainView && !this._missingLinkAhs.has(notifTip.link_ah)) {
            this._missingLinkAhs.set(notifTip.link_ah, notifTip);
            /** _notifLoopStarting as well as the interval id: the interval is
             *  only set once the first probe resolves, so a burst of tips would
             *  otherwise each fire their own probeInbox() in the same tick. The
             *  proxy throttles the duplicates and, with no catch on the promise,
             *  each one surfaced as "Uncaught (in promise) Throttled spam:
             *  probe_inbox()". */
            if (!this._notifLoopIntervalId && !this._notifLoopStarting) {
                this._notifLoopStarting = true;
                console.log(`ThreadZvm.handleCustomTip() calling probeInbox(GetStrategy.Network) from `, from.b64);
                catchThrottled(this.zomeProxy.probeInbox(GetStrategy.Network))
                    .then(() => {
                        this._notifLoopStarting = false;
                        this._notifLoopIntervalId = setInterval(async () => {
                            console.log("Polling Inbox for Missing links...");
                            try {
                                await this.zomeProxy.probeInbox(GetStrategy.Network);
                            } catch (e: any) {
                                if (e && e.throttled) {
                                    /** Transient: it collided with another probe. Keep polling. */
                                    return;
                                }
                                console.error("Error when calling probeInbox() stopping the call loop.", e);
                                clearInterval(this._notifLoopIntervalId);
                                this._notifLoopIntervalId = undefined;
                            }
                        }, 5000);
                    })
                    .catch((e) => {
                        this._notifLoopStarting = false;
                        console.error("Error when calling probeInbox()", e);
                    });
            }
        }

        return;

        //let ppAh: ActionId = notifTip.pp_ah;
        // let signal: ZomeSignalProtocol | undefined = undefined;
        // /** Store received Entry */
        // if (NotifiableEvent.Mention == notifTip.event || NotifiableEvent.Reply == notifTip.event || NotifiableEvent.NewBead == notifTip.event) {
        //   const {typed, beadType, creationTime} = notifTip.data as NotificationTipBeadData;
        //   const beadAh = notifTip.content;
        //   console.log(`notifTip ${JSON.stringify(notifTip.event)}:`, beadAh, typed);
        //   const entryPulse: EntryPulse = {
        //     ah: beadAh.hash,
        //     eh: EntryId.empty().hash,
        //     ts: creationTime,
        //     author: from.hash,
        //     state: {Create: true},
        //     def: {
        //       entry_index: getIndexByVariant(ThreadsEntryType, beadType),
        //       zome_index: 42,
        //       visibility: "Public",
        //     },
        //     bytes: this._encoder.encode(typed),
        //   };
        //   signal = {Entry: entryPulse};
        // }
        // if (NotifiableEvent.NewDmThread == notifTip.event || NotifiableEvent.Fork === notifTip.event) {
        //   const {pp, creationTime} = notifTip.data as NotificationTipPpData;
        //   console.log(`notifTip ${JSON.stringify(notifTip.event)}:`, creationTime, pp);
        //   const entryPulse: EntryPulse = {
        //     ah: notifTip.content.hash,
        //     eh: EntryId.empty().hash,
        //     ts: creationTime,
        //     author: from.hash,
        //     state: {Create: true},
        //     def: {
        //       entry_index: getIndexByVariant(ThreadsEntryType, ThreadsEntryType.ParticipationProtocol),
        //       zome_index: 42,
        //       visibility: "Public",
        //     },
        //     bytes: this._encoder.encode(pp),
        //   };
        //   signal = {Entry: entryPulse};
        // }
        //
        // ///* Brutal way to make sure we have the content signaled in the notification */
        // //await this.probeAllLatest();
        // /** */
        // const notif: ThreadsNotification = {
        //   event: notifTip.event,
        //   author: notifTip.author,
        //   timestamp: notifTip.timestamp,
        //   content: notifTip.content,
        //   createLinkAh: notifTip.link_ah,
        // }
        // console.log(`handleAppTip() storeNotification:`, notif);
        // /** make sure we have the content signaled in the notification */
        // /*await*/ this.fetchPp(ppAh);
        // /** */
        // if (NotifiableEvent.NewDmThread != notifTip.event) {
        //   this.probeAllLatest()
        //   //this._perspective.storeNotification(notif, ppAh);
        // }
        // return signal;
    }


    /** */
    private async notifyPeers(ppAh: ActionId, content: LinkableId, notifs: NotifyPeerInput[]) {
        console.log("notifyPeers()", ppAh, notifs, this.isMainView);
        await this.notifyOnce(content, () => this.sendNotifications(ppAh, content, notifs));
    }


    /** */
    private async sendNotifications(ppAh: ActionId, content: LinkableId, notifs: NotifyPeerInput[]) {
        /** Get latest notif settings */
        let settings = await this.pullNotifSettings(ppAh);
        /** Get alls & nevers */
        let nevers: AgentId[] = [];
        let alls: AgentId[] = [];
        for (const [agent, setting, _ah] of settings) {
            const peer = agent;
            switch (setting) {
                case NotifySetting.Never:
                    nevers.push(peer);
                    break;
                case NotifySetting.AllMessages:
                    alls.push(peer);
                    break;
                default:
                    break;
            }
        }
        /** Keep only notifiable peers */
        const notifieds: AgentPubKeyB64[] = [];
        const notifies = notifs
            .filter((notif) => !nevers.map((agentId) => agentId.b64).includes(enc64(notif.who)))
            .map((notif) => {
                notifieds.push(new AgentId(notif.who).b64);
                return this.zomeProxy.notifyPeer(notif);
            });
        /** notify peers with AllMessage notifSetting */
        for (const peer of alls) {
            if (notifieds.includes(peer.b64)) {
                continue;
            }
            const newNotif: NotifyPeerInput = {
                content: content.hash,
                who: peer.hash,
                event_index: getIndexByVariant(NotifiableEvent, NotifiableEvent.NewBead),
            }
            notifies.push(this.zomeProxy.notifyPeer(newNotif));
        }
        /** */
        await Promise.all(notifies);
    }
}
