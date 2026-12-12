# 잇기 · Itgi

**병합 충돌을 풀고, 같은 문제를 실제 Git에서 확인하는 오프라인 실습실**입니다. 기존 Learn Git의 [hello.py](hello.py)를 첫 수업의 공통 조상으로 사용합니다. 15개 수업을 마치면 새 파일의 동시 추가, 삭제와 수정의 충돌, 서로 다른 이름으로 옮긴 문서까지 다루게 됩니다.

[Itgi.html](Itgi.html)을 **Download raw file**로 내려받아 브라우저에서 여세요. 회원 가입, 서버, Git 설치 없이 연습과 개인 파일 정리를 할 수 있습니다. 실제 병합을 실습할 때는 [Itgi-1.0.0.pyz](Itgi-1.0.0.pyz)도 저장하세요.

![현재 쪽과 합쳐 올 쪽을 비교하고 공통 원문 사이에 최종 한 줄을 채운 화면](docs/lesson.png)

## 첫 수업

1. **인사말 고르기**에서 공통 조상의 `world`가 두 브랜치에서 각각 어떻게 바뀌었는지 읽습니다.
2. `hello Git`을 출력하려면 **현재 쪽 → 이쪽 선택**을 누릅니다. 아래의 편집 칸에는 선택한 줄만 들어옵니다. 회색으로 보이는 앞뒤 줄은 유지됩니다.
3. **미리보기**에서 파일 전체를 확인하고 **적용하고 검사**를 누릅니다. 입력 칸에서 Ctrl 또는 ⌘와 Enter를 함께 눌러도 됩니다.
4. 첫 답을 바꿔 보세요. 실수한 곳으로 돌아가거나 최대 40번까지 결정을 되돌릴 수 있습니다. 막히면 힌트와 예시 풀이를 여세요.
5. 검사 결과에서 **풀이 JSON**이나 ZIP을 받습니다. ZIP의 `exercise/`에는 자동 병합된 파일까지 들어갑니다. `decisions.json`에는 경로별 선택이 담깁니다. 보관함에서는 전체 진도를 백업하거나 A4 진도표를 받을 수 있습니다.

| 수업 | 연습할 결정 |
|---|---|
| 01–03 | 한쪽 채택, 두 쪽 잇기, 순서 바꾸기 |
| 04–07 | 여러 구간을 따로 선택, 직접 편집, 동시에 추가된 파일, JSON 합치기 |
| 08–12 | 빈 내용과 삭제 구분, 삭제와 수정, 이름 변경과 이동 |
| 13–15 | `.gitignore` 순서, CRLF 보존, 세 파일 릴리스 |

수업은 허용한 완성본과 파일별로 대조합니다. 코드 실행 없이 들여쓰기, 마지막 줄바꿈, 삭제 여부까지 검사하므로 다른 유효한 풀이도 조건에 따라 통과하지 못할 수 있습니다. 기준 답안과 검사는 프로그램에 들어 있습니다. 자기 점검에 적합합니다.

## 내 충돌 파일 정리

![두 문서에서 세 충돌을 확인하며 시간과 안건을 정하는 개인 작업](docs/files.png)

**내 파일 → 예제 파일 2개로 시작**을 눌러 [회의](examples/meeting.txt)와 [설정](examples/config.txt)을 먼저 정리해 보세요. 여러 파일을 끌어 놓거나 원문을 붙여넣어도 됩니다.

- 파일마다 충돌 표시가 있어야 합니다. 줄 첫머리의 `merge`, `diff3`, `zdiff3` 표시를 읽습니다. 같은 구간의 구분선 길이는 3~64자로 같아야 합니다. 중첩, 손상된 표식, 바이너리, 표시가 없는 삭제·이동 충돌은 받지 않습니다. 구분선처럼 생긴 일반 텍스트도 충돌로 판단할 수 있습니다.
- UTF-8 파일 하나에 256 KiB와 5,000줄, 한 작업에 6개와 총 768 KiB 및 80구간까지 지원합니다. 이름은 한 폴더 안에서 구별되는 100자·172바이트 이내로 정하세요. 제어 문자, 경로, 일부 예약어와 비밀키 확장자는 거절합니다.
- 파일로 열면 시작 BOM과 구간 밖의 혼합 줄바꿈을 보존합니다. 직접 편집한 부분은 시작 표식 줄의 LF 또는 CRLF를 따르며 뒤에 원문이 있으면 줄을 구분합니다. 붙여넣기는 지정한 줄바꿈으로 통일합니다.
- **적용**을 누르기 전까지는 초안입니다. 모든 구간을 결정하면 표시가 남았는지 확인합니다. 결과를 검토한 뒤 사본을 받으세요. `files/resolved-…txt`와 원래 경로의 관계는 ZIP의 `decisions.json`에 있습니다. 같은 이름이 생기면 번호를 붙입니다. 결과 파일의 문법, 실행, 실제 Git 등록 상태는 별도로 확인하세요.

