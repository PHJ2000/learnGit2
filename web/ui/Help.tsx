import { useStudio } from "./context";
import { Btn, Dialog, Icon } from "./ui";
import { completed } from "../core/state";

export function GitDialog() {
  const { project: p, track: t, show } = useStudio();
  const l = p.lesson!;
  const folder = "practice-" + l.id;
  const cli = "python3 Itgi-1.0.0.pyz";
  const sample = [
    cli + " create " + l.id + " -o " + folder,
    "git -C " + folder + " status",
    "git -C " + folder + " ls-files -u",
  ].join("\n");
  const after = [
    cli + " check " + l.id + " " + folder,
    "git -C " + folder + " ls-files --stage -z | " + cli + " check " + l.id + " " + folder + " --index-stdin",
    "git -C " + folder + " diff --staged",
  ].join("\n");
  return (
    <Dialog title="실제 Git으로 연습하기" wide>
      <div className="dialogBody">
        <p>
          Python 3.11 이상, Git과 잇기 CLI가 필요합니다. 아래 명령은 Bash 예시입니다. 브라우저에서 실행하지
          않습니다.
        </p>
        <div className="branchDiagram">
          <span>
            공통 조상 <code>{l.commits[0].slice(0, 7)}</code>
          </span>
          <Icon name="right" />
          <div>
            <span>
              main <code>{l.commits[1].slice(0, 7)}</code>
            </span>
            <span>
              {l.branch} <code>{l.commits[2].slice(0, 7)}</code>
            </span>
          </div>
        </div>
        <h3>1. 새 실습 폴더 만들기</h3>
        <p>
          비어 있는 별도 작업 공간에 CLI를 두고 시작하세요. 기존 경로는 사용하지 않습니다. 새 폴더는 이미 두
          브랜치가 충돌한 상태입니다.
        </p>
        <pre className="command">{sample}</pre>
        <h3>2. 실습 파일 정리와 등록</h3>
        <p>
          실습용 폴더에서 해당 파일을 편집합니다. 유지할 경로는 git add, 지울 경로는 git rm으로 정리합니다.
          접두사 git -C는 해당 폴더에서 명령을 실행합니다.
        </p>
        <ul>
          {p.docs.map((d) => (
            <li key={d.path}>
              <code>
                {d.status}　{d.path}
              </code>
              　{l.targets[d.path].task}
            </li>
          ))}
        </ul>
        <h3>3. 작업 파일과 스테이지를 각각 검사하기</h3>
        <pre className="command">{after}</pre>
        <p>결과를 직접 검토한 후에만 이 실습 폴더 안에서 병합을 마칩니다. 실습에는 연결된 원격이 없습니다.</p>
        <pre className="command">
          {"git -C " + folder + ' commit -m "수업 병합 완료"\ngit -C ' + folder + " log --graph --oneline"}
        </pre>
        <h3>웹에서 만든 풀이를 가져가려면</h3>
        <p>
          검사에 통과한 뒤 결과 창에서 풀이 JSON을 받으세요. 같은 위치에서 아래 명령으로 두 부모가 있는 Git
          번들을 생성하고 새 폴더로 복제할 수 있습니다.
        </p>
        <pre className="command">
          {cli +
            " bundle " +
            l.id +
            ".itgi.json -o " +
            l.id +
            ".bundle\ngit clone -b main " +
            l.id +
            ".bundle merged-" +
            l.id}
        </pre>
        <div className="dialogEnd">
          {completed(p, t.now) && (
            <Btn icon="download" tone="pale" onClick={() => show("review")}>
              결과 받기
            </Btn>
          )}
          <Btn tone="primary" onClick={() => show(null)}>
            실습으로
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
export function Help() {
  const { show } = useStudio();
  return (
    <Dialog title="잇기 사용법">
      <div className="dialogBody">
        <h3>먼저 한 구간 선택하기</h3>
        <p>
          현재 쪽은 병합 명령을 실행한 쪽, 합쳐 올 쪽은 다른 브랜치의 버전입니다. 공통 조상은 양쪽이 갈라지기
          전의 기준입니다.
        </p>
        <p>
          <b>이쪽 선택</b>을 누르면 아래의 최종 내용 칸에 복사됩니다. 필요하면 문장을 직접 고치세요. 두 쪽을
          이어 붙이거나 경로를 지우는 결정도 가능합니다.
        </p>
        <p>
          <b>적용</b> 또는 Ctrl / ⌘ + Enter로 확정합니다. 상단의 화살표로 최대 40개 결정을 되돌리고 다시
          적용할 수 있습니다. 되돌린 뒤 새로 적용하면 이후 기록이 사라집니다.
        </p>
        <h3>선택과 검사</h3>
        <p>
          연습은 실제 Git 병합 예시 15개로 구성했습니다. 코드 실행 없이 허용한 완성본과 들여쓰기와 줄바꿈까지
          비교합니다. 다른 유효한 구현은 통과하지 못할 수 있습니다. 예시 풀이는 힌트에서 확인하세요.
        </p>
        <p>
          내 파일 점검은 충돌 구분선이 남았는지와 적용 여부만 확인합니다. 완성본의 동작과 문법, Git 등록
          상태는 별도로 확인하세요.
        </p>
        <h3>원문과 보관함</h3>
        <p>
          개인 파일은 충돌 표시가 있는 UTF-8 텍스트만 지원합니다. 중첩된 표시와 바이너리 파일은 열 수
          없습니다. 미리보기에서 원본과 결과를 확인하고 사본으로 받으세요.
        </p>
        <p>
          실습 진도는 이 브라우저의 IndexedDB에 저장합니다. 내 파일은 자동 저장하지 않습니다. 브라우저 또는
          컴퓨터를 바꾸기 전에 보관함에서 각각의 백업을 받으세요. 백업은 암호화되지 않습니다.
        </p>
        <details>
          <summary>잇기 1.0 · 외부 구성 요소</summary>
          <pre className="command">{__NOTICES__}</pre>
        </details>
        <div className="dialogEnd">
          <Btn icon="drive" onClick={() => show("vault")}>
            보관함
          </Btn>
          <Btn tone="primary" onClick={() => show(null)}>
            돌아가기
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
