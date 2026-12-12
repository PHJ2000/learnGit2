import { useState, useRef, useEffect } from "react";
import type { DragEvent } from "react";
import { bytes, check, decode as utf8, limits } from "../core/text";
import { personal, parseSolution, splitAnswer, lessonProject, lessons } from "../core/project";
import {
  empty,
  decode,
  focus,
  encode,
  exportScratch,
  importScratch,
  progress,
  transition,
  update,
} from "../core/state";
import type { Study } from "../core/state";
import { report } from "../core/output";
import example from "../../examples/meeting.txt";
import example2 from "../../examples/config.txt";
import { useStudio } from "./context";
import { Btn, Dialog, Icon, Notice, download, kb } from "./ui";

const guidance =
  "Git 충돌 표시가 있는 UTF-8 파일을 선택하세요. 한 파일은 256 KiB·5,000줄, 한 번에 6개·총 768 KiB와 80구간까지 열 수 있습니다.";
async function read(file: File, max: number, preserve = false) {
  check(file.size <= max, "파일이 너무 큽니다. 한도를 확인하세요.");
  return utf8(new Uint8Array(await file.arrayBuffer()), preserve);
}
function FileInput() {
  const { scratchRestore } = useStudio();
  const [error, fail] = useState<unknown>();
  const [busy, wait] = useState(false);
  const [over, drag] = useState(false);
  const [tab, set] = useState<"open" | "paste">("open");
  const [name, rename] = useState("merge.txt");
  const [source, write] = useState("");
  const [ending, line] = useState("LF");
  const input = useRef<HTMLInputElement>(null);
  const disposed = useRef(false);
  useEffect(
    () => () => {
      disposed.current = true;
    },
    [],
  );
  function start(items: { path: string; source: string }[]) {
    try {
      const p = personal(items);
      scratchRestore({ project: p, track: empty(p) });
    } catch (e) {
      fail(e);
    }
  }
  async function batch(files: File[]) {
    if (!files.length || busy) return;
    wait(true);
    fail(null);
    try {
      check(files.length <= limits.files && files.reduce((n, x) => n + x.size, 0) <= limits.total, guidance);
      const items = await Promise.all(
        files.map(async (file) => ({ path: file.name, source: await read(file, limits.source, true) })),
      );
      if (!disposed.current) start(items);
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  function drop(e: DragEvent) {
    e.preventDefault();
    drag(false);
    void batch([...e.dataTransfer.files]);
  }
  return (
    <>
      <div className="segments" role="group" aria-label="가져오기 방식">
        <button
          type="button"
          id="use-file"
          aria-pressed={tab === "open"}
          onClick={() => {
            set("open");
            fail(null);
          }}
        >
          파일 선택
        </button>
        <button
          type="button"
          id="use-text"
          aria-pressed={tab === "paste"}
          onClick={() => {
            set("paste");
            fail(null);
          }}
        >
          붙여넣기
        </button>
      </div>
      {tab === "open" ? (
        <>
          <input
            id="incoming"
            type="file"
            multiple
            hidden
            disabled={busy}
            ref={input}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              void batch(files);
            }}
          />
          <button
            type="button"
            id="browse"
            className={"dropzone" + (over ? " over" : "")}
            disabled={busy}
            onDragOver={(e) => {
              e.preventDefault();
              drag(true);
            }}
            onDragLeave={() => drag(false)}
            onDrop={drop}
            onClick={() => input.current?.click()}
          >
            <Icon name="upload" size={26} />
            <strong>{busy ? "확인 중" : "파일을 끌어 놓거나 선택하세요"}</strong>
            <span>merge · diff3 · zdiff3</span>
          </button>
          <p>{guidance}</p>
        </>
      ) : (
        <>
          <label>
            파일 이름
            <input
              id="text-name"
              autoComplete="off"
              spellCheck={false}
              maxLength={100}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <label>
            충돌 표시가 있는 원문
            <textarea
              id="paste"
              value={source}
              onChange={(e) => write(e.target.value)}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              rows={8}
              placeholder={"<<<<<<< HEAD\n현재 내용\n=======\n합칠 내용\n>>>>>>> topic"}
            />
          </label>
          <div className="spread">
            <label>
              줄바꿈
              <select id="eol" value={ending} onChange={(e) => line(e.target.value)}>
                <option>LF</option>
                <option>CRLF</option>
              </select>
            </label>
            <Btn
              tone="primary"
              icon="merge"
              id="parse"
              disabled={!source}
              onClick={() =>
                start([{ path: name, source: ending === "CRLF" ? source.replaceAll("\n", "\r\n") : source }])
              }
            >
              충돌 열기
            </Btn>
          </div>
          <small>
            붙여넣을 때는 선택한 줄바꿈으로 통일합니다. 원본의 혼합 줄바꿈과 BOM을 유지하려면 파일을 여세요.
          </small>
        </>
      )}
      <Notice error={error} />
      <div className="noteBox">
        <div className="row">
          <Icon name="shield" />
          <strong>개인 파일은 이 탭에서만 처리합니다.</strong>
        </div>
        <p>
          원본을 덮어쓰거나 서버로 보내지 않습니다. 작업을 이어가려면 보관함에서 백업하세요. 비밀키, 개인
          정보, 공개할 수 없는 자료를 넣지 마세요.
        </p>
      </div>
      <div className="wrap">
        <Btn
          tone="pale"
          icon="file"
          id="examples"
          onClick={() =>
            start([
              { path: "meeting.txt", source: example },
              { path: "config.txt", source: example2 },
            ])
          }
        >
          예제 파일 2개로 시작
        </Btn>
      </div>
    </>
  );
}
export function ImportDialog() {
  const { show } = useStudio();
  return (
    <Dialog title="내 파일 열기">
      <div className="dialogBody">
        <FileInput />
        <div className="dialogEnd">
          <Btn tone="text" icon="drive" onClick={() => show("vault")}>
            백업이나 풀이 열기
          </Btn>
          <Btn onClick={() => show(null)}>취소</Btn>
        </div>
      </div>
    </Dialog>
  );
}
export function Welcome() {
  const { show } = useStudio();
  return (
    <section className="welcome">
      <header>
        <span className="eyebrow">
          <Icon name="merge" />
          개인 작업
        </span>
        <h1>충돌 파일 정리하기</h1>
        <p>두 내용을 비교하고 필요한 줄만 이어 붙이세요. 결과는 새 텍스트 파일로 저장합니다.</p>
      </header>
      <div className="dialogBody">
        <FileInput />
        <div className="wrap">
          <Btn tone="text" icon="history" onClick={() => show("vault")}>
            작업 백업 불러오기
          </Btn>
        </div>
      </div>
    </section>
  );
}
const today = () => new Date().toISOString().slice(0, 10);
type Candidate =
  | { kind: "study"; book: Study }
  | { kind: "scratch"; data: ReturnType<typeof importScratch> }
  | { kind: "answer"; data: ReturnType<typeof parseSolution> };
