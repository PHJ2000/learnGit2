import { fresh, decode, encode } from "../core/state";
import type { Study } from "../core/state";
export type Health = { pending: boolean; problem: string };
export type Vault = {
  initial: Study;
  store: (book: Study, delay?: boolean) => void;
  status: () => Health;
  flush: () => void;
};
type Version = { revision: number; data: string | null };
const unavailable = "실습 보관함에 접근할 수 없습니다. 탭을 닫기 전에 JSON으로 백업하세요.";
class Conflict extends Error {}
async function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject(new Error(unavailable));
    }, 5000);
    const op = indexedDB.open("itgi-study", 1);
    op.onupgradeneeded = () => op.result.createObjectStore("study");
    op.onsuccess = () => {
      clearTimeout(timer);
      if (expired) op.result.close();
      else resolve(op.result);
    };
    op.onerror = () => {
      clearTimeout(timer);
      reject(op.error);
    };
  });
}
function change(db: IDBDatabase, patch?: Version) {
  return new Promise<Version>((resolve, reject) => {
    const tx = db.transaction("study", patch ? "readwrite" : "readonly");
    const store = tx.objectStore("study");
    const get = store.get("v1");
    let value: Version, problem: Error | undefined;
    get.onsuccess = () => {
      const current: Version = get.result ?? { revision: 0, data: null };
      value = current;
      if (!patch) return;
      if (patch.revision !== current.revision) {
        problem = new Conflict();
        tx.abort();
        return;
      }
      value = { revision: current.revision + 1, data: patch.data };
      store.put(value, "v1");
    };
    tx.onabort = () => reject(problem || tx.error);
    tx.oncomplete = () => resolve(value);
  });
}
export async function vault(refresh: () => void): Promise<Vault> {
  let db: IDBDatabase | undefined,
    revision = 0,
    problem = "";
  let initial = fresh();
  let waiting: Study | null = null,
    busy = false,
    timer = 0;
  try {
    db = await connect();
    const row = await change(db);
    if (row.data !== null) initial = decode(row.data);
    revision = row.revision;
    db.onversionchange = () => {
      db?.close();
      problem = unavailable;
      refresh();
    };
  } catch {
    problem = unavailable;
  }
  async function flush() {
    if (busy || !waiting || !db || problem) return;
    window.clearTimeout(timer);
    busy = true;
    const next = waiting;
    waiting = null;
    try {
      const v = await change(db, { revision, data: encode(next) });
      revision = v.revision;
    } catch (err) {
      problem =
        err instanceof Conflict
          ? "다른 탭에서 먼저 저장했습니다. 이 탭을 백업한 뒤 새로고침하고 수업을 골라 복구하세요."
          : "기기에 저장하지 못했습니다. 공간을 확인하고 JSON으로 백업하세요.";
    } finally {
      busy = false;
      refresh();
      if (waiting && !problem) void flush();
    }
  }
  return {
    initial,
    status: () => ({ pending: !problem && (busy || waiting !== null), problem }),
    flush,
    store(book, delay = false) {
      if (!db || problem) return;
      waiting = book;
      refresh();
      window.clearTimeout(timer);
      if (delay) timer = window.setTimeout(flush, 450);
      else void flush();
    },
  };
}
