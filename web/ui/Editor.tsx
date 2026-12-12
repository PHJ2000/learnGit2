import { useRef } from "react";
import { choices, choose, manual } from "../core/markers";
import type { Kind, Side } from "../core/markers";
import { eolName, explain, toDisplay } from "../core/text";
import { statuses } from "../core/project";
import { action } from "../core/output";
import { useStudio } from "./context";
import { Btn, Icon } from "./ui";

function DiffLine({ body, base }: { body: string; base?: string }) {
  if (!base || body === base || body.length > 400 || base.length > 400) return <>{body}</>;
  // Highlight the changed part of a single line, without splitting astral characters.
  const a = Array.from(body),
    b = Array.from(base);
  let i = 0,
    n = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  while (n < Math.min(a.length, b.length) - i && a.at(-n - 1) === b.at(-n - 1)) n++;
  return (
    <>
      {a.slice(0, i).join("")}
      <mark>{a.slice(i, a.length - n).join("")}</mark>
      {n > 0 ? a.slice(-n).join("") : null}
    </>
  );
}
export function Code({ data, base, label = "파일 내용" }: { data: Side; base?: string; label?: string }) {
  if (data === null)
    return (
      <div className="blank">
        <Icon name="minus" />
        파일 없음
      </div>
    );
  if (data === "") return <div className="blank">빈 내용</div>;
  const s = toDisplay(data).replace(/\n$/, "");
  const before = base && toDisplay(base).replace(/\n$/, "");
  return (
    <pre role="region" tabIndex={0} className="code" aria-label={label}>
      <code>
        <DiffLine body={s} base={!s.includes("\n") && !before?.includes("\n") ? before : undefined} />
      </code>
    </pre>
  );
}
function setChoice(
  spot: ReturnType<typeof useStudio>["spot"],
  select: ReturnType<typeof useStudio>["select"],
  kind: Kind,
) {
  select(choose(spot.part, kind));
}
function Compare({ ours }: { ours: boolean }) {
  const { project, spot, select, draft } = useStudio();
  const { part } = spot,
    l = project.lesson;
  const kind = ours ? "ours" : "theirs";
  const label = ours ? "현재 쪽" : "합쳐 올 쪽";
  const data = ours ? part.ours : part.theirs;
  const branch = l ? (ours ? "main" : l.branch) : ours ? part.left : part.right;
  const checked = draft?.kind === kind;
  return (
    <section className={"piece " + kind + (checked ? " chosen" : "")}>
      <header>
        <h3>
          {label}{" "}
          <code title={branch}>
            <Icon name="branch" size={14} />
            <span>{branch}</span>
          </code>
        </h3>
        {data !== null ? (
          <Btn
            id={"pick-" + kind}
            icon={checked ? "check" : "insert"}
            size={15}
            aria-pressed={checked}
            onClick={() => setChoice(spot, select, kind)}
          >
            {checked ? "선택됨" : "이쪽 선택"}
          </Btn>
        ) : (
          <small>삭제</small>
        )}
      </header>
      <Code data={data} base={part.base} label={label + " 코드"} />
      {l && <p>{ours ? l.main_change : l.other_change}</p>}
    </section>
  );
}
function Wire() {
  return (
    <div className="linker" aria-hidden="true">
      <svg viewBox="0 0 800 40" preserveAspectRatio="none" fill="none">
        <path
          d="M197 0v5q0 14 18 14h168q17 0 17 17"
          stroke="#58a596"
          strokeWidth="1.8"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M603 0v5q0 14-18 14H417q-17 0-17 17"
          stroke="#a38bd3"
          strokeWidth="1.8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span>
        <Icon name="down" size={15} />
      </span>
    </div>
  );
}
function origin(unit: string, front: boolean) {
  const lines = toDisplay(unit).replace(/\n$/, "").split("\n");
  return (front ? [...lines].reverse() : lines).find((row) => row.trim()) ?? "";
}
function Pad() {
  const { project: p, spot, track: t, draft, select, apply, notify, dirty, show } = useStudio();
  const { doc, part, number, following } = spot;
  const kinds = choices(part);
  const original = t.now.picks[t.now.at];
  const field = useRef<HTMLTextAreaElement>(null);
  const text = toDisplay(draft?.value ?? "");
  const before = origin(part.prefix, true);
  const after = origin(doc.parts[number + 1]?.prefix ?? doc.tail, false);
  const deleted = draft?.value === null;
  const change = (s: string) => {
    try {
      select(manual(part, s, false));
    } catch (e) {
      notify(explain(e), true);
    }
  };
  const pick = (kind: Kind) => setChoice(spot, select, kind);
  const controls = (["both", "reverse", "base", "drop"] as Kind[]).filter((k) => kinds.has(k));
  const names: Record<string, string> = {
    both: "양쪽 잇기",
    reverse: "역순으로 잇기",
    base: "원문 사용",
    drop: "파일 삭제",
  };
  return (
    <div className="pad">
      <div className="padTitle">
        <div className="row">
          <h3>
            <Icon name="edit" />
            최종 내용
          </h3>
          {draft && (
            <span className="origin" id="selection">
              {action[draft.kind]}
            </span>
          )}
        </div>
        <div className="wrap">
          {controls.map((k) => (
            <Btn
              key={k}
              id={"pick-" + k}
              tone={k === "drop" ? "danger" : "text"}
              icon={k === "both" ? "both" : k === "reverse" ? "swap" : k === "drop" ? "trash" : "history"}
              size={15}
              aria-pressed={draft?.kind === k}
              onClick={() => pick(k)}
            >
              {names[k]}
            </Btn>
          ))}
        </div>
      </div>
      <div className={"paper" + (deleted ? " deletion" : "")}>
        {deleted ? (
          <div className="dropFile">
            <Icon name="trash" />
            <span>이 경로를 지웁니다. 빈 파일도 남기지 않습니다.</span>
            <Btn
              id="write-again"
              tone="text"
              onClick={() => {
                change("");
                requestAnimationFrame(() => field.current?.focus());
              }}
            >
              직접 쓰기
            </Btn>
          </div>
        ) : (
          <>
            {before && (
              <div className="surround" title="앞의 공통 코드">
                <code tabIndex={0} role="region" aria-label="앞의 공통 코드">
                  {before}
                </code>
              </div>
            )}
            <div className="editable">
              <textarea
                id="resolution"
                ref={field}
                value={text}
                aria-label="적용할 최종 내용"
                rows={Math.max(2, Math.min(10, text.split("\n").length))}
                placeholder={draft ? "빈 내용으로 적용됩니다" : "위에서 선택하거나 여기에 직접 작성하세요."}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                wrap="off"
                onChange={(e) => change(e.target.value)}
                onKeyDown={(e) => {
                  if (!e.nativeEvent.isComposing && e.key === "Enter" && (e.metaKey || e.ctrlKey) && draft) {
                    e.preventDefault();
                    apply();
                  }
                }}
              />
            </div>
            {after && (
              <div className="surround" title="뒤의 공통 코드">
                <code tabIndex={0} role="region" aria-label="뒤의 공통 코드">
                  {after}
                </code>
              </div>
            )}
          </>
        )}
      </div>
      <div className="padInfo">
        <span>
          {deleted
            ? "적용 후 전체 파일 목록을 확인하세요."
            : !draft
              ? part.whole
                ? "파일 전체를 편집하거나 삭제하세요."
                : before || after
                  ? "회색 줄은 공통 원문입니다."
                  : "남길 내용만 선택하세요."
              : text === ""
                ? "빈 내용"
                : following
                  ? "다음 줄과 구분하도록 끝에 줄바꿈을 유지합니다."
                  : text.endsWith("\n")
                    ? "끝에 줄바꿈 있음"
                    : "끝에 줄바꿈 없음"}
        </span>
        <div className="row">
          {dirty ? (
            <Btn id="discard" tone="text" icon="undo" size={14} onClick={() => select(original)}>
              취소
            </Btn>
          ) : (
            original && (
              <Btn tone="text" id="clear-pick" onClick={() => show("index")}>
                적용 내역
              </Btn>
            )
          )}
          <small>
            {eolName(doc.source ?? "")}
            {doc.bom ? " · BOM" : ""}
          </small>
        </div>
      </div>
      {!p.lesson && <small>개인 파일은 메모리에서만 편집합니다. 원본이 바뀌지 않습니다.</small>}
    </div>
  );
}
export function Editor() {
  const { spot, project: p, track: t, draft, apply, jump, dirty, recheck, show } = useStudio();
  const { part, doc } = spot;
  const at = t.now.at,
    all = p.spots.length;
  const pending = t.now.picks.filter((x) => !x).length;
  const done = t.now.picks.every(Boolean);
  const last = pending === (t.now.picks[at] ? 0 : 1);
  const name = doc.status
    ? doc.status + " · " + statuses[doc.status]
    : part.base === undefined
      ? "두 버전"
      : "공통 조상 포함";
  const hasBase = part.base !== undefined;
  return (
    <section className="bench" aria-label="충돌 정리">
      <header className="benchHead">
        <div className="fileLine">
          <Icon name="file" size={18} />
          <button type="button" id="file-index" onClick={() => show("index")} title={doc.path}>
            <b>{doc.path}</b>
            <Icon name="down" size={14} />
          </button>
          <span className="status">{name}</span>
        </div>
        <div className="row fileLinks">
          <Btn id="source" tone="text" size={16} icon="code" onClick={() => show("source")}>
            원본
          </Btn>
          <Btn id="preview" tone="text" size={16} icon="view" onClick={() => show("final")}>
            미리보기
          </Btn>
        </div>
      </header>
      <div className="inner">
        {hasBase ? (
          <div className="ancestor">
            <span>
              <Icon name="git" size={16} />
              공통 조상
            </span>
            <Code data={part.base!} label="충돌 전 원문" />
            {p.lesson && (
              <Btn
                id="stages"
                tone="text"
                label="Git 스테이지 보기"
                icon="expand"
                size={16}
                onClick={() => show("stages")}
              />
            )}
          </div>
        ) : (
          <p className="noBase">
            <Icon name="info" size={16} />
            {doc.status === "AA"
              ? "두 쪽에서 파일을 새로 만들었습니다."
              : part.whole
                ? "이 경로에는 공통 원문이 없습니다."
                : "이 구간의 충돌 표시에 공통 원문이 없습니다."}
          </p>
        )}
        <div className="compare">
          <Compare ours />
          <Compare ours={false} />
        </div>
        <Wire />
        <Pad />
      </div>
      <footer className="benchFoot">
        <div className="row stepper">
          {all > 1 && (
            <Btn
              id="previous"
              icon="left"
              label="이전 구간"
              tone="text"
              disabled={!at}
              onClick={() => jump(at - 1)}
            />
          )}
          <button type="button" id="spots" onClick={() => show("index")}>
            <Icon name="list" size={17} />
            <span>
              구간 <b>{at + 1}</b> / {all}
            </span>
          </button>
          {all > 1 && (
            <Btn
              id="next"
              icon="right"
              tone="text"
              label="다음 구간"
              disabled={at === all - 1}
              onClick={() => jump(at + 1)}
            />
          )}
          <span className="applied">{all - pending}곳 적용</span>
        </div>
        <div className="row go">
          {p.lesson && (
            <Btn id="hint" icon="bulb" tone="text" onClick={() => show("hint")}>
              힌트
            </Btn>
          )}
          {done && !dirty ? (
            <Btn tone="primary" id="review" icon="check" onClick={recheck}>
              결과 확인
            </Btn>
          ) : (
            <Btn tone="primary" id="apply" disabled={!draft} after="next" onClick={apply}>
              {last ? "적용하고 검사" : "적용 후 다음"}
            </Btn>
          )}
        </div>
      </footer>
    </section>
  );
}