export function VaultDialog() {
  const { study, health, show, scratch, restore, scratchRestore, backedUp, privateMode, dirty } = useStudio();
  const [candidate, pick] = useState<Candidate | null>(null);
  const [scope, select] = useState("");
  const [error, fail] = useState<unknown>();
  const [busy, wait] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const stats = progress(study);
  const backup = encode(study);
  async function importFile(file: File) {
    pick(null);
    fail(null);
    wait(true);
    select("");
    try {
      const source = await read(file, limits.personal);
      let type: string;
      try {
        type = JSON.parse(source)?.format;
      } catch {
        throw Error("JSON 파일 형식을 확인하세요.");
      }
      if (type === "itgi/study-1") {
        const book = decode(source);
        select(book.runs.has(study.active) ? study.active : ([...book.runs.keys()][0] ?? ""));
        pick({ kind: "study", book });
      } else if (type === "itgi/files-1") {
        pick({ kind: "scratch", data: importScratch(source) });
      } else if (type === "itgi/1") {
        pick({ kind: "answer", data: parseSolution(source) });
      } else throw Error("잇기의 실습 진도, 개인 작업 또는 풀이 JSON을 선택하세요.");
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  function accept() {
    try {
      if (!candidate) return;
      if (candidate.kind === "scratch") {
        scratchRestore(candidate.data);
        return;
      }
      if (candidate.kind === "study") {
        if (
          !confirm(
            scope
              ? "선택한 수업의 적용 기록을 백업으로 교체할까요?"
              : "모든 수업의 현재 진도를 백업으로 교체할까요?",
          )
        )
          return;
        restore(scope ? update(study, scope, focus(candidate.book, scope)) : candidate.book);
        return;
      }
      const { report, project, answers } = candidate.data;
      check(report.passed, "검사를 통과한 풀이만 적용할 수 있습니다.");
      if (!confirm("이 수업의 결정을 불러온 풀이로 바꿀까요?")) return;
      const t = focus(study, report.id);
      const picks = splitAnswer(project, answers);
      restore(update(study, report.id, transition(t, { picks, at: 0, checked: true })));
    } catch (e) {
      fail(e);
    }
  }
  function saveFiles() {
    if (!scratch) return;
    try {
      download("Itgi-" + today() + ".itgi-work.json", exportScratch(scratch));
      backedUp();
    } catch (e) {
      fail(e);
    }
  }
  return (
    <Dialog title="보관함">
      <div className="dialogBody">
        {health.problem && <p className="notice">{health.problem}</p>}
        {dirty && <p className="notice">아직 적용하지 않은 편집이 있습니다. 적용한 내용까지만 백업됩니다.</p>}
        {scratch && (
          <section className={"vaultGroup" + (privateMode ? " selected" : "")}>
            <h3>내 파일 · {scratch.project.docs.length}개</h3>
            <p>
              원문과 현재 적용한 결정을 평문으로 보관합니다. 파일 이름과 내용을 확인하고 안전하게 보관하세요.
            </p>
            <Btn tone="primary" icon="download" id="save-private" onClick={saveFiles}>
              개인 작업 백업
            </Btn>
          </section>
        )}
        <section className="vaultGroup">
          <h3>
            실습 진도 · {stats.passed}/{stats.total} 완료
          </h3>
          <p>
            선택한 구간과 적용한 내용이 들어갑니다. 내 파일과 되돌리기 내역은 제외합니다. 현재{" "}
            {kb(bytes(backup))}
          </p>
          <div className="wrap">
            <Btn
              id="save-study"
              icon="download"
              tone={privateMode ? "base" : "primary"}
              onClick={() => download("Itgi-" + today() + ".study.json", backup)}
            >
              진도 백업
            </Btn>
            <Btn
              id="report"
              icon="file"
              onClick={() => download("Itgi-study.html", report(study), "text/html")}
            >
              인쇄용 기록
            </Btn>
          </div>
        </section>
        <section className="vaultGroup">
          <h3>백업 복원과 풀이 검사</h3>
          <p>
            이전에 받은 실습 진도, 개인 작업, 풀이 JSON 중 하나를 고르세요. 내용을 확인한 다음 적용합니다.
          </p>
          <input
            type="file"
            hidden
            ref={input}
            id="input-backup"
            accept=".json"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void importFile(file);
            }}
          />
          <Btn id="choose-backup" icon="upload" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "검사 중" : "JSON 열기"}
          </Btn>
          <Notice error={error} />
          {candidate && (
            <section id="confirmation" className="confirm">
              {candidate.kind === "study" ? (
                <>
                  <h3>총 {progress(candidate.book).passed}개 수업 통과</h3>
                  <label>
                    복원 범위
                    <select id="scope" value={scope} onChange={(e) => select(e.target.value)}>
                      {lessons
                        .filter((l) => candidate.book.runs.has(l.id))
                        .map((l) => (
                          <option value={l.id} key={l.id}>
                            {l.title}
                          </option>
                        ))}
                      <option value="">전체 진도 교체</option>
                    </select>
                  </label>
                </>
              ) : candidate.kind === "scratch" ? (
                <>
                  <h3>개인 작업 · {candidate.data.project.docs.length}개</h3>
                  <ul>
                    {candidate.data.project.docs.map((d) => (
                      <li key={d.path}>
                        {d.path} · {d.parts.length}구간
                      </li>
                    ))}
                  </ul>
                  <p>가져오면 이번 탭에 열립니다. 기기에 자동으로 저장하지 않습니다.</p>
                </>
              ) : (
                <>
                  <h3>
                    {lessonProject(candidate.data.report.id).lesson!.title} ·{" "}
                    {candidate.data.report.passed ? "통과" : "검토 필요"}
                  </h3>
                  {candidate.data.report.checks.map((c) => (
                    <p key={c.path}>
                      <b>{c.path}</b>　{c.message}
                    </p>
                  ))}
                </>
              )}
              <div className="wrap">
                <Btn
                  tone="primary"
                  id="restore"
                  disabled={candidate.kind === "answer" && !candidate.data.report.passed}
                  onClick={accept}
                >
                  {candidate.kind === "answer" ? "수업에 적용" : "복원"}
                </Btn>
                <Btn onClick={() => pick(null)}>취소</Btn>
              </div>
            </section>
          )}
        </section>
        <div className="dialogEnd">
          <Btn onClick={() => show(null)}>닫기</Btn>
        </div>
      </div>
    </Dialog>
  );
}
