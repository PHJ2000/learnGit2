import json
import os
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from itgi import __version__
from itgi.course import example, find
from itgi.errors import Invalid
from itgi.index import compare_index
from itgi.practice import git


class CliTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(prefix="itgi-cli-")
        self.root = Path(tmp.name)
        self.addCleanup(tmp.cleanup)
        self.command = [sys.executable, str(Path(f"Itgi-{__version__}.pyz").resolve())]

    def call(self, *args, status=0, stdin=b""):
        result = subprocess.run(
            [*self.command, *args],
            cwd=self.root,
            input=stdin,
            capture_output=True,
            timeout=30,
            env={**os.environ, "PYTHONUTF8": "1"},
        )
        self.assertEqual(result.returncode, status, result.stderr.decode() + result.stdout.decode())
        self.assertNotIn(b"Traceback", result.stderr)
        return result.stdout.decode("utf-8")

    def test_binary_and_lookup(self):
        self.assertIn(__version__, self.call("--version"))
        self.assertEqual(len(json.loads(self.call("list", "--json"))), 15)
        one = json.loads(self.call("show", "rename", "--json"))
        self.assertEqual(one["status"]["guide.md"], "DD")
        self.assertNotIn("answers", one)
        self.call("show", "other", status=2)

    def test_release_capture_and_stage(self):
        task = "release"
        out = "나의 실습"
        self.call("create", task, "-o", out)
        files = self.root / out
        self.call("create", task, "-o", out, status=2)
        self.call("check", task, out, status=1)
        self.call("capture", task, out, "-o", "before.json")
        self.call("verify", "before.json", status=1)
        self.call("bundle", "before.json", "-o", "wrong.bundle", status=2)
        self.assertFalse((self.root / "wrong.bundle").exists())
        answer = json.loads(self.call("example", task))
        for name, data in answer["files"].items():
            p = files / name
            if data is None:
                p.unlink()
            else:
                p.write_bytes(data.encode())

        def check(status):
            return json.loads(
                self.call(
                    "check",
                    task,
                    out,
                    "--index-stdin",
                    "--json",
                    stdin=git(files, "ls-files", "-sz").encode(),
                    status=status,
                )
            )

        self.assertFalse(check(1)["index"]["passed"])
        git(files, "add", "--all", "--", ".")
        self.assertTrue(check(0)["index"]["passed"])
        self.call("capture", task, out, "-o", "done.json")
        self.assertEqual(json.loads((self.root / "done.json").read_bytes()), answer)
        self.assertTrue(json.loads(self.call("verify", "done.json", "--json"))["passed"])
        self.call("bundle", "done.json", "-o", "done.bundle")
        git(files, "bundle", "verify", str(self.root / "done.bundle"))

    def test_staged_text_and_mode_must_agree_with_the_working_tree(self):
        task = "rescue"
        self.call("create", task, "-o", "repo")
        root = self.root / "repo"
        a = self.call("check", task, "repo", "--json")
        self.assertTrue(json.loads(a)["content_passed"])
        self.assertIsNone(json.loads(a)["index"])
        self.call(
            "check", task, "repo", "--index-stdin", stdin=git(root, "ls-files", "-sz").encode(), status=1
        )
        git(root, "add", "--", "CHANGELOG.md")
        index = git(root, "ls-files", "-sz").encode()
        case = find(task)
        for changed in [
            index[0:7] + b"0" * 40 + index[47:],
            index.replace(b"100644", b"100755"),
            index.replace(b"README.md", b"other"),
        ]:
            self.assertFalse(compare_index(case, example(case), changed)["passed"])
        for malformed in [index + index, b"", b"bad\x00", b"1" * 65536 + b"\x00", index[:-1]]:
            with self.assertRaises(Invalid):
                compare_index(case, example(case), malformed)

    def test_exclusive_output_and_invalid_input(self):
        self.call("example", "welcome", "-o", "answer.json")
        old = (self.root / "answer.json").read_bytes()
        self.call("example", "greet", "-o", "answer.json", status=2)
        self.call("bundle", "answer.json", "-o", "answer.json", status=2)
        self.assertEqual((self.root / "answer.json").read_bytes(), old)
        if os.name == "posix":
            self.assertEqual((self.root / "answer.json").stat().st_mode & 0o77, 0)
        self.call("verify", "missing", status=2)
        (self.root / "large").write_bytes(b" " * 131073)
        self.call("verify", "large", status=2)
        self.call("check", "welcome", ".", "--index-stdin", status=2)
