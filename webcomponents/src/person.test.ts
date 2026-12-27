import {test} from "node:test";
import assert from "node:assert/strict";
import {distinctFaces, distinctNames, groupHue, namesDiffer} from "./person.ts";

const p = (nickname: string, avatar?: string) => ({nickname, fields: (avatar? {avatar} : {}) as Record<string, string>});

test("same profile everywhere: one name, one face", () => {
  const faces = [p("Alex", "a.png"), p("Alex", "a.png")];
  assert.deepEqual(distinctNames(faces), ["Alex"]);
  assert.equal(distinctFaces(faces).length, 1);
});
test("other name with the same picture: two names, one face", () => {
  const faces = [p("Alex", "a.png"), p("Lexi", "a.png")];
  assert.deepEqual(distinctNames(faces), ["Alex", "Lexi"]);
  assert.equal(distinctFaces(faces).length, 1);
});
test("same name with another picture: one name, two faces", () => {
  const faces = [p("Alex", "a.png"), p("Alex", "b.png")];
  assert.equal(distinctNames(faces).length, 1);
  assert.equal(distinctFaces(faces).length, 2);
});
test("more than two names keep their order", () => {
  assert.deepEqual(distinctNames([p("C"), p("A"), p("B"), p("A")]), ["C", "A", "B"]);
});
test("names to mention: only those that differ", () => {
  assert.deepEqual(namesDiffer([p("A"), p("A")], [p("Me"), p("Me")]), {theirs: false, mine: false});
  assert.deepEqual(namesDiffer([p("A"), p("B")], [p("Me"), p("Me")]), {theirs: true, mine: false});
});
test("a group keeps its hue", () => {
  assert.equal(groupHue("uhC0kabc"), groupHue("uhC0kabc"));
  assert.ok(groupHue("x") >= 0 && groupHue("x") < 360);
});
