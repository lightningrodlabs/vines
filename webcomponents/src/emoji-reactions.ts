import {Database} from "emoji-picker-element";


/**
 * Emoji data served by the app itself (copied by each vite.config.ts from
 * emoji-picker-element-data), so reactions work offline and under Moss's CSP.
 * Without it the picker fetches the data from jsDelivr.
 * Relative, because the applet is served from its own root: see we-applet/vite.config.ts.
 */
export const EMOJI_DATA_SOURCE = "./emoji-picker-data/data.json";

/** Shown until the user has favorites of their own, and to fill the row up */
const DEFAULT_QUICK_REACTIONS = ["👍", "❤️", "😂"];

export const QUICK_REACTION_COUNT = DEFAULT_QUICK_REACTIONS.length;


/** One database for the whole app: every picker on the page shares the same IndexedDB */
let _db: Database | undefined;
function db(): Database {
  if (!_db) {
    _db = new Database({dataSource: EMOJI_DATA_SOURCE});
  }
  return _db;
}


let _quick: string[] = DEFAULT_QUICK_REACTIONS;
let _refresh: Promise<string[]> | undefined;

/** The last known quick reactions; never waits */
export function quickReactions(): string[] {
  return _quick;
}


/** The user's most used emoji, padded with the defaults */
export function refreshQuickReactions(): Promise<string[]> {
  if (!_refresh) {
    _refresh = db().getTopFavoriteEmoji(QUICK_REACTION_COUNT)
      .then((top) => {
        /** Custom emoji have no unicode; this app has none, but the type allows them */
        const list = top.map((e) => "unicode" in e? e.unicode : "").filter((u) => !!u);
        for (const d of DEFAULT_QUICK_REACTIONS) {
          if (list.length >= QUICK_REACTION_COUNT) break;
          if (!list.includes(d)) list.push(d);
        }
        _quick = list;
        return _quick;
      })
      .catch((e) => {
        console.warn("Could not read favorite emoji", e);
        return _quick;
      })
      .finally(() => _refresh = undefined);
  }
  return _refresh;
}


/** The picker counts its own clicks; a quick reaction must be counted here */
export async function countQuickReaction(unicode: string): Promise<void> {
  try {
    await db().incrementFavoriteEmojiCount(unicode);
  } catch (e) {
    console.warn("Could not count favorite emoji", e);
  }
}
