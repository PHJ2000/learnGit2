"""Command-line companion to the Itgi offline web application."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from . import __version__
from .course import SOLUTION_MAX, catalog, collect, decode, example, find, grade, read, solution
from .errors import Invalid
from .index import compare_index
from .practice import create, pack


class Parser(argparse.ArgumentParser):
    def error(self, message: str):
        raise Invalid("명령 형식을 확인하세요. -h로 사용법을 볼 수 있습니다. " + message)


def parser():
    p = Parser(
        prog="itgi",
        description="잇기 · Git 병합 충돌 실습",
        allow_abbrev=False,
        epilog="새 파일과 새 폴더에만 씁니다. 0은 통과, 1은 과제 미완료, 2는 사용 오류입니다.",
    )
    p.add_argument("--version", action="version", version="잇기 " + __version__)
    commands = p.add_subparsers(dest="action", title="명령", required=True)

    def command(name: str, help_text: str, kind: str | None = None, write=False, required=False):
        sub = commands.add_parser(name, help=help_text, description=help_text, allow_abbrev=False)
        if kind == "id":
            sub.add_argument("id", metavar="ID", help="list에서 확인한 수업 ID")
        elif kind == "file":
            sub.add_argument("path", type=Path, metavar="풀이.json", help="실습실에서 저장한 풀이 파일")
        if write:
            sub.add_argument(
                "-o",
                "--out",
                type=Path,
                required=required,
                metavar="새경로",
                help="아직 없는 경로를 입력하세요.",
            )
        return sub

    listing = command("list", "수업과 충돌 경로 목록")
    listing.add_argument("--json", action="store_true")
    showing = command("show", "병합 전후 요구 사항과 충돌 원문 보기", "id")
    showing.add_argument("--json", action="store_true")
    command("create", "빈 실습을 새 폴더에 만들고 실제 Git 병합 중에 멈추기", "id", True, True)
    command("example", "수업의 예시 풀이 JSON 출력", "id", True)
    for cmd, help_text in [
        ("check", "지정한 폴더의 실습 텍스트만 읽고 검사"),
        ("capture", "실습 폴더의 충돌 경로를 웹용 풀이 JSON으로 내보내기"),
    ]:
        sub = command(cmd, help_text, "id", cmd == "capture")
        sub.add_argument("root", metavar="실습폴더", type=Path)
        if cmd == "check":
            sub.add_argument("--json", action="store_true")
            sub.add_argument(
                "--index-stdin",
                action="store_true",
                help="git ls-files --stage -z 출력을 표준 입력으로 받아 비교",
            )
    verify = command("verify", "풀이 JSON의 경로와 내용 검사", "file")
    verify.add_argument("--json", action="store_true")
    command("bundle", "통과한 풀이로 새 Git 번들 만들기", "file", True, True)
    return p


def write(path: Path | None, content: bytes):
    if path is None:
        sys.stdout.buffer.write(content)
        return
    flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY | getattr(os, "O_BINARY", 0)
    with os.fdopen(os.open(path, flags, 0o600), "wb") as stream:
        stream.write(content)


def output(value: object, path: Path | None = None):
    write(path, (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))


def inspect(case: dict):
    return {
        "id": case["id"],
        "title": case["title"],
        "unit": case["unit"],
        "minutes": case["minutes"],
        "style": case["style"],
        "branch": case["branch"],
        "brief": case["brief"],
        "commits": case["commits"],
        "status": case["status"],
        "work": case["work"],
        "stages": case["stages"],
        "goals": {name: target["task"] for name, target in case["targets"].items()},
    }


def run(args: argparse.Namespace) -> int:
    cmd = args.action
    if cmd == "list":
        rows = [
            {key: lesson[key] for key in ["id", "title", "unit", "minutes", "status"]}
            for lesson in catalog().values()
        ]
        if args.json:
            output(rows)
        else:
            for i, row in enumerate(rows, 1):
                print(
                    f"{i:02}  {row['id']:<11}  {row['minutes']}분  {row['title']}  ·  {', '.join(row['status'])}"
                )
        return 0
    if cmd in ("bundle", "verify"):
        case, values = decode(read(args.path, SOLUTION_MAX))
    else:
        case = find(args.id)
    if cmd == "show":
        if args.json:
            output(inspect(case))
        else:
            print(case["title"] + " · main ← " + case["branch"] + "\n" + case["brief"])
            for path, goal in inspect(case)["goals"].items():
                print("\n" + case["status"][path] + "  " + path + " · " + goal)
                print(case["work"].get(path, "(지워진 경로)"))
        return 0
    if cmd == "example":
        output(solution(case, example(case)), args.out)
        return 0
    if cmd == "create":
        state = create(case, args.out)
        print("새 폴더에 실습용 저장소를 만들었습니다. main에서 " + case["branch"] + " 병합 중입니다.")
        print(case["brief"])
        for name, value in state["status"].items():
            print(value + "  " + name)
        print("생성한 폴더에서 git status와 git ls-files -u로 확인하세요.")
        return 0
    if cmd in ("check", "capture"):
        values = collect(case, args.root)
        if cmd == "capture":
            output(solution(case, values), args.out)
            return 0
    if cmd == "bundle":
        binary, proof = pack(case, values)
        write(args.out, binary)
        output(proof)
        return 0
    report = grade(case, values)
    if cmd == "check":
        report["index"] = (
            compare_index(case, values, sys.stdin.buffer.read(65537)) if args.index_stdin else None
        )
        report["content_passed"] = report["passed"]
        if report["index"] is not None:
            report["passed"] = report["passed"] and report["index"]["passed"]
    if args.json:
        output(report)
    else:
        for row in report["checks"]:
            print(("통과" if row["passed"] else "검토") + "  " + row["path"] + " · " + row["message"])
        if cmd == "check":
            if report["index"] is not None:
                print(
                    ("통과" if report["index"]["passed"] else "검토")
                    + "  스테이지 · "
                    + report["index"]["message"]
                )
            else:
                print(
                    "작업 파일만 비교했습니다. 등록 상태는 git ls-files --stage -z 출력을 --index-stdin으로 전달해 확인하세요."
                )
    return 0 if report["passed"] else 1


def main(argv: list[str] | None = None) -> int:
    try:
        return run(parser().parse_args(argv))
    except BrokenPipeError:
        return 0
    except (Invalid, OSError, UnicodeError, ValueError) as exc:
        if isinstance(exc, FileExistsError):
            msg = "이미 있는 파일이나 폴더에는 쓰지 않습니다. 새 경로를 선택하세요."
        elif isinstance(exc, FileNotFoundError):
            msg = "파일, 상위 폴더 또는 Git을 찾지 못했습니다."
        elif isinstance(exc, PermissionError):
            msg = "파일이나 폴더 권한을 확인하세요."
        elif isinstance(exc, UnicodeError):
            msg = "입출력 인코딩을 UTF-8로 설정하세요."
        elif isinstance(exc, Invalid):
            msg = str(exc)
        else:
            msg = "경로와 파일 형식을 확인하세요."
        print("잇기 · " + msg, file=sys.stderr)
        return 2
