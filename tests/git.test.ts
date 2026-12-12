import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { strFromU8, unzipSync } from "fflate";
import { parseDoc, assemble, choose } from "../web/core/markers";
import {
  lessons,
  reference,
  result,
  lessonProject,
  solution,
  preview,
  grade,
  splitAnswer,
  parseSolution,
} from "../web/core/project";
import { archive } from "../web/core/output";

test("Git merge-file output, line endings, marker widths and all sides", (t) => {
  const root = mkdtempSync(join(tmpdir(), "itgi-parser-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  let cases = 0,
    conflicts = 0;
  const count = Number(process.env.ITGI_VARIANTS || 6);
  for (const option of ["", "--diff3", "--zdiff3"]) {
    for (const width of [3, 7, 12, 32, 64]) {
      for (const newline of ["\n", "\r\n"]) {
        for (let i = 0; i < count; i++) {
          const left: string[] = [],
            right: string[] = [],
            parent: string[] = [];
          for (let h = 0; h <= i % 4; h++) {
            const shared = ["줄 " + h, "equal " + h, "shared " + h, "again " + h];
            left.push(...shared, "main " + i + " 👍 " + h, ...(i % 3 ? ["추가 " + h] : []));
            right.push(...shared, ...(i % 2 ? ["other " + i + " " + h] : []));
            parent.push(...shared, "바탕 " + h);
          }
          const files = Object.entries({ left, right, parent }).map(([name, lines]) => {
            const body = lines.join(newline) + newline + "common end" + (i % 3 ? newline : "");
            writeFileSync(join(root, name), body);
            return body;
          });
          const run = spawnSync(
            "git",
            [
              "merge-file",
              "-p",
              ...(option ? [option] : []),
              "--marker-size=" + width,
              "-L",
              "HEAD",
              "-L",
              "공통 원문",
              "-L",
              "동료 " + i,
              "left",
              "parent",
              "right",
            ],
            {
              encoding: "utf8",
              cwd: root,
              env: {
                PATH: process.env.PATH,
                SYSTEMROOT: process.env.SYSTEMROOT,
                HOME: root,
                GIT_CONFIG_GLOBAL: join(root, "none"),
                GIT_CONFIG_NOSYSTEM: "1",
                GIT_CEILING_DIRECTORIES: root,
                GIT_TERMINAL_PROMPT: "0",
              },
            },
          );
          if (run.error) throw run.error;
          assert.ok(run.status !== null && run.status > 0 && run.status < 127, run.stderr);
          const doc = parseDoc("sample.txt", run.stdout);
          assert.equal(doc.parts.length, run.status);
          assert.equal(
            assemble(
              doc,
              doc.parts.map(() => null),
            ),
            run.stdout,
          );
          for (const [j, kind] of (["ours", "theirs", "base"] as const).entries()) {
            if (kind === "base" && !option) continue;
            assert.equal(
              assemble(
                doc,
                doc.parts.map((p) => choose(p, kind)),
              ),
              files[j],
              option + " " + width + " " + JSON.stringify(newline) + " " + i,
            );
          }
          conflicts += doc.parts.length;
          cases++;
        }
      }
    }
  }
  t.diagnostic(cases + " real files, " + conflicts + " conflicting sections");
});
test("every built-in answer roundtrips as UTF-8 JSON with matching Python assessment", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "itgi-answer-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const pyz = resolve("Itgi-1.0.0.pyz");
  for (const l of lessons) {
    const p = lessonProject(l.id);
    for (const [name, goal] of Object.entries(l.targets)) {
      for (const answer of goal.answers) {
        const original = result(p, reference(l));
        assert.equal(original.passed, true, l.id);
        const values = { ...original.answers, [name]: answer };
        const picks = splitAnswer(p, values);
        const source = solution(p, picks);
        const parsed = parseSolution(source);
        assert.deepEqual(parsed.answers, values);
        assert.equal(parsed.report.passed, true);
        const files = unzipSync(archive(p, picks));
        assert.equal(strFromU8(files["answer.itgi.json"]), source);
        const tree = preview(p, picks);
        const paths = Object.keys(files)
          .filter((k) => k.startsWith("exercise/"))
          .map((k) => k.slice(9));
        assert.deepEqual(paths.sort(), [...tree.keys()].sort());
        for (const k of paths) assert.equal(strFromU8(files["exercise/" + k]), tree.get(k));
        for (const sample of [
          source,
          JSON.stringify({ format: "itgi/1", id: l.id, files: { ...values, [name]: "잘못된 문장\n" } }),
        ]) {
          const path = join(temp, "file.json");
          writeFileSync(path, sample);
          const check = spawnSync(process.env.PYTHON ?? "python3", [pyz, "verify", path, "--json"], {
            encoding: "utf8",
            cwd: temp,
          });
          if (check.error) throw check.error;
          assert.equal(check.status, sample === source ? 0 : 1, check.stderr);
          assert.deepEqual(JSON.parse(check.stdout), grade(l, JSON.parse(sample).files));
        }
      }
    }
  }
});
