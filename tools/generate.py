"""Rebuild the exercise data using real, local Git conflict snapshots."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from itgi.practice import create
from tools.lessons import lessons


def generate():
    data = []
    for lesson in lessons():
        case = {
            "id": lesson.id,
            "title": lesson.title,
            "unit": lesson.unit,
            "minutes": lesson.minutes,
            "brief": lesson.brief,
            "branch": lesson.branch,
            "main_change": lesson.main_change,
            "other_change": lesson.other_change,
            "style": lesson.style,
            "base": lesson.base,
            "ours": lesson.main,
            "theirs": lesson.other,
            "targets": {
                name: {"task": t.task, "hint": t.hint, "why": t.why, "answers": list(t.answers)}
                for name, t in lesson.targets.items()
            },
        }
        with TemporaryDirectory(prefix="itgi-generate-") as tmp:
            case.update(create(case, Path(tmp) / "repository"))
        if set(case["status"]) != set(case["targets"]):
            raise ValueError((lesson.id, case["status"], list(case["targets"])))
        print(lesson.id, case["status"], sum(t.count("<<<<<<<") for t in case["work"].values()))
        data.append(case)
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    path = Path("itgi/cases.json")
    text = generate().encode("utf-8")
    if args.check:
        if path.read_bytes() != text:
            raise SystemExit("git merge 결과가 배포 데이터와 다릅니다.")
    else:
        path.write_bytes(text)
