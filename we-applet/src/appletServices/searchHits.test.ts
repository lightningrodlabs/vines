import {test} from "node:test";
import assert from "node:assert/strict";
import {mostRecentHits, nameMatches, rankThreads, snippetOf, toMs, type ThreadCandidate} from "./searchHits.ts";


test("snippetOf cuts text around the first keyword, ignoring case", () => {
  const text = "a".repeat(60) + " Hello world " + "b".repeat(60);
  const s = snippetOf(text, ["WORLD"]);
  assert.equal(s.match, "world");
  assert.ok(s.before.startsWith("…"));
  assert.ok(s.before.endsWith("Hello "));
  assert.ok(s.after.endsWith("…"));
  assert.equal(s.after.length, 40 + 1);
});

test("snippetOf picks the earliest of several keywords and flattens line breaks", () => {
  const s = snippetOf("one\ntwo\n\nthree", ["three", "two"]);
  assert.deepEqual(s, {before: "one ", match: "two", after: " three"});
});

test("snippetOf without a keyword in the text gives its start", () => {
  assert.deepEqual(snippetOf("short text", []), {before: "", match: "", after: "short text"});
  const long = snippetOf("x".repeat(100), ["zzz"]);
  assert.equal(long.after, "x".repeat(80) + "…");
});

test("nameMatches ignores case and empty keywords", () => {
  assert.ok(nameMatches("General / Chat", ["general"]));
  assert.ok(!nameMatches("General", [""]));
  assert.ok(!nameMatches("General", []));
});

const candidates: ThreadCandidate[] = [
  {ppAhB64: "old", name: "Random", lastModified: 10, beads: [{ahB64: "o1", text: "the cat", time: 10}]},
  {ppAhB64: "new", name: "Pets", lastModified: 40, beads: [
    {ahB64: "n1", text: "a cat", time: 20},
    {ahB64: "n2", text: "cat again", time: 30},
    {ahB64: "n3", text: "cats", time: 25},
  ]},
  {ppAhB64: "named", name: "Cat lovers", lastModified: 15, beads: []},
  {ppAhB64: "none", name: "Dogs", lastModified: 50, beads: []},
];

test("rankThreads puts the most recently modified thread first", () => {
  const ranked = rankThreads(candidates, ["cat"], 50, 5);
  assert.deepEqual(ranked.map((r) => r.ppAhB64), ["new", "named", "old"]);
  assert.deepEqual(ranked.map((r) => r.lastModified), [40, 15, 10]);
  assert.deepEqual(ranked[1]!.matches, []);
  assert.equal(ranked[1]!.matchCount, 0);
});

test("rankThreads takes a matching message newer than the thread's lastModified", () => {
  const stale: ThreadCandidate[] = [{ppAhB64: "t", name: "T", lastModified: 5, beads: [{ahB64: "b", text: "cat", time: 99}]}];
  assert.equal(rankThreads(stale, ["cat"], 50, 5)[0]!.lastModified, 99);
});

test("rankThreads keeps the newest matches up to the limit, with their times, and counts all", () => {
  const ranked = rankThreads(candidates, ["cat"], 50, 2);
  const pets = ranked.find((r) => r.ppAhB64 == "new")!;
  assert.deepEqual(pets.matches.map((m) => [m.beadAhB64, m.time]), [["n2", 30], ["n3", 25]]);
  assert.equal(pets.matchCount, 3);
});

test("rankThreads keeps the most recent threads at the hit limit", () => {
  assert.deepEqual(rankThreads(candidates, ["cat"], 1, 5).map((r) => r.ppAhB64), ["new"]);
  assert.equal(rankThreads(candidates, ["cat"], 0, 5).length, 0);
});

test("rankThreads with maxMatchesPerHit 0 gives no matches but counts them", () => {
  const pets = rankThreads(candidates, ["cat"], 50, 0).find((r) => r.ppAhB64 == "new")!;
  assert.deepEqual(pets.matches, []);
  assert.equal(pets.matchCount, 3);
});

test("rankThreads with no keywords and no matching message gives nothing", () => {
  const empty: ThreadCandidate[] = candidates.map((c) => ({...c, beads: []}));
  assert.deepEqual(rankThreads(empty, [], 50, 5), []);
});

test("rankThreads puts a thread without a known time last", () => {
  const timeless: ThreadCandidate[] = [
    {ppAhB64: "t0", name: "cat", lastModified: 0, beads: []},
    {ppAhB64: "t1", name: "cat", lastModified: 1, beads: []},
  ];
  assert.deepEqual(rankThreads(timeless, ["cat"], 50, 5).map((r) => r.ppAhB64), ["t1", "t0"]);
});

test("toMs turns microseconds into milliseconds, and 0 into no time", () => {
  assert.equal(toMs(1_700_000_000_123_456), 1_700_000_000_123);
  assert.equal(toMs(0), undefined);
});

test("mostRecentHits sorts the hits of several cells, puts hits without a time last, then cuts", () => {
  const hits = [{id: "a", lastModified: 10}, {id: "x"}, {id: "b", lastModified: 30}, {id: "c", lastModified: 20}];
  assert.deepEqual(mostRecentHits(hits, 10).map((h) => h.id), ["b", "c", "a", "x"]);
  assert.deepEqual(mostRecentHits(hits, 2).map((h) => h.id), ["b", "c"]);
  assert.deepEqual(mostRecentHits(hits, 0), []);
});
