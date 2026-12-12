import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { apply, empty, encode, focus, move, place, review, transition, update } from "./core/state";
import type { Study, Track, Scratch } from "./core/state";
import { explain } from "./core/text";
import { lessonProject } from "./core/project";
import { manual } from "./core/markers";
import type { Pick } from "./core/markers";
import { vault } from "./ui/vault";
import type { Vault } from "./ui/vault";
import { Context } from "./ui/context";
import type { Studio, Modal } from "./ui/context";
import { Top, Navigator, Heading, ListDialog } from "./ui/Navigation";
import { Btn, Icon } from "./ui/ui";
import { Editor } from "./ui/Editor";
import { Welcome, ImportDialog, VaultDialog } from "./ui/Files";
import { Review, Inspect, Sections, Hint } from "./ui/Review";
import { Help, GitDialog } from "./ui/Help";

function ModalView({ modal }: { modal: Modal }) {
  switch (modal) {
    case "lessons":
      return <ListDialog />;
    case "help":
      return <Help />;
    case "import":
      return <ImportDialog />;
    case "vault":
      return <VaultDialog />;
    case "git":
      return <GitDialog />;
    case "review":
      return <Review />;
    case "index":
    case "files":
      return <Sections />;
    case "hint":
    case "example":
      return <Hint reveal={modal === "example"} />;
    case "source":
    case "stages":
    case "final":
      return <Inspect view={modal} />;
  }
}
function App({ local, subscribe }: { local: Vault; subscribe: (f: () => void) => void }) {
  const [study, setStudy] = useState(local.initial);
  const [health, setHealth] = useState(local.status);
  const [privateMode, mode] = useState(false);
  const [scratch, scratchSet] = useState<Scratch | null>(null);
  const [modal, show] = useState<Modal | null>(null);
  const [draft, select] = useState<Pick | null>(() => focus(study).now.picks[focus(study).now.at]);
  const [toast, flash] = useState({ message: "", error: false });
  const timer = useRef(0);
  const unsaved = useRef(false),
    changed = useRef(false);
  const project = privateMode && scratch ? scratch.project : lessonProject(study.active);
  const track = privateMode && scratch ? scratch.track : focus(study);
  const spot = project.spots[track.now.at];
  const old = track.now.picks[track.now.at];
  const welcome = privateMode && !scratch;
  const dirty = !welcome && (draft?.kind !== old?.kind || draft?.value !== old?.value);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      const { problem, pending } = local.status();
      if (dirty || unsaved.current || pending || (problem && changed.current)) {
        local.flush();
        e.preventDefault();
        e.returnValue = true;
      }
    };
    subscribe(() => setHealth(local.status()));
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, local, subscribe]);
  useEffect(() => {
    document.title = privateMode ? "내 파일 · 잇기" : project.lesson!.title + " · 잇기";
  }, [privateMode, project]);
  function notify(message: string, error = false) {
    window.clearTimeout(timer.current);
    flash({ message, error });
    if (message)
      timer.current = window.setTimeout(() => flash({ message: "", error: false }), error ? 5200 : 2400);
  }
  function approve() {
    return !dirty || confirm("아직 적용하지 않은 편집을 버리고 이동할까요?");
  }
  function refresh(t: Track | null, reset = false) {
    select(t ? t.now.picks[t.now.at] : null);
    notify("");
    show(null);
    if (reset) window.scrollTo(0, 0);
  }
  function store(b: Study) {
    encode(b);
    setStudy(b);
    local.store(b);
    changed.current = true;
  }
  function task(key: string) {
    if (!privateMode && key === study.active) {
      show(null);
      return;
    }
    if (!approve()) return;
    const b = update(study, key);
    store(b);
    mode(false);
    refresh(focus(b), true);
  }
  function personal() {
    if (privateMode || !approve()) return;
    mode(true);
    refresh(scratch?.track ?? null, true);
  }
  function restore(b: Study) {
    if (!approve()) return false;
    store(b);
    mode(false);
    refresh(focus(b), true);
    return true;
  }
  function scratchRestore(value: Scratch | null) {
    if (
      !approve() ||
      (scratch && !confirm("이 탭에 열린 개인 파일을 모두 닫을까요? 저장하지 않은 개인 작업은 사라집니다."))
    )
      return false;
    scratchSet(value);
    mode(true);
    refresh(value?.track ?? null, true);
    unsaved.current = false;
    return true;
  }
  function commit(t: Track, open = false, change = true) {
    try {
      if (privateMode) {
        scratchSet({ project, track: t });
        if (change) unsaved.current = true;
      } else store(update(study, study.active, t));
      refresh(t);
      if (open) show("review");
      else if (t.now.at !== track.now.at)
        requestAnimationFrame(() => {
          const node = document.querySelector(".bench");
          if (node && node.getBoundingClientRect().top < 0) node.scrollIntoView({ block: "start" });
        });
    } catch (e) {
      notify(explain(e), true);
    }
  }
  function accept() {
    if (!draft) return;
    try {
      const pick = draft.kind === "manual" ? manual(spot.part, draft.value!, spot.following) : draft;
      const updated = apply(project, track, pick);
      if (updated.now.picks.every(Boolean)) commit(review(project, updated), true);
      else commit(updated);
    } catch (e) {
      notify(explain(e), true);
    }
  }
  const context: Studio = {
    study,
    health,
    privateMode,
    scratch,
    project,
    track,
    spot,
    draft,
    dirty,
    show,
    notify,
    task,
    personal,
    restore,
    scratchRestore,
    backedUp: () => {
      unsaved.current = false;
    },
    select,
    apply: accept,
    jump: (n) => {
      if (track.now.at === n) {
        show(null);
        return;
      }
      if (approve()) commit(place(project, track, n), false, false);
    },
    move: (redo) => {
      if (approve()) commit(move(track, redo));
    },
    recheck: () => {
      if (approve()) commit(review(project, track), true, false);
    },
    clear: () => {
      if (approve()) commit(apply(project, track, null));
    },
    reset: () => {
      if (
        confirm(
          "현재 " +
            (privateMode ? "파일들의" : "수업의") +
            " 결정을 모두 초기화할까요? 이전 결정을 한 번 되돌릴 수 있습니다.",
        )
      )
        commit(transition(track, empty(project).now));
    },
  };
  return (
    <Context.Provider value={context}>
      <a href="#main" className="skip">
        편집기로 이동
      </a>
      <Top />
      <main id="main" className={welcome ? "landing" : "layout"} tabIndex={-1}>
        {welcome ? (
          <Welcome />
        ) : (
          <>
            <Navigator />
            <div className="desk">
              {!privateMode && health.problem && (
                <div role="alert" className="notice">
                  <Icon name="alert" />
                  <span>{health.problem}</span>
                  <Btn onClick={() => show("vault")}>진도 백업</Btn>
                </div>
              )}
              <Heading />
              <Editor key={(project.lesson?.id || "mine") + "-" + track.now.at} />
            </div>
          </>
        )}
      </main>
      {modal && <ModalView key={modal} modal={modal} />}
      <div className={"toast" + (toast.error ? " bad" : "")} role="status" hidden={!toast.message}>
        <Icon name={toast.error ? "alert" : "check"} />
        {toast.message}
      </div>
    </Context.Provider>
  );
}
const target = document.querySelector("#root")!;
let updateHealth = () => {};
const subscribe = (callback: () => void) => {
  updateHealth = callback;
};
vault(() => updateHealth())
  .then((local) => createRoot(target).render(<App local={local} subscribe={subscribe} />))
  .catch((e) => {
    target.textContent = explain(e);
  });
