import cases from "../../itgi/cases.json";
import { check, limits, text, parseJson, row } from "./text";
import { parseDoc, personalDocs, assemble, choices, hasMarker, validate } from "./markers";
import type { Doc, Part, Pick, Side } from "./markers";

export type Target = { task: string; hint: string; why: string; answers: Side[] };
export type Lesson = {
  id: string;
  title: string;
  unit: string;
  minutes: number;
  branch: string;
  brief: string;
  style: string;
  main_change: string;
  other_change: string;
  base: Record<string, string>;
  ours: Record<string, string>;
  theirs: Record<string, string>;
  work: Record<string, string>;
  commits: string[];
  stages: Record<string, Record<string, string>>;
  status: Record<string, string>;
  targets: Record<string, Target>;
};
export type Spot = { doc: Doc; part: Part; index: number; number: number; following: boolean };
export type Project = { lesson: Lesson | null; docs: Doc[]; spots: Spot[] };
export type Picks = readonly (Pick | null)[];
export type Table = Record<string, Side>;
export const lessons = cases as unknown as Lesson[];
export const units = [...new Set(lessons.map((l) => l.unit))];
export function find(id: string) {
  const l = lessons.find((l) => l.id === id);
  check(l, "알 수 없는 수업입니다.");
  return l;
}
export function labPage(l: Lesson, path: string): Doc {
  const status = l.status[path];
  const stage = l.stages[path];
  const source = l.work[path] ?? null;
  if (status === "UU" || status === "AA") {
    const doc = parseDoc(path, source!, true);
    if (status === "AA") {
      for (const part of doc.parts) {
        delete part.parent;
        delete part.base;
      }
    }
    return { ...doc, status };
  }
  const unit: Part = {
    whole: true,
    line: 1,
    end: 1,
    ours: stage[2] ?? null,
    theirs: stage[3] ?? null,
    base: stage[1],
    raw: source ?? "",
    prefix: "",
    left: "main",
    right: l.branch,
    parent: "공통 조상",
    eol: source?.includes("\r\n") ? "\r\n" : "\n",
  };
  return { source, path, tail: "", parts: [unit], bom: false, status };
}
function build(lesson: Lesson | null, docs: Doc[]): Project {
  const spots: Spot[] = [];
  for (const doc of docs)
    doc.parts.forEach((part, number) => {
      spots.push({
        doc,
        part,
        number,
        index: spots.length,
        following: !!doc.tail || number < doc.parts.length - 1,
      });
    });
  return { lesson, docs, spots };
}
const training = new Map(
  lessons.map((l) => [
    l.id,
    build(
      l,
      Object.keys(l.targets).map((k) => labPage(l, k)),
    ),
  ]),
);
export function lessonProject(id: string) {
  const project = training.get(id);
  check(project, "수업을 찾지 못했습니다.");
  return project;
}
export function personal(items: { path: string; source: string }[]) {
  return build(null, personalDocs(items));
}
export const positions = (p: Project, d: Doc) => p.spots.filter((s) => s.doc === d);
export function version(p: Project, picks: Picks, d: Doc): Side {
  return assemble(
    d,
    positions(p, d).map((s) => picks[s.index]),
  );
}
export function values(p: Project, picks: Picks): Table {
  return Object.fromEntries(p.docs.map((d) => [d.path, version(p, picks, d)]));
}
export function preview(p: Project, picks: Picks) {
  const result = new Map(Object.entries(p.lesson?.work ?? {}));
  for (const d of p.docs) {
    const data = version(p, picks, d);
    if (data === null) result.delete(d.path);
    else result.set(d.path, data);
  }
  return result;
}
export type Outcome = { path: string; passed: boolean; message: string; goal: string };
function stripEnd(value: string) {
  let i = value.length;
  while (i > 0 && (value[i - 1] === "\n" || value[i - 1] === "\r")) i--;
  return value.slice(0, i);
}
function hint(actual: Side, expected: Side) {
  if (actual === null) return "남겨야 할 파일이 없습니다.";
  if (hasMarker(actual) || /^={7,}\r?$/m.test(actual)) return "아직 충돌 표시가 남아 있습니다.";
  if (expected === null) return "경로 자체를 제거하세요. 빈 파일도 남은 것으로 처리합니다.";
  if (actual.replaceAll("\r\n", "\n") === expected.replaceAll("\r\n", "\n"))
    return "원문의 LF 또는 CRLF 줄바꿈을 유지하세요.";
  if (stripEnd(actual) === stripEnd(expected)) return "파일 끝의 줄바꿈을 확인하세요.";
  const a = actual.split("\n"),
    b = expected.split("\n");
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i + 1 + "번째 줄부터 예시와 다릅니다. 글자와 들여쓰기도 확인하세요.";
}
export function grade(l: Lesson, answers: Table) {
  const checks: Outcome[] = Object.entries(l.targets).map(([path, goal]) => {
    const value = answers[path];
    const passed = goal.answers.includes(value);
    return { path, passed, message: passed ? goal.why : hint(value, goal.answers[0]), goal: goal.task };
  });
  return { id: l.id, passed: checks.every((c) => c.passed), checks };
}
export function result(p: Project, picks: Picks) {
  const pending = p.spots.filter((s) => !picks[s.index]);
  const answers = values(p, picks);
  const checks = p.lesson
    ? grade(p.lesson, answers).checks
    : p.docs.map((d) => {
        const done = !hasMarker(answers[d.path] ?? "");
        return {
          path: d.path,
          passed: done,
          message: done
            ? "충돌 표시가 남아 있지 않습니다. 원문과 마지막으로 대조하세요."
            : "충돌 표시로 보이는 줄이 남았습니다.",
          goal: "충돌 표시 점검",
        };
      });
  for (const item of checks) {
    const remaining = pending.filter((s) => s.doc.path === item.path);
    if (remaining.length) {
      item.passed = false;
      item.message = remaining.length + "개 구간의 결정을 적용하세요.";
    }
  }
  return { passed: checks.every((c) => c.passed), checks, pending, answers };
}
export function solution(p: Project, picks: Picks) {
  check(p.lesson, "수업에서만 풀이 JSON을 내보낼 수 있습니다.");
  const { answers, pending } = result(p, picks);
  check(!pending.length, "모든 구간에 선택을 적용하세요.");
  const source = JSON.stringify({ format: "itgi/1", id: p.lesson.id, files: answers }, null, 2) + "\n";
  check(new TextEncoder().encode(source).length <= limits.lessonFile, "풀이 파일이 너무 큽니다.");
  return source;
}
export function parseSolution(input: string) {
  const raw = row(parseJson(input, limits.lessonFile), ["format", "id", "files"]);
  check(raw.format === "itgi/1" && typeof raw.id === "string", "수업의 풀이 JSON을 선택하세요.");
  const lesson = find(raw.id);
  const answers = row(raw.files, Object.keys(lesson.targets));
  for (const value of Object.values(answers)) if (value !== null) text(value, limits.course);
  return {
    project: lessonProject(lesson.id),
    answers: answers as Table,
    report: grade(lesson, answers as Table),
  };
}
// Only split known, passing answers. Literal spans outside conflict blocks
// must still be present. Arbitrary submissions can be checked without applying.
export function splitAnswer(p: Project, answers: Table) {
  check(p.lesson && grade(p.lesson, answers).passed, "조건을 통과한 수업 풀이만 불러올 수 있습니다.");
  const list: Pick[] = [];
  for (const d of p.docs) {
    const body = answers[d.path];
    let pos = 0;
    for (const s of positions(p, d)) {
      let value = body;
      if (!s.part.whole) {
        check(body !== null && body.startsWith(s.part.prefix, pos), "공통 원문이 달라졌습니다.");
        const i = pos + s.part.prefix.length;
        const next = d.parts[s.number + 1];
        const end = next ? body.indexOf(next.prefix, i) : body.length - d.tail.length;
        check(end >= i, "정답의 구간을 찾을 수 없습니다.");
        value = body.slice(i, end);
        pos = end;
      }
      const choice = [...choices(s.part)].find(([, v]) => v === value);
      const pick: Pick = { kind: choice?.[0] ?? "manual", value };
      validate(s.part, pick, s.following, true);
      list.push(pick);
    }
    check(version(p, list, d) === body, "불러온 결과가 풀이와 다릅니다.");
  }
  return list;
}
export function reference(l: Lesson) {
  const answers: Table = Object.fromEntries(
    Object.entries(l.targets).map(([path, t]) => [path, t.answers[0]]),
  );
  return splitAnswer(lessonProject(l.id), answers);
}
export const statuses: Record<string, string> = {
  UU: "양쪽 수정",
  AA: "양쪽 추가",
  DU: "현재 쪽에서 삭제",
  UD: "합쳐 올 쪽에서 삭제",
  DD: "양쪽에서 삭제",
  AU: "현재 쪽에서 추가",
  UA: "합쳐 올 쪽에서 추가",
};
