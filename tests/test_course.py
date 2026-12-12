import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from itgi.course import FILE_MAX, catalog, collect, decode, example, find, grade, read, solution
from itgi.errors import Invalid
from itgi.practice import pack


class CourseTests(unittest.TestCase):
    def setUp(self):
        self.sandbox = TemporaryDirectory(prefix="itgi-check-")
        self.root = Path(self.sandbox.name)
        self.addCleanup(self.sandbox.cleanup)

    def test_catalog_domains(self):
        self.assertEqual(len(catalog()), 15)
        paths = [(p, status) for row in catalog().values() for p, status in row["status"].items()]
        self.assertEqual(len(paths), 19)
        self.assertEqual(set(s for _, s in paths), {"UU", "AA", "DU", "UD", "AU", "UA", "DD"})
        self.assertEqual(set(x["style"] for x in catalog().values()), {"merge", "diff3", "zdiff3"})
        self.assertEqual(find("welcome")["base"]["hello.py"].encode(), Path("hello.py").read_bytes())

    def test_roundtrip_all_exact_variants(self):
        for case in catalog().values():
            for name, target in case["targets"].items():
                for answer in target["answers"]:
                    values = {**example(case), name: answer}
                    source = json.dumps(solution(case, values), ensure_ascii=False)
                    selected, decoded = decode("\ufeff" + source)
                    self.assertEqual(grade(case, values), grade(selected, decoded))
                    self.assertTrue(grade(case, values)["passed"])
                self.assertFalse(grade(case, {**example(case), name: "\n"})["passed"])

    def test_reject_wrong_paths_unknown_fields_and_injected_grades(self):
        for entry in [
            {},
            {"format": "itgi/2", "id": "welcome", "files": {}},
            [],
            {"id": "welcome"},
            {"format": "itgi/1", "id": "welcome", "files": {"hello.py": True}},
            {"format": "itgi/1", "id": "welcome", "files": {"../hello.py": "file"}},
            {"format": "itgi/1", "id": "welcome", "files": {"hello.py": "ok", "extra.py": "bad"}},
            {"format": "itgi/1", "id": "welcome", "files": {"hello.py": "ok"}, "passed": True},
            {"format": "itgi/1", "id": {}, "files": {}},
            {"format": "itgi/1", "id": "missing", "files": {}},
        ]:
            with self.subTest(entry=entry), self.assertRaises(Invalid):
                decode(json.dumps(entry))

    def test_reject_duplicate_keys_and_excessive_nesting(self):
        for text in [
            "[",
            "[" * 10000 + "]" * 10000,
            '{"format":"itgi/1","id":"welcome","files":{"hello.py":"a","hello.py":"b"}}',
        ]:
            with self.assertRaises(Invalid):
                decode(text)

    def test_file_limits_before_and_after_decoding(self):
        p = self.root / "hello.py"
        for text in ["\x00", "x\ry", "\u202e", "\ud800", "예" * 12000]:
            with self.assertRaises(Invalid):
                solution(find("welcome"), {"hello.py": text})
        p.write_bytes(b"\xff\xfe")
        with self.assertRaises(Invalid):
            read(p, 20)
        p.write_bytes(b"x" * (FILE_MAX + 1))
        with self.assertRaises(Invalid):
            collect(find("welcome"), self.root)
        self.assertEqual(read(p, FILE_MAX + 1), "x" * (FILE_MAX + 1))

    def test_line_endings_and_deleted_files_are_meaningful(self):
        case = find("calendar")
        expected = example(case)["schedule.csv"]
        self.assertIn("\r\n", expected)
        for actual, why in [
            (expected.replace("\r", ""), "CRLF"),
            (expected.rstrip(), "파일 끝"),
            (None, "없습니다"),
            (case["work"]["schedule.csv"], "충돌 표시"),
        ]:
            result = grade(case, {"schedule.csv": actual})
            self.assertFalse(result["passed"])
            self.assertIn(why, result["checks"][0]["message"])
        self.assertFalse(grade(find("archive"), {"draft.md": ""})["passed"])

    def test_collect_requires_the_automatically_merged_files(self):
        case = find("archive")
        with self.assertRaises(Invalid):
            collect(case, self.root)
        for name, body in case["work"].items():
            if name not in case["targets"]:
                (self.root / name).write_bytes(body.encode())
        self.assertEqual(collect(case, self.root), {"draft.md": None})
        (self.root / "README.md").write_text("변경")
        with self.assertRaises(Invalid):
            collect(case, self.root)

    def test_collect_does_not_follow_target_symlinks(self):
        source = self.root / "test"
        source.mkdir()
        (source / "manual.txt").write_bytes(b"file")
        try:
            (self.root / "docs").symlink_to(source, target_is_directory=True)
        except OSError:
            self.skipTest("symlinks not available")
        with self.assertRaises(Invalid):
            collect(find("moved"), self.root)
        (self.root / "hello.py").symlink_to(source / "manual.txt")
        with self.assertRaises(Invalid):
            collect(find("welcome"), self.root)

    def test_check_never_invokes_git_or_uploaded_python(self):
        source = 'raise SystemExit("never run")\n'
        (self.root / "hello.py").write_bytes(source.encode())
        (self.root / ".git").mkdir()
        (self.root / ".git" / "config").write_text("[invalid", encoding="utf8")
        with patch("itgi.practice.git", side_effect=AssertionError("unexpected git")):
            values = collect(find("welcome"), self.root)
            self.assertEqual(values["hello.py"], source)
            self.assertFalse(grade(find("welcome"), values)["passed"])
            with self.assertRaises(Invalid):
                pack(find("welcome"), values)
        self.assertEqual((self.root / ".git" / "config").read_bytes(), b"[invalid")
