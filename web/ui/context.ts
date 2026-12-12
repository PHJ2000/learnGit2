import { createContext, useContext } from "react";
import type { Study, Track, Scratch } from "../core/state";
import type { Project, Spot } from "../core/project";
import type { Pick } from "../core/markers";
import type { Health } from "./vault";
export type Modal =
  | "help"
  | "lessons"
  | "import"
  | "vault"
  | "hint"
  | "files"
  | "review"
  | "git"
  | "source"
  | "final"
  | "stages"
  | "example"
  | "index";
export type Studio = {
  study: Study;
  health: Health;
  privateMode: boolean;
  scratch: Scratch | null;
  project: Project;
  track: Track;
  spot: Spot;
  draft: Pick | null;
  dirty: boolean;
  show: (modal: Modal | null) => void;
  notify: (message: string, error?: boolean) => void;
  task: (key: string) => void;
  personal: () => void;
  restore: (book: Study) => boolean;
  scratchRestore: (item: Scratch | null) => boolean;
  backedUp: () => void;
  select: (value: Pick | null) => void;
  jump: (target: number) => void;
  move: (redo: boolean) => void;
  apply: () => void;
  recheck: () => void;
  reset: () => void;
  clear: () => void;
};
export const Context = createContext<Studio | null>(null);
export function useStudio() {
  const value = useContext(Context);
  if (!value) throw new Error("실습 환경이 없습니다.");
  return value;
}
