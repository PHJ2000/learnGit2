"""Work with plain UTF-8 solutions. Treat every answer as text, never as code."""

from __future__ import annotations

import json
import os
import re
import stat
from functools import lru_cache
from importlib.resources import files
from pathlib import Path
from typing import Any

from .errors import Invalid, require
from .practice import Case

FORMAT = "itgi/1"
FILE_MAX = 32768
SOLUTION_MAX = 131072
Answers = dict[str, str | None]
MARKER = re.compile(r"^\ufeff?(?:(?:<{3,}|>{3,}|\|{3,})(?:[ \t].*)?|={7,})\r?$", re.MULTILINE)


@lru_cache
def catalog() -> dict[str, Case]:
    rows = json.loads(files("itgi").joinpath("cases.json").read_bytes())
    return {item["id"]: item for item in rows}


def find(key: str) -> Case:
    require(
        isinstance(key, str) and key in catalog(),
        "수업 ID를 확인하세요. list로 전체 목록을 볼 수 있습니다.",
    )
    return catalog()[key]


def load_text(data: bytes) -> str:
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise Invalid("UTF-8 텍스트 파일을 선택하세요.") from exc


def read(path: Path, limit: int) -> str:
    """Limit reads before decoding, reject links, pipes and directories."""
    st = path.lstat()
    require(
        stat.S_ISREG(st.st_mode) and not path.is_symlink(),
        "일반 파일만 열 수 있습니다. 링크와 특수 파일은 지원하지 않습니다.",
    )
    require(st.st_size <= limit, "용량을 초과한 파일입니다.")
    flags = (
        os.O_RDONLY
        | getattr(os, "O_BINARY", 0)
        | getattr(os, "O_NOFOLLOW", 0)
        | getattr(os, "O_NONBLOCK", 0)
    )
    with os.fdopen(os.open(path, flags), "rb") as stream:
        current = os.fstat(stream.fileno())
        require(
            stat.S_ISREG(current.st_mode) and os.path.samestat(st, current),
            "읽는 중 파일이 바뀌었습니다. 다시 시도하세요.",
        )
        data = stream.read(limit + 1)
    require(len(data) <= limit, "용량을 초과한 파일입니다.")
    return load_text(data)


def check_values(case: Case, answers: Any) -> Answers:
    require(
        isinstance(answers, dict) and set(answers) == set(case["targets"]),
        "과제의 충돌 경로를 정확히 한 번씩 담아 주세요.",
    )
    for value in answers.values():
        if value is None:
            continue
        require(isinstance(value, str), "파일 내용은 문자열 또는 삭제를 뜻하는 null이어야 합니다.")
        require(
            not re.search(
                r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ud800-\udfff\u202a-\u202e\u2066-\u2069]|\r(?!\n)",
                value,
            ),
            "입력에 지원하지 않는 제어 문자가 있습니다.",
        )
        require(len(value.encode("utf-8")) <= FILE_MAX, "수업 파일 하나는 32 KiB 이내여야 합니다.")
    return answers


def solution(case: Case, answers: Answers) -> dict:
    return {"format": FORMAT, "id": case["id"], "files": check_values(case, answers)}


def decode(source: str) -> tuple[Case, Answers]:
    def unique(pairs):
        result = {}
        for key, value in pairs:
            require(key not in result, "JSON에 같은 키가 여러 번 들어 있습니다.")
            result[key] = value
        return result

    try:
        raw = json.loads(source.removeprefix("\ufeff"), object_pairs_hook=unique)
    except (ValueError, RecursionError) as exc:
        raise Invalid("올바른 풀이 JSON 파일이 필요합니다.") from exc
    require(
        isinstance(raw, dict) and set(raw) == {"format", "id", "files"} and raw["format"] == FORMAT,
        "잇기 1.0의 풀이 파일을 선택하세요. 진도 백업이나 개인 파일은 열 수 없습니다.",
    )
    case = find(raw["id"])
    return case, check_values(case, raw["files"])


def example(case: Case) -> Answers:
    return {path: goal["answers"][0] for path, goal in case["targets"].items()}


def compare(actual: str | None, expected: str | None) -> str:
    if actual == expected:
        return ""
    if actual is None:
        return "남겨야 할 파일이 없습니다."
    if MARKER.search(actual):
        return "아직 충돌 표시가 남아 있습니다."
    if expected is None:
        return "경로 자체를 제거하세요. 빈 파일도 남은 것으로 처리합니다."
    if actual.replace("\r\n", "\n") == expected.replace("\r\n", "\n"):
        return "원문의 LF 또는 CRLF 줄바꿈을 유지하세요."
    if actual.rstrip("\r\n") == expected.rstrip("\r\n"):
        return "파일 끝의 줄바꿈을 확인하세요."
    one = actual.split("\n")
    other = expected.split("\n")
    number = next(
        (i for i, (a, b) in enumerate(zip(one, other, strict=False), 1) if a != b),
        min(len(one), len(other)) + 1,
    )
    return f"{number}번째 줄부터 예시와 다릅니다. 글자와 들여쓰기도 확인하세요."


def grade(case: Case, answers: Answers) -> dict:
    check_values(case, answers)
    checks = []
    for path, target in case["targets"].items():
        value = answers[path]
        ok = value in target["answers"]
        checks.append(
            {
                "path": path,
                "passed": ok,
                "message": target["why"] if ok else compare(value, target["answers"][0]),
                "goal": target["task"],
            }
        )
    return {"id": case["id"], "passed": all(check["passed"] for check in checks), "checks": checks}


def collect(case: Case, root: Path) -> Answers:
    """Look only at the exercise's expected text paths. Do not inspect .git."""
    require(
        root.is_dir() and not root.is_symlink(),
        "실습 폴더를 선택하세요. 심볼릭 링크는 지원하지 않습니다.",
    )
    values: Answers = {}
    for name in sorted(set(case["targets"]) | set(case["work"])):
        path = root / name
        for parent in Path(name).parents:
            location = root / parent
            require(
                not location.is_symlink() and not getattr(location, "is_junction", lambda: False)(),
                "링크로 연결된 실습 폴더는 열 수 없습니다.",
            )
        try:
            value = read(path, FILE_MAX)
        except FileNotFoundError:
            value = None
        if name in case["targets"]:
            values[name] = value
        else:
            require(value == case["work"][name], f"충돌하지 않은 예제 파일이 바뀌었습니다. {name}")
    require(
        any(v is not None for v in values.values()) or any(k not in values for k in case["work"]),
        "예제 파일이 없습니다. 선택한 실습 폴더를 확인하세요.",
    )
    return check_values(case, values)
