import { build } from "esbuild";
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const check = process.argv.includes("--check");
const read = (p) => readFileSync(p, "utf8").replace(/\r\n?/g, "\n");
const write = (name, data) => {
  if (check && read(name) !== data) throw Error(name + "을 다시 빌드하세요.");
  if (!check) writeFileSync(name, data);
  console.log(name, Buffer.byteLength(data));
};
const clean = (s) => s.replace(/[ \t]+$/gm, "").trim();
const shared = ["fflate"];
const packages = [...shared, "react", "react-dom", "scheduler"];
const license = (p) => {
  const base = "node_modules/" + p + "/";
  return p + " " + JSON.parse(read(base + "package.json")).version + "\n" + clean(read(base + "LICENSE"));
};
const notices =
  [
    "잇기 · 외부 구성 요소",
    ...packages.map(license),
    "Pretendard Variable\n" + clean(read("web/assets/OFL.txt")),
  ].join("\n\n") + "\n";
write("THIRD_PARTY_NOTICES.txt", notices);
const opts = {
  bundle: true,
  charset: "utf8",
  target: "es2022",
  loader: { ".txt": "text" },
  legalComments: "none",
  supported: { "template-literal": false },
};
const node = { ...opts, platform: "node", format: "esm", target: "node22" };
function output(result, allowed) {
  for (const path of Object.keys(result.metafile.inputs)) {
    if (path.startsWith("node_modules/") && !allowed.some((k) => path.startsWith("node_modules/" + k + "/")))
      throw new Error("고지 필요 " + path);
  }
  return result.outputFiles[0].text;
}
{
  const web = await build({
    ...opts,
    platform: "browser",
    format: "iife",
    minify: true,
    entryPoints: ["web/main.tsx"],
    metafile: true,
    write: false,
    define: { __NOTICES__: JSON.stringify(notices), "process.env.NODE_ENV": '"production"' },
  });
  const js = output(web, packages).replace(/<\/script/gi, "<\\/script");
  const hash = createHash("sha256").update(js).digest("base64");
  const style = await build({
    entryPoints: ["web/style.css"],
    minify: true,
    charset: "utf8",
    bundle: true,
    write: false,
    external: ["PretendardVariable.woff2"],
  });
  const css = style.outputFiles[0].text.replace(
    "PretendardVariable.woff2",
    () => "data:font/woff2;base64," + readFileSync("web/assets/PretendardVariable.woff2").toString("base64"),
  );
  const html = read("web/index.html")
    .replace("HASH_VALUE", hash)
    .replace("</head>", () => "<style>" + css + "</style></head>")
    .replace("</body>", () => "<script>" + js + "</script></body>");
  if (!html.includes(js) || !html.includes(hash) || !html.includes("data:font/woff2;base64,"))
    throw new Error("잇기 실행 파일을 확인하세요.");
  write("Itgi.html", html);
}
if (check) {
  const tests = readdirSync("tests")
    .filter((s) => s.endsWith(".test.ts"))
    .map((s) => "tests/" + s);
  mkdirSync("work/tests", { recursive: true });
  await build({ ...node, entryPoints: tests, outdir: "work/tests", outExtension: { ".js": ".mjs" } });
}
