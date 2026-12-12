"""Compare an optional git ls-files snapshot, without opening a repository."""

from __future__ import annotations

import re
from hashlib import sha1

from .course import Answers, check_values
from .errors import require
from .practice import Case


def blob_id(text: str) -> str:
    data = text.encode("utf-8")
    return sha1(b"blob " + str(len(data)).encode() + b"\0" + data, usedforsecurity=False).hexdigest()


def compare_index(case: Case, answers: Answers, raw: bytes) -> dict:
    check_values(case, answers)
    require(
        0 < len(raw) <= 65536 and raw.endswith(b"\0"),
        "git ls-files --stage -z 출력을 표준 입력으로 전달하세요.",
    )
    indexed: dict[str, str] = {}
    seen: set[tuple[str, bytes]] = set()
    unresolved = False
    for line in raw[:-1].split(b"\0"):
        match = re.fullmatch(rb"([0-7]{6}) ([0-9a-f]{40}) ([0-3])\t([^\0]+)", line)
        require(match, "Git SHA-1 스테이지 목록의 형식이 다릅니다.")
        mode, oid, slot, path = match.groups()
        key = path.decode("utf-8")
        require((key, slot) not in seen, "중복된 Git 스테이지 항목입니다.")
        seen.add((key, slot))
        if slot != b"0":
            unresolved = True
        else:
            indexed[key] = oid.decode() if mode == b"100644" else "-"
    expected = {
        name: blob_id(body) for name, body in {**case["work"], **answers}.items() if body is not None
    }
    if unresolved:
        return {
            "passed": False,
            "message": "해결 전인 경로가 있습니다. 필요한 파일을 git add 또는 git rm으로 정리하세요.",
        }
    if indexed.keys() != expected.keys():
        return {
            "passed": False,
            "message": "등록된 파일 목록이 실습 결과와 다릅니다. git status로 경로를 확인하세요.",
        }
    for name, oid in expected.items():
        if indexed[name] != oid:
            return {
                "passed": False,
                "message": f"{name}의 작업 파일과 등록된 내용 또는 모드가 다릅니다.",
            }
    return {"passed": True, "message": "전달된 스테이지의 모든 경로와 파일이 현재 풀이와 일치합니다."}
