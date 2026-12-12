import { bytes, check, limits, row, text, parseJson } from "./text";
import { validate } from "./markers";
import type { Kind, Pick } from "./markers";
import { lessons, lessonProject, result, version, personal, find } from "./project";
import type { Project, Picks } from "./project";

export type Frame = { at: number; picks: Picks; checked: boolean };
export type Track = { now: Frame; past: Frame[]; future: Frame[] };
export type Study = { active: string; runs: ReadonlyMap<string, Track> };
export type Scratch = { project: Project; track: Track };
export const empty = (project: Project): Track => ({
  now: { picks: project.spots.map(() => null), checked: false, at: 0 },
  past: [],
  future: [],
});
export const fresh = (): Study => ({ active: lessons[0].id, runs: new Map() });
export const focus = (book: Study, key = book.active) => book.runs.get(key) ?? empty(lessonProject(key));
export const completed = (p: Project, f: Frame) => f.checked && result(p, f.picks).passed;
export function progress(book: Study) {
  const rows = lessons.map((l) => {
    const p = lessonProject(l.id),
      f = focus(book, l.id).now;
    return {
      id: l.id,
      title: l.title,
      unit: l.unit,
      passed: completed(p, f),
      checked: f.checked,
      filled: f.picks.filter(Boolean).length,
      total: f.picks.length,
    };
  });
  return { rows, passed: rows.filter((d) => d.passed).length, total: rows.length };
}
function position(p: Project, n: unknown): number {
  check(typeof n === "number" && Number.isSafeInteger(n) && !!p.spots[n], "구간 번호를 확인하세요.");
  return n;
}
function validateSize(p: Project, picks: Picks) {
  let total = 0;
  for (const d of p.docs) {
    const s = version(p, picks, d);
    if (s === null) continue;
    total += bytes(text(s, p.lesson ? limits.course : limits.source));
  }
  check(
    total <= (p.lesson ? limits.lessonFile : limits.total),
    "결과의 합계가 너무 큽니다. 편집 내용을 줄여 주세요.",
  );
}
export function place(p: Project, t: Track, n: number) {
  return { ...t, now: { ...t.now, at: position(p, n) } };
}
export function transition(t: Track, now: Frame): Track {
  return { past: [...t.past, t.now].slice(-limits.history), now, future: [] };
}
export function move(t: Track, redo = false): Track {
  const from = redo ? t.future : t.past,
    to = redo ? t.past : t.future;
  const now = from.at(-1);
  check(now, "이동할 수 있는 기록이 없습니다.");
  const shortened = from.slice(0, -1),
    updated = [...to, t.now];
  return redo ? { now, past: updated, future: shortened } : { now, past: shortened, future: updated };
}
export function apply(p: Project, t: Track, pick: Pick | null) {
  const { at } = t.now,
    s = p.spots[at];
  if (pick) validate(s.part, pick, s.following, !!p.lesson);
  const picks = [...t.now.picks];
  picks[at] = pick;
  validateSize(p, picks);
  let next = picks.findIndex((item, k) => k > at && !item);
  if (next < 0) next = picks.indexOf(null);
  return transition(t, { picks, at: next < 0 || !pick ? at : next, checked: false });
}
export function review(p: Project, t: Track) {
  check(t.now.picks.every(Boolean), "모든 구간에 한 번씩 결정을 적용하세요.");
  if (t.now.checked) return t;
  const failed = result(p, t.now.picks).checks.find((c) => !c.passed);
  const at = failed ? p.spots.findIndex((s) => s.doc.path === failed.path) : t.now.at;
  return { ...t, now: { ...t.now, checked: true, at } };
}
export function update(book: Study, active: string, t?: Track): Study {
  find(active);
  const runs = new Map(book.runs);
  if (t) runs.set(active, t);
  const next = { active, runs };
  encode(next);
  return next;
}
export function encode(book: Study) {
  const entries = lessons.flatMap((l) => {
    const t = book.runs.get(l.id);
    return t ? [{ id: l.id, ...t.now }] : [];
  });
  const raw = JSON.stringify({ format: "itgi/study-1", active: book.active, entries }) + "\n";
  check(bytes(raw) <= limits.study, "실습 진도 파일의 한도는 1.5 MiB입니다.");
  return raw;
}
function restore(p: Project, item: Record<string, unknown>) {
  const { picks, at, checked } = item;
  check(
    Array.isArray(picks) && picks.length === p.spots.length && typeof checked === "boolean",
    "저장한 충돌 구간 수나 검사 상태가 올바르지 않습니다.",
  );
  const next = picks.map((raw, i) => {
    if (raw === null) return null;
    const entry = row(raw, ["kind", "value"]);
    check(
      typeof entry.kind === "string" && (typeof entry.value === "string" || entry.value === null),
      "저장한 선택이 올바르지 않습니다.",
    );
    const pick: Pick = { kind: entry.kind as Kind, value: entry.value };
    const s = p.spots[i];
    validate(s.part, pick, s.following, !!p.lesson);
    return pick;
  });
  check(!checked || next.every(Boolean), "결정 전인 구간을 검사 완료로 가져올 수 없습니다.");
  validateSize(p, next);
  return { now: { picks: next, at: position(p, at), checked }, past: [], future: [] };
}
export function decode(input: string): Study {
  const raw = row(parseJson(input, limits.study), ["format", "active", "entries"]);
  check(
    raw.format === "itgi/study-1" &&
      typeof raw.active === "string" &&
      Array.isArray(raw.entries) &&
      raw.entries.length <= lessons.length,
    "잇기 실습 진도 백업 파일을 선택하세요.",
  );
  const active = find(raw.active).id;
  const runs = new Map<string, Track>();
  for (const item of raw.entries) {
    const entry = row(item, ["id", "picks", "at", "checked"]);
    check(typeof entry.id === "string" && !runs.has(entry.id), "잘못되거나 중복된 수업입니다.");
    runs.set(entry.id, restore(lessonProject(entry.id), entry));
  }
  const book = { active, runs };
  encode(book);
  return book;
}
export function exportScratch(item: Scratch) {
  check(!item.project.lesson, "개인 작업만 별도로 내보낼 수 있습니다.");
  const files = item.project.docs.map(({ path, source }) => ({ path, source }));
  const data = JSON.stringify({ format: "itgi/files-1", files, frame: item.track.now }) + "\n";
  check(bytes(data) <= limits.personal, "작업 백업이 4 MiB를 넘습니다. 파일을 나눠 처리하세요.");
  return data;
}
export function importScratch(input: string): Scratch {
  const raw = row(parseJson(input, limits.personal), ["format", "files", "frame"]);
  check(
    raw.format === "itgi/files-1" && Array.isArray(raw.files) && raw.files.length <= limits.files,
    "잇기 개인 작업 백업을 선택하세요.",
  );
  const project = personal(
    raw.files.map((file) => {
      const { path, source } = row(file, ["path", "source"]);
      check(typeof path === "string", "파일 이름을 확인하세요.");
      return { path, source: text(source) };
    }),
  );
  const track = restore(project, row(raw.frame, ["picks", "at", "checked"]));
  const item = { project, track };
  exportScratch(item);
  return item;
}
