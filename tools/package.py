"""Produce a deterministic, dependency-free Python CLI and the user kit."""

from __future__ import annotations

import argparse
import io
import json
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

from itgi import __version__
from itgi.course import catalog, example, solution

NAME = f"Itgi-{__version__}"
CLI = Path(NAME + ".pyz")


def archive(files: dict[str, bytes], prefix=b"", compress=False):
    mem = io.BytesIO()
    mem.write(prefix)
    with ZipFile(mem, "w") as zf:
        for name, body in sorted(files.items()):
            info = ZipInfo(name, date_time=(2000, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (0o100755 if name.endswith(".pyz") else 0o100644) << 16
            zf.writestr(info, body, compress_type=ZIP_DEFLATED if compress else ZIP_STORED)
    return mem.getvalue()


def build():
    names = [
        "itgi/" + x
        for x in [
            "__init__.py",
            "index.py",
            "__main__.py",
            "cli.py",
            "errors.py",
            "course.py",
            "practice.py",
            "cases.json",
        ]
    ] + ["LICENSE", "hello.py"]
    entries = {k: Path(k).read_bytes() for k in names}
    entries["__main__.py"] = b"from itgi.cli import main\nraise SystemExit(main())\n"
    return archive(entries, b"#!/usr/bin/env python3\n")


def kit():
    names = [
        "Itgi.html",
        CLI.name,
        "README.md",
        "THIRD_PARTY_NOTICES.txt",
        "LICENSE",
        "hello.py",
        "docs/lesson.png",
        "docs/files.png",
        "examples/meeting.txt",
        "examples/config.txt",
    ]
    entries = {k: Path(k).read_bytes() for k in names}
    for key, lesson in catalog().items():
        entries["answers/" + key + ".json"] = (
            json.dumps(solution(lesson, example(lesson)), ensure_ascii=False, indent=2) + "\n"
        ).encode()
    entries["SHA256SUMS.txt"] = "".join(
        sha256(body).hexdigest() + "  " + k + "\n" for k, body in sorted(entries.items())
    ).encode()
    target = Path("dist") / (NAME + ".zip")
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(archive({"Itgi/" + k: v for k, v in entries.items()}, compress=True))
    print(target, target.stat().st_size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--cli", action="store_true")
    mode.add_argument("--check", action="store_true")
    args = parser.parse_args()
    binary = build()
    if args.cli:
        CLI.write_bytes(binary)
        CLI.chmod(0o755)
        print(CLI, len(binary))
    elif CLI.read_bytes() != binary:
        raise SystemExit("CLI가 소스와 다릅니다. 다시 빌드하세요.")
    elif not args.check:
        kit()


if __name__ == "__main__":
    main()
