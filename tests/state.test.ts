import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import {
  apply,
  completed,
  decode,
  empty,
  encode,
  exportScratch,
  focus,
  fresh,
  importScratch,
  move,
  place,
  progress,
  review,
  transition,
  update,
} from "../web/core/state";
import { choose, manual } from "../web/core/markers";
import { archive, decisions, report } from "../web/core/output";
import {
  lessonProject,
  lessons,
  parseSolution,
  personal,
  reference,
  result,
  solution,
  values,
} from "../web/core/project";
import { InputError, limits, parseJson } from "../web/core/text";

const source = "<<<<<<< left\nmine\n=======\ntheirs\n>>>>>>> right\n";
const lesson = lessonProject("welcome");
const answer = reference(lesson.lesson!)[0];
const run = review(lesson, apply(lesson, empty(lesson), answer));
const sample = encode(update(fresh(), "welcome", run));

test("one undo per decision even after automatic grading, redo restores the grade", () => {
  const wrong = choose(lesson.spots[0].part, "theirs");
  const first = review(lesson, apply(lesson, empty(lesson), wrong));
  const pass = review(lesson, apply(lesson, first, answer));
  assert.equal(completed(lesson, first.now), false);
  assert.equal(completed(lesson, pass.now), true);
  assert.equal(review(lesson, pass), pass);
  assert.equal(pass.past.length, 2);
  assert.deepEqual(move(pass).now, first.now);
  assert.deepEqual(move(move(pass), true), pass);
  assert.throws(() => review(lesson, empty(lesson)), InputError);
});
test("choosing a different decision after undo cuts the redo branch and caps retained history", () => {
  let current = empty(lesson);
  assert.throws(() => move(current), InputError);
  for (let i = 0; i < 55; i++)
    current = apply(lesson, current, manual(lesson.spots[0].part, String(i), true));
  assert.equal(current.past.length, limits.history);
  let prev = move(current);
  assert.equal(prev.now.picks[0]?.value, "53\n");
  prev = apply(lesson, prev, null);
  assert.throws(() => move(prev, true), InputError);
  assert.equal(prev.now.checked, false);
  assert.deepEqual(prev.now.picks, [null]);
});
test("navigation fills the next hole, wraps and jumps to a failed path", () => {
  const p = lessonProject("rename");
  const picks = reference(p.lesson!);
  let t = place(p, empty(p), 2);
  assert.throws(() => place(p, t, -1), InputError);
  assert.throws(() => place(p, t, 1.5), InputError);
  t = apply(p, t, picks[2]);
  assert.equal(t.now.at, 0);
  t = apply(p, t, picks[0]);
  assert.equal(t.now.at, 1);
  t = apply(p, t, choose(p.spots[1].part, "ours"));
  t = review(p, place(p, t, 0));
  assert.equal(t.now.at, 1);
  assert.equal(completed(p, t.now), false);
  t = review(p, apply(p, t, picks[1]));
  assert.equal(completed(p, t.now), true);
  assert.equal(Object.values(values(p, t.now.picks)).filter((v) => v === null).length, 2);
});
test("every published lesson can be saved and restored without undo history", () => {
  let b = fresh();
  assert.equal(progress(b).passed, 0);
  for (const l of lessons) {
    const p = lessonProject(l.id);
    let t = empty(p);
    for (const item of reference(l)) t = apply(p, t, item);
    b = update(b, l.id, review(p, t));
  }
  const data = encode(b);
  const restored = decode("\ufeff" + data);
  assert.equal(encode(restored), data);
  assert.equal(progress(restored).passed, 15);
  for (const l of lessons) {
    const t = focus(restored, l.id);
    assert.deepEqual(t.past, []);
    assert.ok(t.now.checked);
    assert.ok(result(lessonProject(l.id), t.now.picks).passed);
  }
  assert.match(report(restored), /21곳을 결정/);
});
test("restore rejects missing keys, invalid navigation, impossible grades and forged versions", () => {
  const b = JSON.parse(sample);
  const entry = b.entries[0];
  for (const change of [
    { format: "unknown" },
    { active: "missing" },
    { entries: [entry, entry] },
    { extra: true },
    ...[
      { at: 1 },
      { at: -1 },
      { at: null },
      { checked: 1 },
      { picks: [] },
      { picks: [null] },
      { picks: [{ ...answer, value: "forged" }] },
      { picks: [{ kind: "unknown", value: null }] },
      { picks: [{ kind: "manual", value: "<<< left\n" }] },
    ].map((fields) => ({ entries: [{ ...entry, ...fields }] })),
  ])
    assert.throws(() => decode(JSON.stringify({ ...b, ...change })), InputError);
  assert.throws(() => decode(sample.padEnd(limits.study + 1)), InputError);
  const incorrect = decode(
    JSON.stringify({ ...b, entries: [{ ...entry, picks: [{ kind: "manual", value: "arbitrary\n" }] }] }),
  );
  assert.equal(progress(incorrect).passed, 0);
});
test("rejects equivalent repeated JSON keys, nesting and invalid JSON without rejecting escaped text", () => {
  const data = solution(lesson, run.now.picks);
  for (const input of [
    data.replace('"id"', String.raw`"\u0069d":"other","id"`),
    data.replace('"hello.py"', String.raw`"hello\u002epy":"first", "hello.py"`),
    data.replace('"files"', '"files":{}, "files"'),
    data.slice(0, -3),
  ])
    assert.throws(() => parseSolution(input), InputError);
  assert.throws(() => parseJson("[".repeat(1000) + "]".repeat(1000), 2000), InputError);
  const raw = { objects: [{ a: '{}"a":\\ \\\\ "a": [ ]' }, { a: '\\\\"\\' }], ok: { a: 1 } };
  assert.deepEqual(parseJson(JSON.stringify(raw), 1000), raw);
});
test("private scratch, exported summaries and study records remain separate", () => {
  const secret = "THIS TEXT IS ONLY IN MEMORY";
  const p = personal([{ path: "new.txt", source: source + secret }]);
  const t = review(p, apply(p, empty(p), choose(p.spots[0].part, "ours")));
  const save = exportScratch({ project: p, track: t });
  assert.ok(save.includes(secret));
  assert.equal(exportScratch(importScratch(save)), save);
  assert.deepEqual(importScratch(save).track.past, []);
  assert.throws(() => decode(save), InputError);
  assert.throws(() => importScratch(sample), InputError);
  assert.throws(() => solution(p, t.now.picks), InputError);
  assert.throws(() => exportScratch({ project: lesson, track: run }), InputError);
  const modified = JSON.parse(save);
  modified.files[0].source = source.replace("mine", "changed");
  assert.throws(() => importScratch(JSON.stringify(modified)), InputError);
  const zip = unzipSync(archive(p, t.now.picks));
  assert.equal(zip["answer.itgi.json"], undefined);
  assert.equal(strFromU8(zip["files/resolved-new.txt"]), "mine\n" + secret);
  assert.ok(!strFromU8(zip["decisions.json"]).includes(secret));
  assert.ok(!report(decode(sample)).includes(secret));
});
test("progress summary does not embed student-entered source or mark an incomplete lab as done", () => {
  const text = "<img src=missing onerror=alert(1)>";
  const t = review(lesson, apply(lesson, empty(lesson), manual(lesson.spots[0].part, text, true)));
  const b = update(fresh(), "welcome", t);
  assert.ok(encode(b).includes(text));
  const content = report(b);
  assert.match(content, /검토 필요/);
  assert.doesNotMatch(content, /onerror|<script|<img/);
  assert.throws(() => archive(lesson, t.now.picks), InputError);
  assert.throws(() => archive(lesson, [null]), InputError);
});
test("each neutral filename survives case-folding and .txt collisions including a prototype key", () => {
  const paths = ["list", "list.txt", "list (2).TXT", "__proto__", "constructor", "toString"];
  const p = personal(paths.map((path, i) => ({ path, source: source.replace("mine", String(i)) })));
  const picks = p.spots.map((s) => choose(s.part, "ours"));
  const zip = unzipSync(archive(p, picks));
  const keys = Object.keys(zip).filter((key) => key.startsWith("files/"));
  assert.equal(new Set(keys.map((k) => k.toLowerCase())).size, paths.length);
  assert.ok(keys.every((k) => k.startsWith("files/resolved-") && k.endsWith(".txt")));
  const meta = decisions(p, picks);
  assert.deepEqual(JSON.parse(strFromU8(zip["decisions.json"])), meta);
  meta.paths.forEach(({ path, output }, i) => {
    assert.equal(path, paths[i]);
    assert.equal(strFromU8(zip[output!]), i + "\n");
  });
});
test("six files with eighty blocks, 40-step undo and restore, oversized results rejected", () => {
  const p = personal(
    Array.from({ length: 6 }, (_, i) => ({
      path: "x" + i,
      source: source.repeat(i < 2 ? 14 : 13) + "z".repeat(128000),
    })),
  );
  assert.equal(p.spots.length, 80);
  let t = empty(p);
  for (const s of p.spots) t = apply(p, t, choose(s.part, "both"));
  assert.ok(result(p, t.now.picks).passed);
  assert.equal(t.past.length, 40);
  const base = exportScratch({ project: p, track: t });
  assert.equal(exportScratch(importScratch(base)), base);
  assert.throws(() => apply(p, t, manual(p.spots.at(-1)!.part, "q".repeat(20000), true)), InputError);
  const full = transition(t, empty(p).now);
  assert.deepEqual(move(full).now, t.now);
});
