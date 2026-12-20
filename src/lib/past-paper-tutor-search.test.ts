import assert from "node:assert/strict";
import { pastPaperTutorSearchHref, pastPaperTutorSearchParams, resolvePastPaperTutorIntent } from "./past-paper-tutor-search";

{
  const params = pastPaperTutorSearchParams({
    subject: "Mathematics",
    board: "Cambridge",
    level: "A Level",
    syllabusCode: "9709",
  });
  assert.equal(params.get("subject"), "Mathematics");
  assert.equal(params.get("board"), "Cambridge");
  assert.equal(params.get("level"), "A Level");
  assert.equal(params.get("syllabusCode"), "9709");
  assert.equal(params.get("q"), null, "syllabus code must not be stuffed into q");
}

{
  const href = pastPaperTutorSearchHref({
    subject: "Physics",
    board: "Edexcel",
    level: "GCSE",
    syllabusCode: "1PH0",
  });
  assert.match(href, /^\/search\?/);
  assert.match(href, /subject=Physics/);
  assert.match(href, /board=Edexcel/);
  assert.match(href, /syllabusCode=1PH0/);
}

for (const [code, level] of [["7115", "O Level"], ["0450", "IGCSE"]] as const) {
  const intent = resolvePastPaperTutorIntent({ code });
  assert.deepEqual(intent, { subject: "Business", board: "Cambridge", level, syllabusCode: code });
  const params = new URLSearchParams(pastPaperTutorSearchHref(intent!).split("?")[1]);
  assert.equal(params.get("subject"), "Business");
  assert.equal(params.get("level"), level);
  assert.equal(params.get("syllabusCode"), code);
}

assert.equal(resolvePastPaperTutorIntent({ code: "9999" }), null);
assert.equal(resolvePastPaperTutorIntent({ q: "7115" }), null);
assert.deepEqual(resolvePastPaperTutorIntent({ q: "Chemistry" }), { subject: "Chemistry", board: undefined, level: undefined });
assert.deepEqual(resolvePastPaperTutorIntent({ code: "7115", subject: "Physics", board: "Cambridge" }),
  { subject: "Physics", board: "Cambridge", level: undefined });
assert.equal(resolvePastPaperTutorIntent({ code: "7115", board: "AQA" }), null);

console.log("past-paper-tutor-search.test.ts: ok");
