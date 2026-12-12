import { zipSync, strToU8 } from "fflate";
import { check, filename } from "./text";
import { preview, result, solution, positions } from "./project";
import type { Project, Picks } from "./project";
import type { Kind } from "./markers";
import { progress } from "./state";
import type { Study } from "./state";

export const action: Record<Kind, string> = {
  ours: "현재 쪽",
  theirs: "합쳐 올 쪽",
  base: "공통 조상",
  both: "현재 → 상대",
  reverse: "상대 → 현재",
  manual: "직접 편집",
  drop: "경로 삭제",
};
export const resolvedName = (name: string) => "resolved-" + filename(name).replace(/\.txt$/i, "") + ".txt";
function fileNames(p: Project) {
  const used = new Set<string>();
  const outputs = new Map<string, string>();
  for (const { path } of p.docs) {
    const base = resolvedName(path);
    let name = base,
      count = 1;
    while (used.has(name.normalize("NFC").toLowerCase())) {
      name = base.slice(0, -4) + " (" + ++count + ").txt";
    }
    used.add(name.normalize("NFC").toLowerCase());
    outputs.set(path, "files/" + name);
  }
  return outputs;
}
export function decisions(p: Project, picks: Picks) {
  const outputs = p.lesson ? null : fileNames(p);
  const check = result(p, picks);
  const paths = p.docs.map((d) => ({
    path: d.path,
    ...(outputs ? { output: outputs.get(d.path) } : {}),
    deleted: check.answers[d.path] === null,
    choices: positions(p, d).map((s) => ({
      line: s.part.whole ? null : s.part.line,
      selected: picks[s.index]?.kind ?? null,
    })),
  }));
  return { format: "itgi/summary-1", lesson: p.lesson?.id ?? null, paths };
}
export function archive(p: Project, picks: Picks) {
  check(result(p, picks).passed, "검토가 끝난 결과만 모아 저장하세요.");
  const outputs = p.lesson ? null : fileNames(p);
  const data: Record<string, Uint8Array> = {};
  for (const [name, body] of preview(p, picks)) {
    // Private files have a neutral prefix and .txt extension even on Windows.
    const path = outputs ? outputs.get(name)! : "exercise/" + name;
    data[path] = strToU8(body);
  }
  data["decisions.json"] = strToU8(JSON.stringify(decisions(p, picks), null, 2) + "\n");
  if (p.lesson) data["answer.itgi.json"] = strToU8(solution(p, picks));
  data["README.txt"] = strToU8(
    p.lesson
      ? "잇기 · " +
          p.lesson.title +
          "\nexercise 폴더에 충돌하지 않은 파일을 포함한 최종 연습본이 있습니다.\nanswer.itgi.json은 잇기에서 열거나 CLI로 검사할 수 있습니다.\n"
      : "잇기 · 직접 정리한 파일\nfiles 폴더에 resolved- 접두사와 .txt 확장자를 붙여 담았습니다.\n원문과 대조한 뒤 보관하세요. 프로그램과 문법 검사는 직접 진행해야 합니다.\n",
  );
  return zipSync(data, { level: 6, mtime: new Date(2000, 0, 1) });
}
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export function report(study: Study) {
  const stats = progress(study);
  const rows = stats.rows.map((r, i) => {
    const f = study.runs.get(r.id)?.now;
    const picks = f?.picks.flatMap((pick) => (pick ? [action[pick.kind]] : [])) ?? [];
    const state = r.passed ? "통과" : r.checked ? "검토 필요" : r.filled ? "진행 중" : "시작 전";
    return (
      "<tr><td>" +
      String(i + 1).padStart(2, "0") +
      '</td><th scope="row">' +
      escape(r.title) +
      "</th><td>" +
      r.filled +
      " / " +
      r.total +
      "</td><td>" +
      escape(picks.join(", ") || "—") +
      '</td><td class="' +
      (r.passed ? "ok" : "") +
      '">' +
      state +
      "</td></tr>"
    );
  });
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none'">
<title>잇기 · 병합 실습 진도</title>
<style>
*{box-sizing:border-box}body{max-width:960px;margin:2rem auto;color:#203630;font:16px/1.6 system-ui,'Malgun Gothic',sans-serif;padding:clamp(12px,5vw,42px);overflow-wrap:anywhere}
header{border-bottom:2px solid #127560;font-weight:750;color:#03624f;padding-bottom:.65rem}h1{letter-spacing:-.05em;font-size:1.9em;margin:.5em 0 .2em}
table{width:100%;border-collapse:collapse;text-align:left;font-size:.89em;margin:2em 0 1.2em}td,th{padding:.66em;border-bottom:1px solid #dce6e2;vertical-align:top}thead{color:#23584e;background:#f0f6f3}
td:last-child{text-align:right;white-space:nowrap}tr{break-inside:avoid}footer{font-size:.86em;color:#49605b}.ok{font-weight:bold;color:#096653}
@page{size:A4;margin:18mm 14mm}@media print{body{padding:0;margin:0;max-width:none;font-size:10pt;print-color-adjust:exact}td,th{padding:.6em .45em}}
@media screen and (max-width:620px){body{font-size:13px;margin:1em auto}td,th{padding:.62em .26em}td:nth-child(4),th:nth-child(4){display:none}}
</style></head>
<body><header>잇기　/　Git 병합 연습</header>
<h1>수업 ${stats.passed} / ${stats.total} 통과</h1>
<p>총 21개 구간과 경로 중 ${stats.rows.reduce((v, r) => v + r.filled, 0)}곳을 결정했습니다. ${stats.passed === stats.total ? "모든 수업을 마쳤습니다. 이제 실제 연습 저장소에서 같은 결정을 확인해 보세요." : "통과하지 못한 수업은 최종 파일을 비교해 다시 풀어 보세요."}</p>
<table><thead><tr><th>번호</th><th>수업</th><th>결정</th><th>선택한 방법</th><th>검사</th></tr></thead><tbody>${rows.join("")}</tbody></table>
<footer>현재 실습의 확인용 기록입니다. 개인 파일과 편집 본문은 포함하지 않습니다. 실제 저장소나 프로그램의 실행 결과는 검사하지 않습니다.</footer>
</body></html>\n`;
}
