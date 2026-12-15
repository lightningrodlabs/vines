import {AppClient} from "@holochain/client";
import {AppletHash, SearchHit, SearchMatch, SearchOptions, WAL, WeaveServices} from "@theweave/api";
import {wrapPathInSvg} from "@ddd-qc/we-utils";
import {ActionId} from "@ddd-qc/cell-proxy";
import {mdiCommentTextMultiple} from "@mdi/js";
import {searchThreads, VinesApp} from "@vines/app";
import {mostRecentHits, rankThreads, toMs, VinesSearchOpenContext} from "./searchHits";


/**
 * The app that Moss searches. Moss sends its search requests to the Tool's main view, which is the
 * iframe where `createVinesApplet()` builds this app, so the search reads the messages it holds.
 */
let resolveApp: (app: VinesApp) => void;
const searchApp: Promise<VinesApp> = new Promise((resolve) => resolveApp = resolve);

export function setSearchApp(app: VinesApp) {
  resolveApp(app);
}


/**
 * Threads whose name or messages match the search, one hit per thread. Each match is a message,
 * and opening it opens the thread at that message. The search covers the messages this agent
 * already loaded.
 */
export async function searchAssets(
  _appletClient: AppClient,
  _appletHash: AppletHash,
  _weServices: WeaveServices,
  searchFilter: string,
  options: SearchOptions,
): Promise<SearchHit[]> {
  if (!searchFilter.trim()) return [];
  const app = await searchApp;
  const hits: SearchHit[] = [];
  for (let i = 0; i < app.hvms.length; i += 1) {
    const cell = searchThreads(app.threadsDvm(i), searchFilter);
    const ranked = rankThreads(cell.threads, cell.keywords, options.limit, options.maxMatchesPerHit);
    const dnaHash = cell.dnaId.hash;
    for (const result of ranked) {
      const wal: WAL = {hrl: [dnaHash, new ActionId(result.ppAhB64).hash]};
      const hit: SearchHit = {wal, assetInfo: {name: result.name, icon_src: wrapPathInSvg(mdiCommentTextMultiple)}};
      /** Holochain times are in microseconds, Moss's in milliseconds */
      const lastModified = toMs(result.lastModified);
      if (lastModified !== undefined) hit.lastModified = lastModified;
      if (result.matches.length) {
        hit.matches = result.matches.map((m): SearchMatch => {
          const openContext: VinesSearchOpenContext = {beadAh: m.beadAhB64};
          const match: SearchMatch = {snippet: m.snippet, openContext};
          const timestamp = toMs(m.time);
          if (timestamp !== undefined) match.timestamp = timestamp;
          return match;
        });
      }
      if (result.matchCount > result.matches.length) hit.matchCount = result.matchCount;
      hits.push(hit);
    }
  }
  /** With several Vines cells, keep the most recent hits of all of them */
  return mostRecentHits(hits, options.limit);
}


/** For a Moss that does not call searchAssets: the same threads, as plain WALs */
export async function search(appletClient: AppClient, appletHash: AppletHash, weServices: WeaveServices, searchFilter: string): Promise<Array<WAL>> {
  const hits = await searchAssets(appletClient, appletHash, weServices, searchFilter, {limit: 50, maxMatchesPerHit: 0});
  return hits.map((h) => h.wal);
}