### 저장과 복구

실습 진도는 브라우저의 IndexedDB에 저장합니다. 다른 탭이 먼저 저장하면 덮어쓰기를 멈춥니다. 이 탭에서 먼저 진도 백업을 받은 뒤 새로고침하고, 보관함에서 백업을 열어 필요한 수업만 선택해 복원하세요. 로컬 파일의 저장 범위와 보존 기간은 브라우저 설정에 따라 다릅니다.

**개인 작업은 열린 탭의 메모리에서 처리합니다.** 내 파일의 내용은 진도, 인쇄용 기록에 들어가지 않습니다. 계속 작업하려면 **보관함 → 개인 작업 백업**을 직접 받으세요. 진도와 개인 백업은 적용된 결정까지 포함하며 되돌리기 내역과 미적용 초안은 제외합니다. 개인 작업 백업은 파일 이름과 원문 전체를 포함합니다. 백업과 다운로드는 평문입니다. 공용 기기에서는 개인 작업을 피하고 키와 민감한 정보를 넣지 마세요.

| 형식 | 담기는 내용 | 불러오기 |
|---|---|---|
| `itgi/study-1` | 연습 수업별 결정과 현재 위치 | 보관함에서 수업 하나 또는 전체, 1.5 MiB까지 |
| `itgi/files-1` | 개인 작업 원문과 결정 | 보관함에서 개인 작업 교체, 4 MiB까지 |
| `itgi/1` | 수업 ID와 충돌 파일별 최종 문자열 또는 삭제를 뜻하는 `null` | 보관함에서 검사 후 통과한 풀이 적용, CLI 연동, 128 KiB까지 |

## 실제 Git으로 연습하기

