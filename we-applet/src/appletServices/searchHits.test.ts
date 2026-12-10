import {test} from "node:test";
import assert from "node:assert/strict";
import {nameMatches, rankThreads, snippetOf, type ThreadCandidate} from "./searchHits.ts";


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
  {ppAhB64: "old", name: "Random", beads: [{ahB64: "o1", text: "the cat", time: 10}]},
  {ppAhB64: "new", name: "Pets", beads: [
    {ahB64: "n1", text: "a cat", time: 20},
    {ahB64: "n2", text: "cat again", time: 30},
    {ahB64: "n3", text: "cats", time: 25},
  ]},
  {ppAhB64: "named", name: "Cat lovers", beads: []},
  {ppAhB64: "none", name: "Dogs", beads: []},
];

test("rankThreads puts name matches first, then the newest message", () => {
  const ranked = rankThreads(candidates, ["cat"], 50, 5);
  assert.deepEqual(ranked.map((r) => r.ppAhB64), ["named", "new", "old"]);
  assert.deepEqual(ranked[0]!.matches, []);
  assert.equal(ranked[0]!.matchCount, 0);
});

test("rankThreads keeps the newest matches up to the limit and counts all", () => {
  const ranked = rankThreads(candidates, ["cat"], 50, 2);
  const pets = ranked.find((r) => r.ppAhB64 == "new")!;
  assert.deepEqual(pets.matches.map((m) => m.beadAhB64), ["n2", "n3"]);
  assert.equal(pets.matchCount, 3);
});

test("rankThreads stops at the hit limit", () => {
  assert.equal(rankThreads(candidates, ["cat"], 1, 5).length, 1);
  assert.equal(rankThreads(candidates, ["cat"], 0, 5).length, 0);
});
