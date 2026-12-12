import test from "node:test";
import assert from "node:assert/strict";
import { parseDoc, assemble, choose, choices, manual, validate, personalDocs } from "../web/core/markers";
import { bytes, InputError, decode, eolName, countLines, filename, limits } from "../web/core/text";
const source = "머리\n<<<<<<< HEAD\n우리\n||||||| common\n기준\n=======\n상대\n>>>>>>> docs\n꼬리";
test("diff3 retains spans and line numbers and supports every choice", () => {
  const d = parseDoc("file.md", source);
  const p = d.parts[0];
  assert.deepEqual(
    [p.line, p.end, p.left, p.parent, p.right, p.whole],
    [2, 8, "HEAD", "common", "docs", false],
  );
  assert.equal(assemble(d, [null]), source);
  assert.deepEqual(
    [...choices(p)],
    [
      ["ours", "우리\n"],
      ["theirs", "상대\n"],
      ["base", "기준\n"],
      ["both", "우리\n상대\n"],
      ["reverse", "상대\n우리\n"],
    ],
  );
  for (const [kind, body] of choices(p)) {
    const pick = choose(p, kind);
    assert.equal(assemble(d, [pick]), "머리\n" + body + "꼬리");
    assert.doesNotThrow(() => validate(p, pick, true));
  }
});
test("CRLF and BOM before a marker, mixed unchanged spans and marker at EOF", () => {
  const raw = "\ufeff<<<<<<< left\r\nA\r\n=======\r\nB\r\n>>>>>>> right\r\nuntouched\n" + source;
  const d = parseDoc("미팅.txt", raw);
  assert.equal(eolName(raw), "혼합");
  assert.ok(d.bom);
  assert.equal(d.parts.length, 2);
  assert.equal(assemble(d, [null, null]), raw);
  const a = manual(d.parts[0], "다시\n직접", true);
  const b = choose(d.parts[1], "base");
  assert.equal(assemble(d, [a, b]), "\ufeff다시\r\n직접\r\nuntouched\n머리\n기준\n꼬리");
  const single = parseDoc("x", "<<<<<<< HEAD\n=======\nB\n>>>>>>> branch");
  assert.equal(assemble(single, [manual(single.parts[0], "x", false)]), "x");
  assert.equal(assemble(single, [choose(single.parts[0], "ours")]), "");
  assert.equal(single.parts[0].base, undefined);
  assert.throws(() => choose(single.parts[0], "base"), InputError);
});
test("malformed or nested conflict markers are rejected and the source is never guessed", () => {
  for (const wrong of [
    "clean\n",
    "====\n",
    ">>>>>>> other",
    "||||||| A",
    source.replace("=======", "======"),
    source.replace(">>>>>>>", ">>>>"),
    source.replace("=======", "|||||||"),
    source.replace("=======", "=======\n<<<<<<< HEAD"),
    source.replace(">>>>>>> docs", ""),
    source.replace("상대", "<<<<<<< nested"),
    source.replace("=======", "=======\n======="),
    source + " \0",
    source + "\u202e",
    source + "x\ry",
    source + " \ud800",
    "<".repeat(65) + " start\nnot closed",
  ])
    assert.throws(() => parseDoc("one", wrong), InputError);
  const plain = parseDoc("x", "<<<\nA\n===\nB\n>>>\n");
  assert.equal(plain.parts[0].ours, "A\n");
  assert.equal(plain.parts[0].theirs, "B\n");
});
test("Setext headings and operators remain literal outside a valid conflict", () => {
  const input = "제목\n=======\nif (a >>> 5) return\n" + source;
  const d = parseDoc("x", input);
  assert.equal(assemble(d, [null]), input);
  assert.equal(assemble(d, [choose(d.parts[0], "ours")]), input.split("<<<<<<<")[0] + "우리\n꼬리");
});
test("unsafe names, duplicates and combined limits", () => {
  for (const name of [
    "",
    "a/../b",
    "/tmp/n",
    "dir\\a",
    "abc.",
    "\0",
    " COM1",
    "aux.txt",
    "nul",
    "a\u202d",
    "con",
    "a.key",
    "file.p12",
    "id_rsa",
    ".env",
    ".git",
    "a".repeat(101),
  ])
    assert.throws(() => filename(name), InputError, name);
  for (const good of ["문서.txt", "hello.js", "point 1.md", ".gitignore", "__proto__"])
    assert.equal(filename(good), good);
  assert.throws(
    () =>
      personalDocs([
        { path: "A", source },
        { path: "a", source },
      ]),
    InputError,
  );
  assert.throws(
    () =>
      personalDocs([
        { path: "가", source },
        { path: "가".normalize("NFD"), source },
      ]),
    InputError,
  );
  assert.throws(
    () =>
      personalDocs([
        { path: "valid", source },
        { path: "bad", source: "normal file" },
      ]),
    InputError,
  );
  assert.throws(
    () => personalDocs(Array.from({ length: limits.files + 1 }, (_, i) => ({ source, path: "f" + i }))),
    InputError,
  );
  assert.throws(() => personalDocs([{ path: "x", source: source.repeat(81) }]), InputError);
  assert.throws(() => parseDoc("x", source + "\n".repeat(5000)), InputError);
  assert.throws(() => parseDoc("x", source + "x".repeat(limits.source)), InputError);
});
test("UTF-8 decoding is strict and BOM control is explicit", () => {
  const data = new TextEncoder().encode("\ufeff여름\n");
  assert.equal(decode(data, true), "\ufeff여름\n");
  assert.equal(decode(data), "여름\n");
  assert.throws(() => decode(new Uint8Array([0xfe, 0xff])), InputError);
  assert.equal(bytes("여름\n"), 7);
  assert.deepEqual(["", "a", "a\n", "a\n\n"].map(countLines), [0, 1, 1, 2]);
});
test("manual entries cannot contain conflict markers or pose as preset choices", () => {
  const p = parseDoc("ok", source).parts[0];
  assert.throws(() => validate(p, { kind: "manual", value: "<<<<<<< main\n" }, true), InputError);
  assert.throws(() => validate(p, { kind: "manual", value: "\ufeff<<<<<<< main\n" }, true), InputError);
  assert.throws(() => validate(p, { kind: "manual", value: null }, true), InputError);
  assert.throws(() => validate(p, { kind: "manual", value: "no newline" }, true), InputError);
  assert.throws(() => validate(p, { kind: "ours", value: "other\n" }, true), InputError);
  assert.throws(() => validate(p, { kind: "drop", value: null }, true), InputError);
  assert.doesNotThrow(() => validate(p, manual(p, "", true), true));
});
