import { useState } from "react";
import { lessons, positions, preview, result, reference, solution, statuses, version } from "../core/project";
import { action, archive, resolvedName } from "../core/output";
import { bytes, eolName, explain } from "../core/text";
import { useStudio } from "./context";
import { Code } from "./Editor";
import { Btn, Dialog, Icon, Notice, download, kb } from "./ui";

export function Sections() {
  const { project: p, track: t, show, jump, clear, reset } = useStudio();
  return (
    <Dialog title="충돌 구간">
      <div className="dialogBody">
        <p>
          {p.docs.length}개 파일에서 {p.spots.length}곳 중 {t.now.picks.filter(Boolean).length}곳을
          적용했습니다. 구간을 고르면 다시 편집할 수 있습니다.
        </p>
        {p.docs.map((d) => (
          <section className="block" key={d.path}>
            <h3 className="row">
              <Icon name="file" />
              <code>{d.path}</code>
            </h3>
            {d.status && (
              <p>
                {d.status} · {statuses[d.status]}
              </p>
            )}
            {positions(p, d).map(({ index, part }) => {
              const choice = t.now.picks[index];
              return (
                <button
                  key={index}
                  type="button"
                  data-spot={index}
                  className="jump"
                  aria-current={t.now.at === index ? "true" : undefined}
                  onClick={() => jump(index)}
                >
                  <b>{index + 1}</b>
                  <span>{part.whole ? "파일 전체" : part.line + "~" + part.end + "행"}</span>
                  <span className={choice ? "ok" : ""}>{choice ? action[choice.kind] : "결정 전"}</span>
                  <Icon name="right" size={16} />
                </button>
              );
            })}
          </section>
        ))}
        <div className="dialogEnd">
          <Btn id="clear-all" icon="refresh" tone="text" onClick={reset}>
            처음부터
          </Btn>
          <Btn id="clear-one" disabled={!t.now.picks[t.now.at]} icon="undo" onClick={clear}>
            현재 적용 해제
          </Btn>
          <Btn tone="primary" onClick={() => show(null)}>
            돌아가기
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
export function Hint({ reveal }: { reveal: boolean }) {
  const { project: p, spot, select, show } = useStudio();
  const l = p.lesson!;
  const d = spot.doc;
  const goal = l.targets[d.path];
  const expected = reference(l)[spot.index];
  return (
    <Dialog title={reveal ? "예시 풀이" : "실마리"}>
      <div className="dialogBody">
        <h3>{goal.task}</h3>
        <p>{goal.hint}</p>
        {reveal ? (
          <div className="sampleAnswer">
            <h3>
              구간 {spot.index + 1} · {action[expected.kind]}
            </h3>
            {expected.value === null ? <p>해당 경로를 지웁니다.</p> : <Code data={expected.value} />}
            <p>{goal.why}</p>
          </div>
        ) : (
          <div className="noteBox">
            <b>
              {d.status}　{statuses[d.status]}
            </b>
            <p>
              파일의 나머지 부분까지 확인하려면 미리보기를 여세요. 현재 구간에서 작성한 내용도 볼 수 있습니다.
            </p>
          </div>
        )}
        <div className="dialogEnd">
          {reveal ? (
            <Btn
              id="use-sample"
              tone="pale"
              icon="edit"
              onClick={() => {
                select(expected);
                show(null);
              }}
            >
              예시로 편집
            </Btn>
          ) : (
            <Btn id="reveal" icon="view" tone="text" onClick={() => show("example")}>
              예시 풀이 보기
            </Btn>
          )}
          <Btn tone="primary" onClick={() => show(null)}>
            직접 풀기
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
type Version = "work" | "merged" | "1" | "2" | "3";
export function Inspect({ view }: { view: "source" | "final" | "stages" }) {
  const { project: p, spot, track: t, show, dirty, draft, notify } = useStudio();
  const [path, select] = useState(spot.doc.path);
  const [tab, set] = useState<Version>(view === "source" ? "work" : view === "final" ? "merged" : "2");
  const l = p.lesson;
  const doc = p.docs.find((d) => d.path === path);
  const current = [...t.now.picks];
  if (dirty) {
    const data = draft?.value;
    const needsEnding = draft?.kind === "manual" && spot.following && data && !data.endsWith("\n");
    current[t.now.at] = needsEnding ? { kind: "manual", value: data + spot.part.eol } : draft;
  }
  const merged = preview(p, current);
  const working = doc ? doc.source : (l?.work[path] ?? null);
  const before = l?.stages[path];
  const data =
    tab === "work" ? working : tab === "merged" ? (merged.get(path) ?? null) : (before?.[tab] ?? null);
  const unresolved = doc ? positions(p, doc).filter((s) => !current[s.index]).length : 0;
  const options = [...new Set([...p.docs.map((d) => d.path), ...Object.keys(l?.work ?? {})])];
  const tabs: [Version, string][] = [
    ["merged", "최종 파일"],
    ["work", "병합 원본"],
  ];
  if (before) tabs.push(["1", "1 · 공통 조상"], ["2", "2 · 현재 쪽"], ["3", "3 · 합쳐 올 쪽"]);
  const [copy, status] = useState("");
  return (
    <Dialog title="파일 비교" wide>
      <div className="dialogBody">
        <label>
          파일 선택
          <select
            id="inspect-path"
            value={path}
            onChange={(e) => {
              select(e.target.value);
              status("");
              if (!l?.stages[e.target.value]) set("merged");
            }}
          >
            {options.map((k) => (
              <option key={k} value={k}>
                {k}
                {!p.docs.some((d) => d.path === k) ? " · 자동 병합" : !merged.has(k) ? " · 삭제" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="segments" role="group" aria-label="비교할 버전">
          {tabs.map(([id, name]) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === tab}
              id={"inspect-" + id}
              onClick={() => {
                set(id);
                status("");
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {tab === "merged" && dirty && (
          <p className="notice">편집 중인 내용을 포함한 예상 결과입니다. 적용한 내용만 내보낼 수 있습니다.</p>
        )}
        {tab === "merged" && unresolved > 0 && (
          <p>남은 결정 {unresolved}곳 · 결정 전인 구간은 원본 그대로입니다.</p>
        )}
        {before && ["1", "2", "3"].includes(tab) && (
          <code className="command">{"git show :" + tab + ":" + path}</code>
        )}
        <div className="inspect">
          <Code data={data} />
        </div>
        <div className="spread">
          <small>
            {data === null
              ? "해당 경로 없음"
              : kb(bytes(data)) +
                " · " +
                eolName(data) +
                (data.startsWith("\ufeff") ? " · BOM" : "") +
                (data.endsWith("\n") ? " · 끝 줄바꿈 있음" : " · 끝 줄바꿈 없음")}
          </small>
          <span className="ok" role="status">
            {copy}
          </span>
        </div>
        {data !== null && (
          <div className="wrap">
            <Btn
              id="copy"
              icon="copy"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(data);
                  status("복사했습니다.");
                } catch (e) {
                  status("본문을 선택해 복사하세요.");
                  notify(explain(e), true);
                }
              }}
            >
              복사
            </Btn>
            {tab === "merged" && !dirty && !unresolved && (
              <Btn
                icon="download"
                id="save-current"
                onClick={() =>
                  download(resolvedName(path.split("/").at(-1)!), data, "text/plain;charset=UTF-8")
                }
              >
                텍스트 받기
              </Btn>
            )}
          </div>
        )}
        <div className="dialogEnd">
          <Btn icon="list" onClick={() => show("index")}>
            구간 선택
          </Btn>
          <Btn tone="primary" onClick={() => show(null)}>
            편집기로
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
export function Review() {
  const { track: t, project: p, task, spot, jump, show, backedUp } = useStudio();
  const [error, fail] = useState<unknown>();
  const l = p.lesson;
  const r = result(p, t.now.picks);
  const next = l ? lessons[lessons.indexOf(l) + 1] : null;
  const zip = () => {
    try {
      download("Itgi-" + (l?.id ?? "resolved") + ".zip", archive(p, t.now.picks), "application/zip");
      if (!l) backedUp();
    } catch (e) {
      fail(e);
    }
  };
  return (
    <Dialog title={l ? "풀이 검사" : "파일 점검"}>
      <div className="dialogBody">
        <div className={"outcome" + (r.passed ? " pass" : "")}>
          <Icon name={r.passed ? "check" : "edit"} size={24} />
          <div>
            <h3>
              {r.passed ? (l ? "수업을 마쳤습니다" : "모든 구간을 정리했습니다") : "다시 볼 부분이 있습니다"}
            </h3>
            <p>
              {l
                ? "요구한 파일과 허용한 예시를 대조했습니다. 코드는 실행하지 않습니다."
                : "충돌 표시와 적용 여부를 확인했습니다. 실제 코드와 문법은 따로 검토하세요."}
            </p>
          </div>
        </div>
        {r.checks.map((item) => {
          const d = p.docs.find((d) => d.path === item.path)!;
          const positionsInFile = positions(p, d);
          return (
            <section key={item.path} className="checkResult">
              <h3>
                <Icon name={item.passed ? "check" : "alert"} />
                <code>{item.path}</code>
                <small>{version(p, t.now.picks, d) === null ? "삭제" : item.passed ? "확인" : "검토"}</small>
              </h3>
              <p>{item.message}</p>
              {!item.passed && (
                <div className="wrap">
                  {positionsInFile.map((s) => (
                    <Btn id={"revise-" + s.index} key={s.index} tone="pale" onClick={() => jump(s.index)}>
                      {s.index + 1}번 구간 수정
                    </Btn>
                  ))}
                </div>
              )}
            </section>
          );
        })}
        {r.passed && (
          <div className="wrap">
            <Btn id="zip" icon="download" tone="pale" onClick={zip}>
              결과 ZIP
            </Btn>
            {l && (
              <Btn
                id="answer"
                icon="file"
                onClick={() => {
                  try {
                    download(l.id + ".itgi.json", solution(p, t.now.picks));
                  } catch (err) {
                    fail(err);
                  }
                }}
              >
                풀이 JSON
              </Btn>
            )}
            {!l && (
              <Btn icon="drive" onClick={() => show("vault")}>
                작업 백업
              </Btn>
            )}
            <Btn id="see-result" icon="view" tone="text" onClick={() => show("final")}>
              파일 보기
            </Btn>
          </div>
        )}
        {l && r.passed && (
          <small>
            풀이 JSON을 저장하면 명령줄 도구로 실제 두 부모 커밋이 들어 있는 Git 번들을 만들 수 있습니다.
          </small>
        )}
        {!l && (
          <small>
            ZIP에는 텍스트 파일 사본과 결정 목록을 담습니다. 원본과 선택은 작업 백업에만 담습니다.
          </small>
        )}
        <Notice error={error} />
        <div className="dialogEnd">
          {l && (
            <Btn tone="text" icon="terminal" onClick={() => show("git")}>
              Git 실습
            </Btn>
          )}
          {l && r.passed ? (
            <Btn
              id="next-lesson"
              tone="primary"
              after="next"
              onClick={() => (next ? task(next.id) : show("lessons"))}
            >
              {next ? "다음 수업" : "수업 목록"}
            </Btn>
          ) : (
            <Btn tone="primary" id="continue" onClick={() => jump(spot.index)}>
              편집기로
            </Btn>
          )}
        </div>
      </div>
    </Dialog>
  );
}
