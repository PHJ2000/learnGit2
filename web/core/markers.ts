import { check, limits, text, filename, InputError, bytes, toDisplay } from "./text";
import type { Eol } from "./text";

export type Side = string | null;
export type Kind = "ours" | "theirs" | "base" | "both" | "reverse" | "drop" | "manual";
export type Pick = { kind: Kind; value: Side };
export type Part = {
  prefix: string;
  raw: string;
  whole: boolean;
  line: number;
  end: number;
  ours: Side;
  theirs: Side;
  base?: string;
  left: string;
  right: string;
  parent?: string;
  eol: Eol;
};
export type Doc = { path: string; source: Side; tail: string; parts: Part[]; status: string; bom: boolean };
type Marker = { token: string; length: number; label: string };

function marker(row: string): Marker | null {
  const token = row[0];
  if (!token || !"<=|>".includes(token)) return null;
  let i = 1;
  while (row[i] === token) i++;
  if (i < 3 || ![" ", "\t", "\r", "\n", undefined].includes(row[i])) return null;
  const label = row.slice(i).trim();
  if (token === "=" && label) return null;
  return { token, length: i, label };
}
export function hasMarker(s: string) {
  return /^\ufeff?(?:<{3,}|\|{3,}|>{3,})(?:[\t ].*)?\r?$/m.test(s);
}
export function parseDoc(name: string, source: string, practice = false): Doc {
  const path = practice ? name : filename(name);
  text(source);
  // Reserve an initial UTF-8 BOM as a property of the file. It can precede
  // the very first conflict marker. Keep all other bytes in their original spans.
  const bom = source.startsWith("\ufeff");
  const content = bom ? source.slice(1) : source;
  const rows = content.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  check(rows.length <= limits.lines, "한 파일은 5,000줄까지 지원합니다.");
  const parts: Part[] = [];
  let state: "outer" | "ours" | "base" | "theirs" = "outer";
  let last = 0,
    start = 0,
    base = -1,
    split = -1,
    open: Marker | null = null,
    parent = "";
  const chunk = (a: number, b: number) => rows.slice(a, b).join("");
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i];
    const item = marker(line);
    if (!item) continue;
    const { token, length, label } = item;
    const prefix = path + " · " + (i + 1) + "행 · ";
    if (state === "outer") {
      if (token === "=") continue; // A Setext title is not a conflict.
      check(token === "<", prefix + "시작 표시가 없는 충돌 구분선입니다.");
      check(length <= 64, prefix + "충돌 기호는 3~64자까지 지원합니다.");
      start = i;
      open = item;
      base = -1;
      split = -1;
      parent = "";
      state = "ours";
      continue;
    }
    check(token !== "<", prefix + "충돌 안의 또 다른 충돌은 직접 정리한 뒤 다시 여세요.");
    check(length === open!.length, prefix + "시작 표시와 구분선의 길이가 다릅니다.");
    if (token === "|" && state === "ours") {
      base = i;
      parent = label;
      state = "base";
      continue;
    }
    if (token === "=" && (state === "ours" || state === "base")) {
      split = i;
      state = "theirs";
      continue;
    }
    if (token === ">" && state === "theirs") {
      const part: Part = {
        whole: false,
        line: start + 1,
        end: i + 1,
        raw: chunk(start, i + 1),
        prefix: chunk(last, start),
        left: open!.label || "현재 쪽",
        right: label || "합쳐 올 쪽",
        ours: chunk(start + 1, base < 0 ? split : base),
        theirs: chunk(split + 1, i),
        eol: rows[start].endsWith("\r\n") ? "\r\n" : "\n",
      };
      if (base >= 0) {
        part.base = chunk(base + 1, split);
        part.parent = parent || "공통 조상";
      }
      parts.push(part);
      check(parts.length <= limits.blocks, "한 번에 최대 80개 충돌 구간을 열 수 있습니다.");
      last = i + 1;
      state = "outer";
      continue;
    }
    throw new InputError(prefix + "충돌 표시의 순서를 확인하세요.");
  }
  check(state === "outer", path + " · " + (start + 1) + "행에서 시작한 충돌이 닫히지 않았습니다.");
  check(parts.length, path + "에서 Git 충돌 표시를 찾을 수 없습니다. 표시가 있는 텍스트 파일을 사용하세요.");
  return { source, path, bom, parts, status: "", tail: chunk(last, rows.length) };
}
export function choices(part: Part) {
  const list = new Map<Kind, Side>();
  if (part.ours !== null) list.set("ours", part.ours);
  if (part.theirs !== null) list.set("theirs", part.theirs);
  if (part.base !== undefined) list.set("base", part.base);
  if (part.whole) list.set("drop", null);
  else if (part.ours && part.theirs) {
    list.set("both", part.ours + part.theirs);
    list.set("reverse", part.theirs + part.ours);
  }
  return list;
}
export function choose(part: Part, kind: Kind): Pick {
  const items = choices(part);
  check(items.has(kind), "이 구간에서 선택할 수 없는 버전입니다.");
  return { kind, value: items.get(kind)! };
}
export function manual(part: Part, body: string, following: boolean): Pick {
  let value = toDisplay(body).replaceAll("\n", part.eol);
  if (following && value && !value.endsWith("\n")) value += part.eol;
  return { kind: "manual", value: text(value) };
}
export function validate(part: Part, pick: Pick, following: boolean, practice = false) {
  if (pick.kind === "manual") {
    const value = text(pick.value, practice ? limits.course : limits.source);
    check(!hasMarker(value), "최종 내용에 충돌 기호가 남았습니다. 기호를 제거하고 다시 적용하세요.");
    check(!value || !following || value.endsWith("\n"), "다음 줄과 이어지는 부분에 줄바꿈이 필요합니다.");
  } else {
    check(choose(part, pick.kind).value === pick.value, "선택한 원문과 저장한 내용이 일치하지 않습니다.");
  }
}
export function assemble(doc: Doc, picks: readonly (Pick | null)[]): Side {
  check(picks.length === doc.parts.length, "현재 문서의 충돌 구간 수가 맞지 않습니다.");
  if (doc.parts[0].whole) return picks[0] ? picks[0].value : doc.source;
  return (
    (doc.bom ? "\ufeff" : "") +
    doc.parts.map((part, i) => part.prefix + (picks[i]?.value ?? part.raw)).join("") +
    doc.tail
  );
}
export function personalDocs(items: { path: string; source: string }[]) {
  check(items.length && items.length <= limits.files, "한 번에 텍스트 파일 1~6개를 선택하세요.");
  check(
    items.reduce((n, f) => n + bytes(f.source), 0) <= limits.total,
    "원문 합계는 768 KiB까지 지원합니다.",
  );
  const keys = new Set<string>();
  const docs = items.map((item) => {
    const name = filename(item.path);
    const key = name.normalize("NFC").toLowerCase();
    check(!keys.has(key), "같은 이름의 파일이 있습니다. 함께 가져올 파일의 이름을 구분하세요.");
    keys.add(key);
    return parseDoc(item.path, item.source);
  });
  check(
    docs.reduce((n, d) => n + d.parts.length, 0) <= limits.blocks,
    "전체 충돌이 80개를 넘습니다. 파일을 나눠 가져오세요.",
  );
  return docs;
}
