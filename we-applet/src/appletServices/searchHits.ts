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
}

export interface ThreadResult {
  ppAhB64: string,
  name: string,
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
 * Threads whose name matches come first, then the thread with the newest matching message.
 * Each thread keeps its newest `maxMatchesPerHit` messages as matches.
 */
export function rankThreads(candidates: ThreadCandidate[], keywords: string[], limit: number, maxMatchesPerHit: number): ThreadResult[] {
  const found: Array<{result: ThreadResult, inName: boolean, newest: number}> = [];
  for (const thread of candidates) {
    const inName = nameMatches(thread.name, keywords);
    if (!inName && thread.beads.length == 0) continue;
    const beads = [...thread.beads].sort((a, b) => b.time - a.time);
    found.push({
      result: {
        ppAhB64: thread.ppAhB64,
        name: thread.name,
        matches: beads.slice(0, Math.max(0, maxMatchesPerHit)).map((bead) => ({
          beadAhB64: bead.ahB64,
          snippet: snippetOf(bead.text, keywords),
        })),
        matchCount: beads.length,
      },
      inName,
      newest: beads.length ? beads[0]!.time : 0,
    });
  }
  return found
    .sort((a, b) => Number(b.inName) - Number(a.inName) || b.newest - a.newest)
    .slice(0, Math.max(0, limit))
    .map((f) => f.result);
}
