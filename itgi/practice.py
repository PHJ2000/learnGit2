"""Build an isolated local Git exercise using only the packaged case definition.

Never run Git inside an existing repository or pass an uploaded path to Git.
The disposable checkouts have no remotes. All commands use a fixed argument
list and a new environment, without inheriting git config, hooks or credentials.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from collections.abc import Mapping
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

from .errors import Invalid, require

Tree = dict[str, str]
Case = dict[str, Any]
STAMPS = ["1704067200", "1704067260", "1704067320", "1704067380"]


def program() -> str:
    exe = shutil.which("git")
    require(exe, "Git 실행 파일이 필요합니다. Git을 설치하고 새 터미널에서 다시 시도하세요.")
    return str(Path(exe).resolve())


def git(cwd: Path, *args: str, slot: int = 0, expected: int = 0) -> str:
    name = "Itgi Team" if slot == 2 else "Itgi Lab"
    email = "team@example.invalid" if slot == 2 else "learner@example.invalid"
    stamp = STAMPS[slot] + " +0000"
    env = {k: os.environ[k] for k in ("PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP") if k in os.environ}
    env.update(
        {
            "HOME": str(cwd),
            "XDG_CONFIG_HOME": str(cwd / ".git" / "empty-settings"),
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_ATTR_NOSYSTEM": "1",
            "GIT_CEILING_DIRECTORIES": str(cwd.parent),
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_ALLOW_PROTOCOL": "file",
            "GIT_MERGE_AUTOEDIT": "no",
            "GIT_AUTHOR_NAME": name,
            "GIT_COMMITTER_NAME": name,
            "GIT_AUTHOR_EMAIL": email,
            "GIT_COMMITTER_EMAIL": email,
            "GIT_AUTHOR_DATE": stamp,
            "GIT_COMMITTER_DATE": stamp,
            "LC_ALL": "C",
            "LANG": "C",
            "TZ": "UTC",
        }
    )
    cmd = [
        program(),
        "-c",
        "core.autocrlf=false",
        "-c",
        "core.quotePath=false",
        "-c",
        "core.hooksPath=" + os.devnull,
        "-c",
        "core.attributesFile=" + os.devnull,
        "-c",
        "gc.auto=0",
        "-c",
        "rerere.enabled=false",
        *args,
    ]
    try:
        result = subprocess.run(
            cmd, cwd=cwd, env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=15, check=False
        )
    except subprocess.TimeoutExpired as exc:
        raise Invalid(f"Git 명령이 제한 시간을 넘겼습니다. {args[0]}") from exc
    if result.returncode != expected:
        message = result.stderr.decode("utf-8", "replace").strip().splitlines()
        suffix = (" · " + message[0][:180]) if message else ""
        raise Invalid(f"연습 폴더에서 Git {args[0]} 결과를 확인할 수 없습니다{suffix}")
    return result.stdout.decode("utf-8")


def write_tree(cwd: Path, before: Mapping[str, str], after: Mapping[str, str]):
    for name in sorted(set(before) - set(after)):
        (cwd / name).unlink()
    for name, body in after.items():
        if before.get(name) != body:
            dst = cwd / name
            dst.parent.mkdir(exist_ok=True, parents=True)
            dst.write_bytes(body.encode("utf-8"))


def save(cwd: Path, title: str, slot: int):
    git(cwd, "add", "-A", "--", ".")
    git(cwd, "commit", "--no-gpg-sign", "-m", title, slot=slot)
    return git(cwd, "rev-parse", "HEAD").strip()


def conflict_info(cwd: Path):
    unmerged: dict[str, dict[str, str]] = {}
    for row in git(cwd, "ls-files", "-uz").split("\0"):
        if not row:
            continue
        meta, path = row.split("\t", 1)
        mode, oid, slot = meta.split()
        require(mode == "100644" and slot in "123", "예제에는 일반 파일만 포함해야 합니다.")
        unmerged.setdefault(path, {})[slot] = git(cwd, "cat-file", "blob", oid)
    status = {}
    for row in git(cwd, "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all").split(
        "\0"
    ):
        if row and row[3:] in unmerged:
            status[row[3:]] = row[:2]
    require(status and set(status) == set(unmerged), "Git의 충돌 파일 목록이 예제와 다릅니다.")
    return unmerged, status


def create(case: Case, path: Path) -> dict[str, Any]:
    """Require the destination to be a newly created private directory."""
    program()
    root = path.absolute()
    require(root.name not in ("", ".", ".."), "새 실습 폴더 이름을 선택하세요.")
    root.mkdir(mode=0o700)
    # Resolve after exclusive creation. All subsequent paths come from the case.
    root = root.resolve()
    git(root, "init", "--template=", "--initial-branch=main", "--object-format=sha1", "--quiet")
    for key, value in [
        ("user.name", "Itgi Lab"),
        ("user.email", "learner@example.invalid"),
        ("core.autocrlf", "false"),
        ("merge.conflictStyle", case["style"]),
    ]:
        git(root, "config", "--local", key, value)
    base, ours, theirs = case["base"], case["ours"], case["theirs"]
    write_tree(root, {}, base)
    first = save(root, "실습 시작 · " + case["title"], 0)
    git(root, "branch", case["branch"])
    write_tree(root, base, ours)
    left = save(root, case["main_change"], 1)
    git(root, "switch", case["branch"])
    write_tree(root, base, theirs)
    right = save(root, case["other_change"], 2)
    git(root, "switch", "main")
    git(
        root, "merge", "--no-gpg-sign", "--no-ff", "--no-commit", "-s", "ort", case["branch"], expected=1
    )
    require(git(root, "rev-parse", "MERGE_HEAD").strip() == right, "병합 중인 커밋이 예상과 다릅니다.")
    stages, status = conflict_info(root)
    files: Tree = {}
    for name in sorted(set(ours) | set(theirs) | set(stages)):
        file = root / name
        if file.is_file():
            files[name] = file.read_bytes().decode("utf-8")
    return {"commits": [first, left, right], "stages": stages, "status": status, "work": files}


def pack(case: Case, changes: Mapping[str, str | None]) -> tuple[bytes, dict[str, str]]:
    """Rebuild a pristine exercise and finish a validated solution with Git."""
    from .course import grade

    require(grade(case, dict(changes))["passed"], "모든 과제 조건을 만족한 풀이로 번들을 만들어 주세요.")
    with TemporaryDirectory(prefix="itgi-bundle-") as tmp:
        root = Path(tmp) / "exercise"
        state = create(case, root)
        require(
            state["commits"] == case["commits"] and state["status"] == case["status"],
            "현재 Git이 예제와 다른 병합 결과를 만들었습니다. Git 버전을 확인하세요.",
        )
        final = {**state["work"]}
        for path, value in changes.items():
            require(path in state["stages"], "연습 범위 밖의 파일입니다.")
            if value is None:
                final.pop(path, None)
            else:
                final[path] = value
        write_tree(root, state["work"], final)
        merged = save(root, "충돌 해결 · " + case["title"], 3)
        require(not git(root, "ls-files", "-u"), "아직 병합하지 않은 경로가 있습니다.")
        require(not git(root, "status", "--porcelain"), "기록하지 않은 변경이 남아 있습니다.")
        parents = git(root, "show", "-s", "--format=%P").strip().split()
        require(parents == case["commits"][1:], "병합 커밋의 두 부모가 일치하지 않습니다.")
        require(
            set(final) == set(git(root, "ls-tree", "-r", "--name-only", "HEAD").splitlines()),
            "최종 경로를 확인하지 못했습니다.",
        )
        for path, body in final.items():
            require(git(root, "show", "HEAD:" + path) == body, "기록한 파일이 예상과 다릅니다.")
        bundle = Path(tmp) / "lesson.bundle"
        git(
            root,
            "bundle",
            "create",
            str(bundle),
            "HEAD",
            "refs/heads/main",
            "refs/heads/" + case["branch"],
        )
        git(root, "bundle", "verify", str(bundle))
        git(root, "fsck", "--full", "--strict")
        return bundle.read_bytes(), {"head": merged, "main": parents[0], "other": parents[1]}
