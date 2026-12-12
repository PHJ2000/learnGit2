import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from itgi.course import catalog, collect, example, find, grade
from itgi.errors import Invalid
from itgi.index import compare_index
from itgi.practice import create, git, pack


class GitPracticeTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory(prefix="itgi-rehearsal-")
        self.root = Path(temp.name)
        self.addCleanup(temp.cleanup)

    def test_every_snapshot_matches_the_index_in_a_fresh_merge(self):
        for case in catalog().values():
            with self.subTest(name=case["id"]):
                path = self.root / case["id"]
                state = create(case, path)
                for field in ["status", "stages", "commits", "work"]:
                    self.assertEqual(state[field], case[field])
                self.assertTrue((path / ".git" / "MERGE_HEAD").is_file())
                self.assertEqual(git(path, "remote"), "")
                self.assertEqual(grade(case, collect(case, path))["passed"], case["id"] == "rescue")

                def compare(case=case, path=path):
                    return compare_index(
                        case, collect(case, path), git(path, "ls-files", "--stage", "-z").encode()
                    )["passed"]

                self.assertFalse(compare())
                for name, body in example(case).items():
                    if body is None:
                        if (path / name).is_file():
                            (path / name).unlink()
                    else:
                        (path / name).write_bytes(body.encode("utf-8"))
                self.assertTrue(grade(case, collect(case, path))["passed"])
                # Reading the solution must never modify the index.
                self.assertTrue(git(path, "ls-files", "-u"))
                self.assertFalse(compare())
                git(path, "add", "--all", "--", ".")
                self.assertFalse(git(path, "ls-files", "-u"))
                self.assertTrue(compare())
                git(path, "commit", "-m", "done", slot=3)
                self.assertEqual(git(path, "show", "-s", "--format=%P").split(), case["commits"][1:])

    def test_verify_and_clone_all_bundles(self):
        for case in catalog().values():
            with self.subTest(name=case["id"]):
                blob, proof = pack(case, example(case))
                name = case["id"]
                path = self.root / (name + ".bundle")
                path.write_bytes(blob)
                git(self.root, "clone", "--template=", "-b", "main", str(path), name)
                dest = self.root / name
                git(dest, "bundle", "verify", str(path))
                git(dest, "fsck", "--full", "--strict")
                self.assertEqual(git(dest, "rev-parse", "HEAD").strip(), proof["head"])
                self.assertEqual(git(dest, "rev-list", "--count", "HEAD").strip(), "4")
                self.assertEqual(
                    git(dest, "show", "-s", "--format=%P").split(), [proof["main"], proof["other"]]
                )
                self.assertEqual(git(dest, "status", "--porcelain"), "")
                self.assertEqual(collect(case, dest), example(case))

    def test_rename_has_three_index_entries_on_separate_paths(self):
        case = find("rename")
        self.assertEqual(case["status"], {"guide.md": "DD", "start.md": "AU", "manual.md": "UA"})
        self.assertEqual(case["stages"]["guide.md"]["1"], case["stages"]["manual.md"]["3"])
        self.assertEqual(case["stages"]["guide.md"]["1"], case["stages"]["start.md"]["2"])
        self.assertNotIn("guide.md", case["work"])

    def test_existing_paths_are_never_reused(self):
        a = self.root / "nothing"
        b = self.root / "content"
        a.mkdir()
        b.write_bytes(b"keep")
        for item in [a, b, self.root]:
            with self.assertRaises(FileExistsError):
                create(find("welcome"), item)
        self.assertEqual(b.read_bytes(), b"keep")
        self.assertEqual(list(a.iterdir()), [])

    def test_existing_environment_cannot_redirect_a_practice_repo(self):
        attr = self.root / "override"
        attr.write_text("ignore", encoding="utf8")
        env = {
            k: str(attr)
            for k in [
                "GIT_DIR",
                "GIT_INDEX_FILE",
                "GIT_WORK_TREE",
                "GIT_CONFIG_GLOBAL",
                "GIT_CONFIG_SYSTEM",
                "GIT_TEMPLATE_DIR",
                "GIT_OBJECT_DIRECTORY",
                "GIT_ALTERNATE_OBJECT_DIRECTORIES",
                "GIT_COMMON_DIR",
            ]
        }
        env["GIT_CONFIG_COUNT"] = "1"
        env["GIT_CONFIG_KEY_0"] = "core.autocrlf"
        env["GIT_CONFIG_VALUE_0"] = "true"
        with patch.dict(os.environ, env):
            dest = self.root / "연습 폴더"
            state = create(find("welcome"), dest)
        self.assertEqual(state["commits"], find("welcome")["commits"])
        self.assertEqual(attr.read_bytes(), b"ignore")
        self.assertTrue((dest / ".git" / "index").is_file())

    def test_missing_git_is_reported_without_a_half_created_folder(self):
        dest = self.root / "here"
        with patch("shutil.which", return_value=None), self.assertRaisesRegex(Invalid, "Git"):
            create(find("welcome"), dest)
        self.assertFalse(dest.exists())
