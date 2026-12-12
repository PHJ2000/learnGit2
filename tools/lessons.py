"""Authoring data. Each scenario is built from three complete Git trees."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Target:
    task: str
    hint: str
    why: str
    answers: tuple[str | None, ...]


@dataclass(frozen=True)
class Lesson:
    id: str
    title: str
    unit: str
    minutes: int
    brief: str
    branch: str
    main_change: str
    other_change: str
    base: dict[str, str]
    main: dict[str, str]
    other: dict[str, str]
    targets: dict[str, Target]
    style: str = "diff3"


def target(task, hint, why, *accepted):
    return Target(task, hint, why, accepted)


def lines(*parts: str):
    return "\n".join(parts) + "\n"


def lessons() -> list[Lesson]:
    out: list[Lesson] = []
    add = out.append
    p, r = "hello.py", "README.md"
    original = (Path(__file__).resolve().parents[1] / p).read_text(encoding="utf-8")
    assert original.count('"world"') == 1
    welcome = {p: original}
    first = original.replace('"world"', '"Git"')
    second = original.replace('"world"', '"team"')
    add(
        Lesson(
            "welcome",
            "인사말 고르기",
            "한 구간",
            2,
            "입문 수업의 첫 실행 화면입니다. 예제의 출력이 hello Git이 되도록 메시지를 고르세요.",
            "team",
            "수업에서 쓰는 이름으로 변경",
            "팀원에게 건네는 인사로 변경",
            welcome,
            {p: first},
            {p: second},
            {
                p: target(
                    "hello Git이 출력되게 하세요.",
                    "출력 함수가 hello 뒤에 message를 붙입니다. Git의 대소문자도 확인하세요.",
                    "현재 쪽의 한 줄을 선택하면 공통 출력 코드를 그대로 두고 인사말만 바꿀 수 있습니다.",
                    first,
                    first.replace('"Git"', "'Git'"),
                )
            },
        )
    )
    base = lines("# Learn Git", "", "## 순서", "- 설치 확인", "", "준비가 끝나면 터미널을 엽니다.")
    a = base.replace("- 설치 확인", "- 저장소 만들기")
    b = base.replace("- 설치 확인", "- 첫 커밋 남기기")
    both = a.replace("- 저장소 만들기", "- 저장소 만들기\n- 첫 커밋 남기기")
    add(
        Lesson(
            "order",
            "두 단계를 순서대로",
            "한 구간",
            2,
            "두 사람이 서로 다른 실습 순서를 적었습니다. 새 저장소를 만든 뒤 첫 커밋을 남기는 순서로 두 항목을 모두 살리세요.",
            "first-commit",
            "새 저장소 안내 추가",
            "첫 기록 안내 추가",
            {r: base},
            {r: a},
            {r: b},
            {
                r: target(
                    "목록에 두 항목을 남기세요.",
                    "현재 쪽 다음에 합쳐 올 쪽을 둡니다. 각 항목은 한 줄을 차지합니다.",
                    "같은 줄을 대체하는 두 편집이 모두 필요할 수 있습니다. 제목과 아래의 안내는 한 번씩만 남깁니다.",
                    both,
                )
            },
            "merge",
        )
    )
    base = lines(
        "class Note:",
        "    def title(self):",
        '        return "제목 없음"',
        "",
        "    def text(self):",
        '        return ""',
    )
    a = base.replace("제목 없음", "임시 제목")
    b = base.replace("제목 없음", "새 노트")
    add(
        Lesson(
            "channel",
            "기능 브랜치 채택하기",
            "한 구간",
            2,
            "다른 화면의 기본값은 이미 새 노트로 정했습니다. 이 코드에도 같은 표현을 반영하세요.",
            "new-note",
            "임시 제목 추가",
            "새 노트 문구 통일",
            {"note.py": base},
            {"note.py": a},
            {"note.py": b},
            {
                "note.py": target(
                    "기본 제목을 새 노트로 바꾸세요.",
                    "합쳐 올 쪽의 return 줄을 확인하세요. 앞의 공백을 유지합니다.",
                    "main에 있다는 이유로 언제나 현재 쪽을 택하지는 않습니다. 기능이 요구하는 값을 기준으로 고릅니다.",
                    b,
                    b.replace('"새 노트"', "'새 노트'"),
                )
            },
            "zdiff3",
        )
    )
    f = "settings.toml"
    base = lines(
        "[screen]",
        'theme = "system"',
        'language = "ko"',
        "",
        "[sync]",
        "enabled = true",
        "period = 30",
        'unit = "min"',
    )
    a = base.replace('"system"', '"dark"').replace("30", "5")
    b = base.replace('"system"', '"light"').replace("30", "15")
    final = a.replace("period = 5", "period = 15")
    add(
        Lesson(
            "settings",
            "설정 두 곳 나눠 고르기",
            "여러 줄",
            3,
            "야간 화면을 유지하되 동기화 간격은 운영팀이 정한 15분으로 맞춥니다. 두 구간에서 서로 다른 쪽을 선택하세요.",
            "sync",
            "어두운 화면과 짧은 간격",
            "밝은 화면과 표준 간격",
            {f: base},
            {f: a},
            {f: b},
            {
                f: target(
                    "테마는 dark, 동기화는 15분입니다.",
                    "첫 구간은 현재 쪽, 다음 구간은 합쳐 올 쪽의 값을 사용합니다.",
                    "한 파일의 구간마다 필요한 변경이 다릅니다. 같은 설정 키를 두 번 쓰면 설정 로더가 거절할 수 있습니다.",
                    final,
                )
            },
        )
    )
    before = lines(
        "def greet(name):", '    return "hello {}".format(name)', "", "", 'print(greet("Git"))'
    )
    a = before.replace("hello", "안녕,")
    b = before.replace('"hello {}".format(name)', 'f"Hello, {name}!"')
    final = before.replace('"hello {}".format(name)', 'f"안녕, {name}!"')
    add(
        Lesson(
            "greet",
            "한 줄로 새로 쓰기",
            "여러 줄",
            4,
            "번역과 문법 개선을 한 줄로 합쳐야 합니다. 매개변수 name을 쓰는 f 문자열로 안녕, Git!을 만들어요.",
            "modernize",
            "한국어 인사로 번역",
            "f 문자열과 느낌표 도입",
            {p: before},
            {p: a},
            {p: b},
            {
                p: target(
                    "f 문자열과 한국어 인사를 함께 살리세요.",
                    "합쳐 올 쪽을 넣고 Hello를 안녕으로 바꿔 보세요. name을 중괄호 사이에 둡니다.",
                    "양쪽 코드를 그대로 이어 붙이면 먼저 실행된 return 뒤의 코드는 실행되지 않습니다. 문맥을 이해하고 한 문장으로 합칩니다.",
                    final,
                    final.replace('"안녕, {name}!"', "'안녕, {name}!'"),
                )
            },
        )
    )
    f = "theme.css"
    intro = lines("# Sketchbook", "", "공통 색상은 theme.css에 둡니다.")
    a = lines(".note { color: #1c403b; }")
    b = lines(".link { color: #007467; }")
    add(
        Lesson(
            "styles",
            "각자 만든 같은 이름의 파일",
            "여러 줄",
            3,
            "두 사람이 새로 만든 theme.css에 서로 다른 클래스가 있습니다. 링크와 본문 규칙을 모두 이어 붙이세요.",
            "link",
            "본문 색상 추가",
            "링크 색상 추가",
            {r: intro},
            {r: intro, f: a},
            {r: intro, f: b},
            {
                f: target(
                    "두 클래스의 규칙을 한 번씩 모두 남기세요.",
                    "둘 다 새 파일이므로 공통 조상 파일이 없습니다. 두 선언은 순서에 상관없이 쓸 수 있습니다.",
                    "AA는 양쪽에서 파일을 추가했다는 상태입니다. 공통 원문이 없어도 양쪽의 차이는 검토해야 합니다.",
                    a + b,
                    b + a,
                    a + "\n" + b,
                    b + "\n" + a,
                )
            },
        )
    )
    f = "options.json"
    before = lines("{", '  "port": 4000,', '  "preview": false', "}")
    a = before.replace("4000", "4100")
    b = before.replace("false", "true")
    final = a.replace("false", "true")
    add(
        Lesson(
            "options",
            "JSON 속성 두 개 합치기",
            "여러 줄",
            4,
            "미리보기 환경에서 포트는 4100, preview는 true로 고정합니다. 기존의 두 칸 들여쓰기와 속성 순서를 유지하세요.",
            "preview",
            "포트 충돌 회피",
            "미리보기 켜기",
            {f: before},
            {f: a},
            {f: b},
            {
                f: target(
                    "두 속성을 중복 없이 반영하세요.",
                    "현재 쪽에서 시작해 false를 true로 고치세요. 첫 속성 뒤의 쉼표는 유지합니다.",
                    "서로 다른 줄을 바꿔도 편집한 줄이 붙어 있으면 한 충돌이 될 수 있습니다. 두 덩어리를 붙이는 대신 각 키에 필요한 값을 합칩니다.",
                    final,
                )
            },
            "zdiff3",
        )
    )
    f = "report.txt"
    base = lines("주간 회의", "참석 3명", "임시 메모", "작업 5건", "다음 주 계획")
    a = base.replace("임시 메모\n", "")
    b = base.replace("임시 메모", "내부 검토 중")
    add(
        Lesson(
            "prune",
            "빈 쪽을 선택하기",
            "경로와 삭제",
            2,
            "공유본에는 내부 검토 문구도 임시 메모도 없어야 합니다. 파일과 다른 네 줄은 유지하세요.",
            "review",
            "내부 문구 제거",
            "검토 상태 표시",
            {f: base},
            {f: a},
            {f: b},
            {
                f: target(
                    "메모 한 줄만 빼세요.",
                    "비어 있는 현재 쪽을 선택합니다. 빈 줄을 새로 넣지 마세요.",
                    "충돌의 한쪽에 아무 내용이 없다면 삭제 자체가 변경 사항입니다. 한 구간을 비워도 파일의 다른 내용은 그대로 남습니다.",
                    a,
                )
            },
        )
    )
    old = "draft.md"
    archive = "history.md"
    base = lines("# 초안", "실습을 준비합니다.")
    moved = lines(
        "# 이전 기록",
        "",
        "입문 실습 안내를 이곳에 모았습니다.",
        "설치 안내와 연습 기록을 함께 보관합니다.",
    )
    retained = lines("# 문서 목록", "", "새 글은 별도 파일로 만듭니다.")
    add(
        Lesson(
            "archive",
            "이전한 초안 정리하기",
            "경로와 삭제",
            3,
            "history.md로 자료를 이미 옮겼습니다. 상대가 없앤 초안 파일을 다시 만들지 말고 이전한 문서만 남기세요.",
            "archive",
            "초안 메시지 수정",
            "보관 문서 작성과 초안 제거",
            {r: retained, old: base},
            {r: retained, old: base + "추가 검토\n"},
            {r: retained, archive: moved},
            {
                old: target(
                    "draft.md 경로를 삭제하세요.",
                    "빈 문자열은 빈 파일로 남습니다. 파일 삭제를 선택하세요.",
                    "UD는 현재 쪽이 수정하고 반대쪽이 지운 경로입니다. 작업 트리에 파일이 보이더라도 남길지 지울지는 직접 결정합니다.",
                    None,
                )
            },
        )
    )
    old = "CHANGELOG.md"
    base = lines("# 변경 이력", "- 첫 예제")
    b = base + "- 병합 연습 추가\n"
    add(
        Lesson(
            "rescue",
            "삭제된 변경 이력 복구하기",
            "경로와 삭제",
            3,
            "출시 노트가 필요합니다. main에서 실수로 지운 문서를 복구하면서 동료의 추가 기록까지 유지하세요.",
            "notes",
            "불필요한 문서 정리",
            "출시 노트 업데이트",
            {r: retained, old: base},
            {r: retained},
            {r: retained, old: b},
            {
                old: target(
                    "동료가 추가한 두 번째 기록까지 살리세요.",
                    "내용이 남은 합쳐 올 쪽을 선택하세요.",
                    "DU는 현재 쪽에서 지운 파일을 상대가 고쳤다는 표시입니다. 같은 이름을 다시 등록하면 남겨 둔 쪽의 내용을 채택할 수 있습니다.",
                    b,
                )
            },
        )
    )
    old = "guide.md"
    left = "start.md"
    right = "manual.md"
    data = lines("# 시작하기", "", "예제 폴더를 엽니다.", "hello.py를 실행합니다.", "출력을 확인합니다.")
    add(
        Lesson(
            "rename",
            "이름이 엇갈린 문서",
            "경로와 삭제",
            5,
            "guide.md를 서로 다른 이름으로 옮겼습니다. 최종 이름은 manual.md입니다. 원래 경로와 start.md는 남기지 마세요.",
            "manual",
            "start.md로 이동",
            "manual.md로 이동",
            {old: data},
            {left: data},
            {right: data},
            {
                old: target(
                    "이전 이름을 정리하세요.",
                    "양쪽에서 모두 옮겼습니다. 원래 경로를 삭제 상태로 확정합니다.",
                    "DD 경로에는 공통 조상만 남습니다. 다른 경로의 작업도 함께 정리해야 이름 변경이 끝납니다.",
                    None,
                ),
                left: target(
                    "start.md 복사본을 없애세요.",
                    "이 파일은 현재 쪽의 추가 경로입니다. 정한 이름과 다릅니다.",
                    "AU 경로를 남기면 이전한 문서가 두 곳에 남을 수 있습니다.",
                    None,
                ),
                right: target(
                    "manual.md에 안내문을 유지하세요.",
                    "합쳐 온 경로의 내용을 그대로 남깁니다.",
                    "UA 경로에만 같은 내용이 필요합니다. 최종 파일 목록을 기준으로 세 가지 결정을 검토하세요.",
                    data,
                ),
            },
        )
    )
    old = "manual.txt"
    new = "docs/manual.txt"
    base = lines(
        "Git 안내",
        "작업 폴더를 엽니다.",
        "브랜치를 확인합니다.",
        "git branch",
        "현재 상태를 읽습니다.",
        "git status",
        "선택한 파일을 등록합니다.",
        "git add hello.py",
        "변경을 검토합니다.",
        "git diff --staged",
    )
    a = base.replace("git status", "git status --short")
    b = base.replace("git status", "git status --branch")
    final = base.replace("git status", "git status --short --branch")
    add(
        Lesson(
            "moved",
            "옮긴 파일에서 이어 쓰기",
            "경로와 삭제",
            4,
            "main에서 docs로 문서를 옮겼습니다. 이동한 문서에서 상태를 짧게 보면서 브랜치도 출력하게 하세요.",
            "branch-info",
            "문서 이동 및 요약 옵션",
            "브랜치 옵션 안내",
            {old: base},
            {new: a},
            {old: b},
            {
                new: target(
                    "status 한 줄에 두 옵션을 합치세요.",
                    "--short와 --branch를 같은 줄에 씁니다. 짧은 결합 옵션 -sb도 됩니다.",
                    "내용의 유사성을 바탕으로 Git이 이동을 인식해도 같은 부분에 남은 편집은 여전히 충돌할 수 있습니다.",
                    final,
                    final.replace("--short --branch", "--branch --short"),
                    final.replace("--short --branch", "-sb"),
                )
            },
        )
    )
    f = ".gitignore"
    base = lines("# 실행 기록", "*.tmp", "", "# 빌드", "dist/")
    a = base.replace("*.tmp", "*.tmp\n*.log")
    b = base.replace("*.tmp", "*.log\n!example.log")
    final = base.replace("*.tmp", "*.tmp\n*.log\n!example.log")
    add(
        Lesson(
            "ignore",
            "예외 규칙의 위치",
            "마무리 과제",
            4,
            "임시 파일과 일반 로그는 계속 제외하고 example.log만 예제로 남깁니다. 중복 없이 범위가 넓은 로그 규칙 뒤에 예외를 두세요.",
            "sample-log",
            "일반 로그 제외",
            "샘플 로그 허용",
            {f: base},
            {f: a},
            {f: b},
            {
                f: target(
                    "*.tmp, *.log, !example.log를 이 순서로 넣으세요.",
                    "양쪽을 합쳐 중복된 *.log를 정리합니다. 편집 구간 위에 공통 줄로 남은 규칙도 확인하세요.",
                    "여기서는 뒤에 온 일치 패턴이 우선하므로 예외를 일반 규칙 뒤에 두어야 합니다. 이미 추적 중인 파일은 별도로 검토합니다.",
                    final,
                )
            },
            "zdiff3",
        )
    )
    f = "schedule.csv"
    base = "day,topic,count\r\nMon,Git,10\r\nTue,CLI,12\r\n"
    a = base.replace("Git,10", "Git,15")
    b = base.replace("Git,10", "Merge,10")
    final = base.replace("Git,10", "Merge,15")
    add(
        Lesson(
            "calendar",
            "줄바꿈을 유지하는 표",
            "마무리 과제",
            3,
            "월요일 주제는 Merge, 수강 인원은 15명입니다. CSV 열 개수와 원본 CRLF 줄바꿈을 유지하세요.",
            "topics",
            "인원 수정",
            "주제 수정",
            {f: base},
            {f: a},
            {f: b},
            {
                f: target(
                    "월요일 행 하나만 Mon,Merge,15로 만드세요.",
                    "합쳐 올 쪽의 숫자만 15로 바꾸고 마지막 줄바꿈도 유지하세요.",
                    "텍스트의 내용과 줄바꿈이 모두 파일의 일부입니다. 사용하지 않은 행까지 달라지지 않았는지 확인합니다.",
                    final,
                )
            },
        )
    )
    p1 = "intro.py"
    p2 = "NOTES.md"
    p3 = "draft.txt"
    s = lines("def intro():", '    return "1.0"', "", "", "print(intro())")
    n = lines(
        "# Learn Git", "", "버전 1.0", "기능 목록", "- 시작하기", "", "추가 내용은 다음 달에 공개합니다."
    )
    n1 = n.replace("1.0", "1.1").replace("다음 달", "이번 달")
    n2 = n.replace("1.0", "2.0").replace("다음 달", "다음 주")
    final = n.replace("1.0", "2.0").replace("다음 달", "이번 달")
    add(
        Lesson(
            "release",
            "세 파일로 릴리스 마치기",
            "마무리 과제",
            6,
            "신규 버전은 2.0입니다. 코드와 노트의 번호를 맞추고 발표 일정은 이번 달로 유지하세요. 폐기한 초안은 정리합니다.",
            "v2",
            "소규모 업데이트와 공지 일정",
            "2.0 공개와 초안 삭제",
            {p1: s, p2: n, p3: "보류\n"},
            {p1: s.replace("1.0", "1.1"), p2: n1, p3: "확인 중\n"},
            {p1: s.replace("1.0", "2.0"), p2: n2, "LICENSE.txt": "수업용 예제입니다.\n"},
            {
                p1: target(
                    "코드에서 2.0을 반환하세요.",
                    "기능 브랜치의 버전이 맞습니다.",
                    "출력되는 버전과 문서의 버전을 함께 검토합니다.",
                    s.replace("1.0", "2.0"),
                ),
                p2: target(
                    "버전은 2.0, 일정은 이번 달입니다.",
                    "앞 구간은 합쳐 올 쪽, 뒤 구간은 현재 쪽을 사용합니다.",
                    "같은 파일에서도 각 구간의 결정 기준은 별도입니다.",
                    final,
                ),
                p3: target(
                    "draft.txt를 지우세요.",
                    "초안 내용 전체가 폐기됐습니다.",
                    "새 버전에서 더 이상 사용하지 않는 경로라면 삭제 결정을 적용하고 최종 트리도 확인합니다.",
                    None,
                ),
            },
        )
    )
    return out
