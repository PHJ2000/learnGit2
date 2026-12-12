import { useEffect, useRef } from "react";
import { lessons, units, positions } from "../core/project";
import { progress, completed } from "../core/state";
import { useStudio } from "./context";
import { Brand, Btn, Icon, Dialog } from "./ui";

const pad = (n: number) => String(n).padStart(2, "0");
export function Top() {
  const { study, show, privateMode, task, personal, health } = useStudio();
  return (
    <header className="top">
      <div className="topInner">
        <Brand />
        <nav className="switcher" aria-label="작업 모드">
          <button
            type="button"
            className="mode"
            id="practice"
            aria-current={!privateMode ? "page" : undefined}
            onClick={() => task(study.active)}
          >
            <Icon name="book" />
            충돌 연습
          </button>
          <button
            type="button"
            className="mode"
            id="mine"
            aria-current={privateMode ? "page" : undefined}
            onClick={personal}
          >
            <Icon name="folder" />내 파일
          </button>
        </nav>
        <div className="row toolbar">
          <span className="storage" id="storage" role="status">
            <Icon
              name={privateMode ? "shield" : health.problem ? "alert" : health.pending ? "clock" : "cloud"}
              size={16}
            />
            {privateMode
              ? "메모리 사용"
              : health.problem
                ? "저장 중지"
                : health.pending
                  ? "저장 중"
                  : "기기 저장"}
          </span>
          <Btn id="help" icon="help" tone="text" size={20} label="사용법" onClick={() => show("help")} />
          <Btn id="vault" icon="drive" onClick={() => show("vault")}>
            보관함
          </Btn>
          <Btn id="open" tone="primary" icon="upload" onClick={() => show("import")}>
            파일 열기
          </Btn>
        </div>
      </div>
    </header>
  );
}
export function Lessons() {
  const { study, task } = useStudio();
  const stats = progress(study);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    const button = el?.querySelector<HTMLElement>("[aria-current=true]");
    if (!el || !button) return;
    const child = button.getBoundingClientRect(),
      outer = el.getBoundingClientRect();
    if (child.top < outer.top + 15 || child.bottom > outer.bottom - 15)
      el.scrollTop += child.top - outer.top - outer.height * 0.34;
  }, [study.active]);
  return (
    <>
      <div className="progress">
        <div>
          <h2>연습 코스</h2>
          <span>
            <b>{stats.passed}</b> / {stats.total} 완료
          </span>
        </div>
        <progress aria-label="완료한 수업" max={stats.total} value={stats.passed} />
      </div>
      <div className="courseList" ref={root} role="region" tabIndex={0} aria-label="수업 고르기">
        {units.map((unit, index) => (
          <section key={unit}>
            <h3>
              <span>{index + 1}장</span>
              {unit}
            </h3>
            {stats.rows.map((row, i) =>
              row.unit === unit ? (
                <button
                  type="button"
                  data-task={row.id}
                  className="course"
                  key={row.id}
                  aria-current={study.active === row.id ? "true" : undefined}
                  onClick={() => task(row.id)}
                >
                  <span className={"number" + (row.passed ? " passed" : row.filled ? " started" : "")}>
                    {row.passed ? <Icon name="check" size={15} /> : pad(i + 1)}
                  </span>
                  <span>{row.title}</span>
                  {study.active === row.id && <Icon size={15} name="right" />}
                  <span className="sr">{row.passed ? "통과" : row.filled ? "진행 중" : "시작 전"}</span>
                </button>
              ) : null,
            )}
          </section>
        ))}
      </div>
    </>
  );
}
export function PersonalFiles() {
  const { project: p, track: t, jump, show, scratchRestore } = useStudio();
  const selected = p.spots[t.now.at].doc;
  return (
    <>
      <div className="progress">
        <div>
          <h2>가져온 파일</h2>
          <strong>{p.docs.length}</strong>
        </div>
      </div>
      <div className="fileList">
        {p.docs.map((d) => {
          const list = positions(p, d);
          const n = list.filter((s) => t.now.picks[s.index]).length;
          return (
            <button
              className="doc"
              type="button"
              aria-current={d === selected ? "true" : undefined}
              key={d.path}
              onClick={() => jump((list.find((s) => !t.now.picks[s.index]) ?? list[0]).index)}
            >
              <Icon name={n === list.length ? "check" : "file"} />
              <span>{d.path}</span>
              <small>
                {n} / {list.length}
              </small>
            </button>
          );
        })}
      </div>
      <p className="privateNote">
        <Icon name="shield" />이 탭을 닫으면 가져온 개인 파일과 편집 내용이 사라집니다.
      </p>
      <div className="wrap">
        <Btn tone="pale" icon="drive" onClick={() => show("vault")}>
          작업 백업
        </Btn>
        <Btn tone="text" icon="cross" onClick={() => scratchRestore(null)}>
          모두 닫기
        </Btn>
      </div>
    </>
  );
}
export function Navigator() {
  const { project: p } = useStudio();
  return <aside className="sidebar">{p.lesson ? <Lessons /> : <PersonalFiles />}</aside>;
}
export function ListDialog() {
  const { project: p } = useStudio();
  return (
    <Dialog title={p.lesson ? "수업 목록" : "작업 파일"}>
      <div className="dialogBody coursesModal">{p.lesson ? <Lessons /> : <PersonalFiles />}</div>
    </Dialog>
  );
}
export function Heading() {
  const { project: p, spot, show, track: t, move, reset } = useStudio();
  const l = p.lesson;
  const done = completed(p, t.now);
  const target = l?.targets[spot.doc.path];
  return (
    <section className="intro">
      <div className="introLine">
        <div className="introMeta">
          <Btn id="show-list" tone="pale" icon="list" after="down" onClick={() => show("lessons")}>
            {l ? "수업 목록" : "내 파일"}
          </Btn>
          {l ? (
            <>
              <strong>연습 {pad(lessons.indexOf(l) + 1)}</strong>
              <i />
              <span>{l.unit}</span>
              <i />
              <span>
                <Icon name="clock" size={14} />
                {l.minutes}분
              </span>
            </>
          ) : (
            <strong>개인 작업</strong>
          )}
          {done && (
            <b className="success">
              <Icon name="check" size={14} />
              {l ? "통과" : "검사 완료"}
            </b>
          )}
        </div>
        <div className="row headButtons">
          <Btn
            id="undo"
            tone="text"
            icon="undo"
            label="이전 결정 되돌리기"
            disabled={!t.past.length}
            onClick={() => move(false)}
          />
          <Btn
            id="redo"
            tone="text"
            icon="redo"
            label="다시 실행"
            disabled={!t.future.length}
            onClick={() => move(true)}
          />
          <Btn id="reset" tone="text" icon="refresh" label="처음부터" onClick={reset}>
            처음부터
          </Btn>
          {l ? (
            <Btn id="git" icon="terminal" onClick={() => show("git")}>
              Git 실습
            </Btn>
          ) : (
            <Btn id="files-backup" icon="drive" onClick={() => show("vault")}>
              작업 백업
            </Btn>
          )}
        </div>
      </div>
      <h1>{l ? l.title : spot.doc.path}</h1>
      <p>{l ? l.brief : "결정을 적용한 뒤 최종 파일을 확인하세요. 원래 파일에 직접 쓰지 않습니다."}</p>
      {l && p.docs.length > 1 && (
        <>
          <div className="fileTabs" role="group" aria-label="정리할 파일">
            {p.docs.map((d) => (
              <FileJump key={d.path} name={d.path} />
            ))}
          </div>
          <p className="focusGoal">{target?.task}</p>
        </>
      )}
    </section>
  );
}
function FileJump({ name }: { name: string }) {
  const { spot, project: p, track: t, jump } = useStudio();
  const list = p.spots.filter((s) => s.doc.path === name);
  const first = list.find((s) => !t.now.picks[s.index]);
  return (
    <button
      type="button"
      aria-pressed={spot.doc.path === name}
      onClick={() => jump((first ?? list[0]).index)}
    >
      <Icon name={first ? "file" : "check"} size={15} />
      {name}
    </button>
  );
}
