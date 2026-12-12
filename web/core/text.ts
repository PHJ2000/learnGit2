export class InputError extends Error {}
export function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw new InputError(why);
}
export const explain = (err: unknown) =>
  err instanceof Error ? err.message : "입력과 파일 형식을 확인하세요.";
export const bytes = (value: string) => new TextEncoder().encode(value).length;
export const limits = {
  source: 262144,
  lines: 5000,
  blocks: 80,
  files: 6,
  total: 786432,
  course: 32768,
  lessonFile: 131072,
  study: 1572864,
  personal: 4194304,
  history: 40,
};
export function text(input: unknown, limit = limits.source as number) {
  check(typeof input === "string" && bytes(input) <= limit, "텍스트가 너무 깁니다. 파일 용량을 줄여 주세요.");
  check(
    !/[\p{Cs}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(input),
    "UTF-8 원문에 지원하지 않는 제어 문자나 잘못된 글자가 있습니다.",
  );
  check(!/\r(?!\n)/.test(input), "LF 또는 CRLF 줄바꿈으로 저장한 파일을 사용하세요.");
  return input;
}
export function filename(input: unknown) {
  check(
    typeof input === "string" && input.length >= 1 && input.length <= 100 && bytes(input) <= 172,
    "파일 이름은 1~100자, UTF-8 172바이트까지 지원합니다.",
  );
  check(
    !/[\p{Cc}\p{Cf}\p{Cs}<>:"/\\|?*]/u.test(input) && input.trim() === input && !input.endsWith("."),
    "일반 파일 하나를 선택하세요. 폴더와 특수 문자, 숨은 문자는 지원하지 않습니다.",
  );
  check(
    !/^(?:\.git|\.env|id_rsa|con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(input) &&
      !/\.(?:pem|key|p12|pfx|crt)$/i.test(input),
    "비밀키나 환경 설정, 예약된 파일은 열 수 없습니다.",
  );
  return input;
}
export function decode(raw: Uint8Array, keepBom = false) {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: keepBom }).decode(raw);
  } catch {
    throw new InputError("UTF-8 텍스트로 다시 저장하세요.");
  }
}
export function row(input: unknown, keys: string[]) {
  check(
    input !== null && typeof input === "object" && !Array.isArray(input),
    "기록에서 항목을 읽지 못했습니다.",
  );
  const r = input as Record<string, unknown>;
  check(
    Object.keys(r).length === keys.length && keys.every((k) => Object.hasOwn(r, k)),
    "필수 항목이 빠졌거나 알 수 없는 값이 들어 있습니다.",
  );
  return r;
}
// JSON.parse handles syntax and escapes, but ordinarily discards repeated keys.
// Walk the already valid tokens so JS and Python never grade different answers.
function verifyKeys(source: string) {
  const stack: (Set<string> | null)[] = [];
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "{" || ch === "[") {
      check(stack.length < 12, "백업의 구조가 너무 깊습니다.");
      stack.push(ch === "{" ? new Set() : null);
    } else if (ch === "}" || ch === "]") stack.pop();
    else if (ch === '"') {
      const start = i;
      while (source[++i] !== '"') if (source[i] === "\\") i++;
      let after = i + 1;
      while (after < source.length && " \t\r\n".includes(source[after])) after++;
      if (source[after] !== ":") continue;
      const obj = stack.at(-1)!;
      check(i - start <= 240, "항목 이름이 너무 깁니다.");
      const key: string = JSON.parse(source.slice(start, i + 1));
      check(!obj.has(key), "JSON에 같은 키가 여러 번 들어 있습니다.");
      obj.add(key);
      check(obj.size <= 100, "지원하는 항목 수를 초과했습니다.");
    }
  }
}
export function parseJson(input: string, max: number): unknown {
  check(bytes(input) <= max, "백업이나 풀이 파일의 용량이 너무 큽니다.");
  const source = input.replace(/^\ufeff/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    throw new InputError("올바른 JSON 파일을 골라 주세요.");
  }
  verifyKeys(source);
  return parsed;
}
export type Eol = "\n" | "\r\n";
export const toDisplay = (input: string) => input.replaceAll("\r\n", "\n");
export const eolName = (s: string) => (/\r\n/.test(s) ? (/(^|[^\r])\n/.test(s) ? "혼합" : "CRLF") : "LF");
export const countLines = (s: string) => (s === "" ? 0 : s.split("\n").length - (s.endsWith("\n") ? 1 : 0));
