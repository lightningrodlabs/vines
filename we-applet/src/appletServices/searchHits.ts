/** The pure part of the Moss search: ranking threads and cutting snippets. No Vines or Weave imports, so node can test it. */

/** A message that passed the search filters. */
export interface FoundBead {
  ahB64: string,
  text: string,
  /** Creation time, in microseconds */
  time: number,
}

/** A thread that the search looks at, with the messages in it that matched. */
export interface ThreadCandidate {
  ppAhB64: string,
  name: string,
  /** Time of the thread's newest message, or its creation time, in microseconds */
  lastModified: number,
  beads: FoundBead[],
}

export interface Snippet {
  before: string,
  match: string,
  after: string,
}

export interface ThreadMatch {
  beadAhB64: string,
  snippet: Snippet,
  /** Creation time of the message, in microseconds */
  time: number,
}

export interface ThreadResult {
  ppAhB64: string,
  name: string,
  /** In microseconds */
  lastModified: number,
  matches: ThreadMatch[],
  /** All the matching messages in the thread, also the ones left out of `matches` */
  matchCount: number,
}

/** What a match's `openContext` holds: the message for the thread view to scroll to. */
export interface VinesSearchOpenContext {
  beadAh: string,
}

/** Characters of text on each side of the match in a snippet */
const RADIUS = 40;


/**
 * The snippet for a message: the first keyword that occurs in it, with text on each side.
 * Line breaks become spaces, because Moss shows a snippet on one line.
 * With no keyword in the text (a search by author or date only), the snippet is the start of the text.
 */
export function snippetOf(text: string, keywords: string[]): Snippet {
  const flat = text.replace(/\s+/g, " ").trim();
  const flatLC = flat.toLowerCase();
  let best: [number, number] | undefined;
  for (const keyword of keywords) {
    if (!keyword) continue;
    const at = flatLC.indexOf(keyword.toLowerCase());
    if (at >= 0 && (!best || at < best[0])) {
      best = [at, keyword.length];
    }
  }
  if (!best) {
    const after = flat.length > 2 * RADIUS ? flat.slice(0, 2 * RADIUS) + "…" : flat;
    return {before: "", match: "", after};
  }
  const [start, length] = best;
  const end = start + length;
  const from = Math.max(0, start - RADIUS);
  const to = Math.min(flat.length, end + RADIUS);
  return {
    before: (from > 0 ? "…" : "") + flat.slice(from, start),
    match: flat.slice(start, end),
    after: flat.slice(end, to) + (to < flat.length ? "…" : ""),
  };
}


/** True if the name holds one of the keywords, ignoring case */
export function nameMatches(name: string, keywords: string[]): boolean {
  const nameLC = name.toLowerCase();
  return keywords.some((keyword) => !!keyword && nameLC.includes(keyword.toLowerCase()));
}


/**
 * The threads to return to Moss: those whose name holds a keyword or that have a matching message.
 * The most recently modified threads come first, and `limit` keeps the most recent ones.
 * Each thread keeps its newest `maxMatchesPerHit` messages as matches.
 */
export function rankThreads(candidates: ThreadCandidate[], keywords: string[], limit: number, maxMatchesPerHit: number): ThreadResult[] {
  const found: ThreadResult[] = [];
  for (const thread of candidates) {
    const inName = nameMatches(thread.name, keywords);
    if (!inName && thread.beads.length == 0) continue;
    const beads = [...thread.beads].sort((a, b) => b.time - a.time);
    found.push({
      ppAhB64: thread.ppAhB64,
      name: thread.name,
      /** A matching message can be newer than the thread's last known one */
      lastModified: Math.max(thread.lastModified, beads.length ? beads[0]!.time : 0),
      matches: beads.slice(0, Math.max(0, maxMatchesPerHit)).map((bead) => ({
        beadAhB64: bead.ahB64,
        snippet: snippetOf(bead.text, keywords),
        time: bead.time,
      })),
      matchCount: beads.length,
    });
  }
  return found
    .sort((a, b) => b.lastModified - a.lastModified)
    .slice(0, Math.max(0, limit));
}


/** A Holochain time (microseconds) as Moss wants it (milliseconds). 0 or less is an unknown time. */
export function toMs(us: number): number | undefined {
  return us > 0 ? Math.floor(us / 1000) : undefined;
}


/**
 * Keeps the `limit` most recent hits: most recent `lastModified` first, hits without a time last.
 * Used to merge the hits of several Vines cells.
 */
export function mostRecentHits<H extends {lastModified?: number}>(hits: H[], limit: number): H[] {
  const time = (h: H) => h.lastModified ?? -Infinity;
  return [...hits]
    .sort((a, b) => time(b) - time(a))
    .slice(0, Math.max(0, limit));
}