[Python 3.11 이상](https://www.python.org/)과 시스템 Git을 사용합니다. 별도 Python 패키지는 필요 없습니다. 아래는 Bash에서 실행하는 예입니다. 새 연습 디렉터리에 CLI를 두고 시작하세요. `create`는 지정한 **새 폴더**에서 원격 없이 두 브랜치를 만들어 충돌 상태에 멈춥니다. `-o` 출력 경로가 이미 있으면 쓰지 않습니다.

```bash
python3 Itgi-1.0.0.pyz list
python3 Itgi-1.0.0.pyz show welcome
python3 Itgi-1.0.0.pyz create welcome -o practice-welcome
git -C practice-welcome status
git -C practice-welcome ls-files -u
git -C practice-welcome show :1:hello.py
git -C practice-welcome show :2:hello.py
git -C practice-welcome show :3:hello.py
```

공통 조상은 1번, 현재 쪽은 2번, 합쳐 올 쪽은 3번입니다. [상태 코드](https://git-scm.com/docs/git-status)와 [인덱스 단계](https://git-scm.com/docs/gitrevisions)를 함께 읽으세요. 경로에 따라 일부 단계만 있을 수 있습니다.

| 표시 | 이 경로에 남은 단계 | 뜻 |
|---|---|---|
| UU | 1, 2, 3 | 양쪽 수정 |
| AA | 2, 3 | 양쪽 추가 |
| DU, UD | 1, 3 또는 1, 2 | 한쪽 삭제와 다른 쪽 변경 |
| DD, AU, UA | 1 또는 2 또는 3 | 양쪽 삭제, 현재 쪽 추가, 합쳐 올 쪽 추가 |

`practice-welcome/hello.py`에서 표시를 포함한 충돌 부분을 `    message = "Git"` 한 줄로 정리하세요. 들여쓰기 네 칸과 기존 파일 끝 상태를 유지합니다. 편집한 파일과 등록한 내용을 차례로 확인합니다.

```bash
python3 Itgi-1.0.0.pyz check welcome practice-welcome
git -C practice-welcome add -- hello.py
git -C practice-welcome ls-files --stage -z |
  python3 Itgi-1.0.0.pyz check welcome practice-welcome --index-stdin
git -C practice-welcome diff --staged
python3 Itgi-1.0.0.pyz capture welcome practice-welcome -o my-answer.json
python3 Itgi-1.0.0.pyz verify my-answer.json --json
```

`check`와 `capture`는 실습에서 지정한 경로만 읽습니다. 다른 파일이나 기존 저장소에서 Git을 실행하지 않습니다. 지정한 일반 텍스트는 파일당 32 KiB 이내여야 합니다. 연습 폴더에서만 사용하세요. `rescue`처럼 작업 파일이 이미 정답과 같아도 Git은 충돌 상태일 수 있습니다. `--index-stdin`은 [git ls-files](https://git-scm.com/docs/git-ls-files)의 출력을 받아 미해결 경로와 등록한 파일 전체의 이름·모드·Git SHA-1 객체 ID를 확인합니다. 스테이지 목록은 최대 64 KiB입니다.

검토를 마친 경우에만 연습 폴더에서 `git -C practice-welcome commit -m "인사말 병합"`으로 마무리합니다. 이후에 `git -C practice-welcome log --graph --oneline`으로 두 부모를 확인하세요. 사용 중인 Git 설정과 편집기의 줄바꿈 정책에 주의하세요.

### 웹과 터미널 사이에서 이어 하기

`capture`로 저장한 JSON은 웹의 보관함에서 열 수 있습니다. 반대로 웹에서 통과한 풀이 JSON을 받아 아래 예시의 `welcome.itgi.json`으로 사용해도 됩니다. `example`은 같은 형식의 모범 답안을 새 파일로 내보냅니다.

```bash
python3 Itgi-1.0.0.pyz example welcome -o welcome.itgi.json
python3 Itgi-1.0.0.pyz bundle welcome.itgi.json -o welcome.bundle
git clone -b main welcome.bundle merged-welcome
git -C merged-welcome fsck --full --strict
git -C merged-welcome log --graph --oneline
```

`bundle`은 통과한 답안에 한해 임시 폴더에서 수업을 처음부터 재현합니다. 완성 파일, 병합의 두 부모와 객체를 확인하고 [Git 번들](https://git-scm.com/docs/git-bundle)과 커밋 ID를 출력합니다. 입력한 텍스트를 실행하지 않습니다. CLI는 성공 0, 과제 검토 필요 1, 입력·환경 오류 2를 반환합니다. `list`, `show`, `check`, `verify`에 `--json`을 쓸 수 있습니다.

## 개발과 재현

Node.js 22.13 이상, npm, Python 3.11 이상과 Git을 준비하세요. Git 2.53.0의 `ort` 병합 결과로 검증했습니다. 버전별 병합 결과나 줄바꿈 설정의 차이가 있으면 `--check`가 알려 줍니다.

```bash
npm ci
python3 -m tools.generate --check
npm test
npm run package
```

- `tools/lessons.py`에 수업을 정의합니다. `npm run cases`는 매번 독립된 저장소에서 [병합](https://git-scm.com/docs/git-merge)을 재현해 `itgi/cases.json`을 만듭니다. 기존 `hello.py`는 첫 수업과 공유합니다.
- `npm run build`는 React·TypeScript 웹과 Python zipapp을 만듭니다. `npm test`는 소스와 산출물의 일치, [git merge-file](https://git-scm.com/docs/git-merge-file) 대조, 스테이지 및 번들 복제, 백업 복원과 단위 테스트를 실행합니다. `ITGI_VARIANTS=50 npm test`로 Git 대조를 1,500개 파일까지 늘릴 수 있습니다.
- `npm run package`는 검사 후 `dist/Itgi-1.0.0.zip`을 만듭니다. 웹, CLI, 사용 설명서, 답안 15개, 연습 파일, 고지와 `SHA256SUMS.txt`가 들어갑니다. 압축을 푼 `Itgi` 폴더에서 `sha256sum -c SHA256SUMS.txt`로 확인할 수 있습니다.
- 브라우저 검사는 개발용입니다. `npx playwright install chromium firefox webkit`으로 준비하고 `AXE=yes npm run browser`, `ENGINE=firefox npm run browser`, `ENGINE=webkit npm run browser`로 실행하세요. `WIDTHS=1376,390`으로 검사 너비를 좁힐 수 있습니다.

저장소의 원래 [LICENSE](LICENSE)는 Apache License 2.0입니다. 이전 설명의 MIT 표기를 기존 파일에 맞췄습니다. React, fflate, Pretendard 등의 고지는 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)와 웹 사용법에 있습니다.
