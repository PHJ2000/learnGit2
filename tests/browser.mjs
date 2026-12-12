import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, firefox, webkit } from "playwright";
import AxeBuilder from "@axe-core/playwright";
const file = pathToFileURL(resolve("Itgi.html")).href;
const engine = process.env.ENGINE ?? "chromium";
const widths = (process.env.WIDTHS ?? "1376,390,320,360,580,768,900,1024,1920").split(",").map(Number);
const browser = await { chromium, firefox, webkit }[engine].launch({
  channel: engine === "chromium" ? process.env.PLAYWRIGHT_CHANNEL : undefined,
});
const errors = [];
const find = (p, id) => p.locator("#" + id);
const click = (p, id) => find(p, id).click();
const text = (p, id) => find(p, id).innerText();
const wait = (p, id) => find(p, id).waitFor();
const select = (p, id, k) => find(p, id).selectOption(String(k));
const fill = (p, id, k) => find(p, id).fill(String(k));
const upload = (p, id, name, data) =>
  find(p, id).setInputFiles({
    name,
    mimeType: name.endsWith(".json") ? "application/json" : "text/plain",
    buffer: Buffer.from(data),
  });
const download = async (p, id) => {
  const [event] = await Promise.all([p.waitForEvent("download"), click(p, id)]);
  const path = await event.path();
  assert.ok(path);
  return await readFile(path);
};
async function open(context, url = file) {
  const p = await context.newPage();
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  p.on("request", (r) => {
    if (!r.url().startsWith(url) && !/^(data:|blob:|about:)/.test(r.url()))
      errors.push(r.url().slice(0, 100));
  });
  await p.goto(url);
  await p.waitForSelector("#practice");
  return p;
}
async function scan(p, w, scope = "main", axe = true) {
  const layout = await p.evaluate(() => {
    const bad = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push("body");
    for (const x of document.querySelectorAll(
      "dialog[open],.dialogTop,.dialogBody,.dialogEnd,.btn,.nav,.checkResult,.mode,.topInner,.layout,.status,.piece,.compare,.bench,.benchFoot,.benchHead,.introLine,.headButtons,.intro,.padInfo,.segments,.padTitle,.piece header,.piece h3,.inner,.surround,.toolbar,.stepper,.go,.doc,.fileLine,.notice,.outcome",
    )) {
      if (x.clientWidth && x.scrollWidth > x.clientWidth + 2)
        bad.push([x.id || x.className, x.scrollWidth - x.clientWidth]);
    }
    for (const x of document.querySelectorAll('[id]:not([id=""])'))
      if (document.getElementById(x.id) !== x) bad.push("duplicate " + x.id);
    return bad;
  });
  assert.deepEqual(layout, [], scope + " " + w + " " + JSON.stringify(layout));
  if (axe && engine === "chromium" && process.env.AXE === "yes" && [1376, 390].includes(w)) {
    const result = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const issues = result.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)]);
    assert.deepEqual(issues, [], scope + " " + w + " " + JSON.stringify(issues));
  }
}
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
const temp = await mkdtemp(resolve(tmpdir(), "itgi-ui-"));
import { unzipSync, strFromU8 } from "fflate";
const cases = JSON.parse(await readFile("itgi/cases.json", "utf8"));
const py = (...args) => execFileSync(process.env.PYTHON || "python3", ["Itgi-1.0.0.pyz", ...args]);
const confirm = (p) => p.once("dialog", (d) => d.accept());
async function task(p, key) {
  const small = await find(p, "show-list").isVisible();
  if (small) await click(p, "show-list");
  await p.locator((small ? "dialog " : "aside ") + '[data-task="' + key + '"]').click();
}
async function save(p, id = "save-study") {
  await click(p, "vault");
  const data = await download(p, id);
  await click(p, "dismiss");
  return data;
}
async function saved(p) {
  await p.waitForFunction(() => document.getElementById("storage")?.textContent.trim() !== "저장 중");
}
async function load(p, data, scope, approve = false) {
  await click(p, "vault");
  await upload(p, "input-backup", "solution.json", data);
  await wait(p, "restore");
  if (scope !== undefined) await select(p, "scope", scope);
  if (approve) confirm(p);
  await click(p, "restore");
  await find(p, "dismiss").waitFor({ state: "detached" });
}
async function basic(w) {
  const c = await browser.newContext({ viewport: { width: w, height: w < 640 ? 820 : 875 } });
  const p = await open(c);
  const press = (id) => click(p, id);
  const close = () => press("dismiss");
  await scan(p, w);
  for (const name of ["source", "stages", "git", "help", "spots", "hint", "vault"]) {
    await press(name);
    await scan(p, w, name);
    await close();
  }
  await press("pick-theirs");
  await scan(p, w, "choose");
  await press("apply");
  await wait(p, "revise-0");
  await scan(p, w, "wrong");
  await press("revise-0");
  await press("pick-ours");
  await press("preview");
  assert.match(await p.locator("dialog .inspect").innerText(), /message = "Git"/);
  await close();
  await press("apply");
  await wait(p, "next-lesson");
  await scan(p, w, "pass");
  const a = await download(p, "answer");
  assert.deepEqual(JSON.parse(a), JSON.parse(py("example", "welcome")));
  const zip = unzipSync(await download(p, "zip"));
  assert.equal(strFromU8(zip["exercise/hello.py"]), cases[0].ours["hello.py"]);
  await close();
  await press("undo");
  assert.equal(await find(p, "pick-theirs").getAttribute("aria-pressed"), "true");
  await press("redo");
  assert.equal(await find(p, "pick-ours").getAttribute("aria-pressed"), "true");
  const book = await save(p);
  await press("spots");
  confirm(p);
  await press("clear-all");
  assert.equal(await find(p, "apply").isEnabled(), false);
  await load(p, book, "welcome", true);
  await wait(p, "review");
  assert.deepEqual(await save(p), book);
  await task(p, "rename");
  await scan(p, w, "rename");
  await press("pick-drop");
  await scan(p, w, "deletion");
  await press("apply");
  await press("pick-drop");
  await press("apply");
  await press("pick-theirs");
  await press("apply");
  await wait(p, "next-lesson");
  await scan(p, w, "renamed");
  const names = unzipSync(await download(p, "zip"));
  assert.deepEqual(
    Object.keys(names).filter((k) => k.startsWith("exercise/")),
    ["exercise/manual.md"],
  );
  await close();
  await press("mine");
  await scan(p, w, "welcome");
  await press("use-text");
  await fill(p, "paste", "<<<<<<< HEAD\nleft\n=======\nright\n");
  await press("parse");
  await p.locator("[role=alert]").last().waitFor();
  await scan(p, w, "invalid");
  await press("use-file");
  const source =
    "\ufeff# 테스트\r\n<<<<<<< HEAD\r\n새로\r\n||||||| ancestor\r\n기존\r\n=======\r\n다른\r\n>>>>>>> remote\r\n끝\n";
  await upload(p, "incoming", "한글.txt", source);
  await wait(p, "resolution");
  await scan(p, w, "files");
  await fill(p, "resolution", "하나\n둘");
  await press("preview");
  assert.ok((await p.locator(".inspect").innerText()).includes("둘\n끝"));
  await close();
  await find(p, "resolution").press("Control+Enter");
  await wait(p, "zip");
  const output = unzipSync(await download(p, "zip"));
  const final = "\ufeff# 테스트\r\n하나\r\n둘\r\n끝\n";
  assert.deepEqual(Buffer.from(output["files/resolved-한글.txt"]), Buffer.from(final));
  await press("see-result");
  assert.deepEqual(await download(p, "save-current"), Buffer.from(final));
  await close();
  const backup = await save(p, "save-private");
  assert.equal(JSON.parse(backup).files[0].source, source);
  assert.ok(!(await save(p)).toString().includes("한글.txt"));
  await load(p, backup, undefined, true);
  await wait(p, "review");
  assert.deepEqual(await save(p, "save-private"), backup);
  await press("open");
  await scan(p, w, "import");
  confirm(p);
  await press("examples");
  await wait(p, "pick-both");
  await press("pick-theirs");
  await press("apply");
  await press("pick-both");
  await press("apply");
  await press("pick-ours");
  await press("apply");
  await wait(p, "zip");
  const pair = unzipSync(await download(p, "zip"));
  assert.match(strFromU8(pair["files/resolved-meeting.txt"]), /지난주 작업 확인\n- 이번 주 계획 공유/);
  assert.match(strFromU8(pair["files/resolved-config.txt"]), /language = "ko"/);
  await close();
  await press("practice");
  await load(p, a, undefined, true);
  await wait(p, "review");
  await press("vault");
  await upload(p, "input-backup", "bad.json", "{}");
  await p.locator("dialog [role=alert]").waitFor();
  assert.equal(await find(p, "restore").count(), 0);
  await c.close();
  console.log(engine, w, "exercise, rename, undo, edit, BOM & CRLF, ZIP and backup");
}
async function solve(w) {
  const c = await browser.newContext({ viewport: { width: w, height: 860 } });
  const p = await open(c);
  const press = (id) => click(p, id);
  for (const lesson of cases) {
    if (lesson.id !== cases[0].id) await task(p, lesson.id);
    const expects = Object.keys(lesson.targets).reduce(
      (count, path) => count + Math.max(1, (lesson.work[path]?.match(/^<<<<<<< /gm) ?? []).length),
      0,
    );
    await scan(p, w, lesson.id, false);
    for (let i = 0; i < expects; i++) {
      await press("hint");
      await press("reveal");
      await press("use-sample");
      await press("apply");
    }
    await wait(p, "next-lesson");
    const answer = await download(p, "answer");
    const path = resolve(temp, lesson.id + "-" + w + ".json");
    await writeFile(path, answer);
    assert.equal(JSON.parse(py("verify", path, "--json")).passed, true);
    assert.deepEqual(JSON.parse(answer), JSON.parse(py("example", lesson.id)));
    await press("dismiss");
  }
  await press("vault");
  const report = await download(p, "report");
  assert.match(report.toString(), /수업 15 \/ 15 통과/);
  const study = await download(p, "save-study");
  assert.equal(JSON.parse(study).entries.length, 15);
  await closeDialog(p);
  await load(p, study, "", true);
  assert.deepEqual(await save(p), study);
  await c.close();
  console.log(engine, w, "15 labs and 21 decisions verified with Python");
}
function closeDialog(p) {
  return click(p, "dismiss");
}
async function storage() {
  const source = await readFile("Itgi.html");
  const server = createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(source);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  try {
    const context = await browser.newContext();
    const a = await open(context, url),
      b = await open(context, url);
    await click(a, "pick-ours");
    await click(a, "apply");
    await closeDialog(a);
    await saved(a);
    assert.equal(await text(a, "storage"), "기기 저장");
    await task(b, "order");
    await b.locator("main [role=alert]").filter({ hasText: "다른 탭" }).waitFor();
    await click(b, "pick-both");
    await click(b, "apply");
    await closeDialog(b);
    const rescue = await save(b);
    await a.reload();
    await wait(a, "review");
    await load(a, rescue, "order", true);
    await saved(a);
    await a.reload();
    await wait(a, "review");
    assert.equal(JSON.parse(await save(a)).entries.length, 2);
    await click(a, "mine");
    await click(a, "examples");
    await click(a, "pick-ours");
    await click(a, "apply");
    const scratch = await save(a, "save-private");
    await a.reload();
    await wait(a, "review");
    await click(a, "mine");
    await wait(a, "browse");
    await load(a, scratch);
    assert.deepEqual(await save(a, "save-private"), scratch);
    await context.close();
    const denied = await browser.newContext();
    await denied.addInitScript(() =>
      Object.defineProperty(window, "indexedDB", {
        get() {
          throw new Error("Denied");
        },
      }),
    );
    const p = await open(denied, url);
    await click(p, "pick-ours");
    await click(p, "apply");
    await closeDialog(p);
    assert.equal(await text(p, "storage"), "저장 중지");
    assert.equal(JSON.parse(await save(p)).entries[0].checked, true);
    await denied.close();
  } finally {
    server.closeAllConnections();
    await new Promise((ok) => server.close(ok));
  }
  console.log(engine, "two tabs, browser restart, private work and storage denial");
}
async function crowded(w) {
  const c = await browser.newContext({ viewport: { width: w, height: 760 } });
  const p = await open(c);
  await click(p, "mine");
  const code = '{}=::<tag> & 1 < 2 && "한글"\n';
  const template =
    "a".repeat(2600) +
    "\n<<<<<<< " +
    "topic".repeat(400) +
    "\n" +
    code +
    "=======\n" +
    "x".repeat(2600) +
    "\n>>>>>>> " +
    "branch".repeat(300) +
    "\n";
  const files = Array.from({ length: 6 }, (_, i) => ({
    name: "x".repeat(87) + "-" + i + ".config",
    mimeType: "text/plain",
    buffer: Buffer.from(template.repeat(i < 2 ? 14 : 13)),
  }));
  await find(p, "incoming").setInputFiles(files);
  await wait(p, "resolution");
  await scan(p, w, "long name");
  await click(p, "spots");
  assert.equal(await p.locator("[data-spot]").count(), 80);
  await scan(p, w, "80 sections");
  await p.locator('[data-spot="79"]').click();
  await click(p, "pick-ours");
  assert.equal(await find(p, "resolution").inputValue(), code);
  await click(p, "apply");
  const backup = await save(p, "save-private");
  const { frame } = JSON.parse(backup);
  assert.equal(frame.at, 0);
  assert.equal(frame.picks[79].value, code);
  assert.equal(await p.locator("tag").count(), 0);
  await click(p, "preview");
  await scan(p, w, "long code");
  await closeDialog(p);
  await load(p, backup, undefined, true);
  assert.deepEqual(await save(p, "save-private"), backup);
  await c.close();
  console.log(engine, w, "6 long filenames, 80 blocks, plain text and private backup");
}
try {
  if (!process.env.ONLY_LARGE) for (const w of widths) await basic(w);
  if (!process.env.ONLY_LARGE) for (const w of widths.filter((n) => [1376, 390].includes(n))) await solve(w);
  for (const w of widths.filter((n) => [320, 1376].includes(n))) await crowded(w);
  await storage();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await rm(temp, { recursive: true, force: true });
}
