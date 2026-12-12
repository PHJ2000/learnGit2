import { useLayoutEffect, useRef } from "react";
import type { ReactNode, ButtonHTMLAttributes } from "react";
import { useStudio } from "./context";
import { explain } from "../core/text";
const paths = {
  insert: "M6 4v11a4 4 0 0 0 4 4h9m-5-5 5 5-5 5",
  swap: "m7 3-4 4 4 4M3 7h16m-2 6 4 4-4 4m4-4H5",
  shield: "m12 2 8 4v6q0 6-8 10-8-4-8-10V6zm-3 10 2 2 5-5",
  flag: "M5 22V3c5-4 9 3 15-1v11c-5 4-10-3-15 1",
  split: "M3 4h18v16H3zm9 0v16",
  both: "m3 5 5 5v9M13 5l5 5v9M5 16l3 3 3-3m4 0 3 3 3-3",
  dots: "M4 12h.1M12 12h.1M20 12h.1",

  branch: "M6 3v12m3 3c6 0 9-3 9-9 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  git: "M3 12h4m10 0h4M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
  tag: "m3 12 9 9 9-9-9-9H3zm5-4v.1",
  next: "M5 12h14m-5-5 5 5-5 5",
  right: "m9 5 7 7-7 7",
  left: "m15 5-7 7 7 7",
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  edit: "m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4",
  plus: "M4 12h16m-8-8v16",
  minus: "M5 12h14",
  check: "m4 12 5 5 11-11",
  cross: "m6 6 12 12M6 18 18 6",
  copy: "M8 9h12v12H8zM4 15V3h12",
  folder: "M2 7V5a1 1 0 0 1 1-1h6l2 3h10a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1zm0 3h19",
  file: "M5 2h9l5 5v15H5zm9 0v6h5M8 12h8m-8 4h6",
  code: "m8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16",
  play: "M6 4v16l14-8Z",
  terminal: "m5 6 6 6-6 6m7 0h7",
  commit: "M5 12h3m8 0h3M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 4h18v16H3z",
  merge:
    "M7 4v13m10 0c0-5-10-4-10-10m-3 0 3-4 3 4M9 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0m10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  book: "M12 5v15M3 4h5l4 1 4-1h5v15h-5l-4 1-4-1H3Z",
  list: "M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11",
  cloud: "M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1-1 9Zm3-5 2 2 4-4",
  peer: "M3 21v-3q0-5 6-5t6 5v3m3-8q3 1 3 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m3-4c4 1 4 7 0 8",
  lesson: "m2 9 10-5 10 5-10 5zm4 2v6l6 3 6-3v-6m4-1v6",
  drive: "M5 4h14l3 10v6H2v-6zm-3 9h7l1 3h4l1-3h7",
  download: "M4 16v4h16v-4M12 3v13m-5-5 5 5 5-5",
  upload: "M4 16v4h16v-4M12 16V3m-5 5 5-5 5 5",
  undo: "M4 10h10a6 6 0 0 1 6 6v2M9 5l-5 5 5 5",
  redo: "M20 10H10a6 6 0 0 0-6 6v2m11-13 5 5-5 5",
  history: "M3 11a9 9 0 1 1 2.8 7.4M3 5v6h6m3-4v6l3 2",
  refresh: "M4 6v5h5M4 11a8 8 0 1 1 2 7",
  expand: "M4 10V4h6M14 4h6v6M4 14v6h6m4 0h6v-6",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-9 4v-5m0-3v.1",
  help: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4.4 2.6Q12 12 12 14m0 2v.2",
  bulb: "M9 17c0-4-4-4-4-9A7 7 0 0 1 19 8c0 5-4 5-4 9Zm1 4h4",
  trash: "M3 6h18m-13 0V3h8v3M5 6l1 15h12l1-15m-9 4v7m4-7v7",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-9-5v6l3 1",
  alert: "m12 3 10 18H2zm0 6v4m0 4v.1",
  view: "M2 12q10-16 20 0-10 16-20 0zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name, size = 17 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      aria-hidden="true"
      viewBox="0 0 24 24"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      stroke="currentColor"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M7.5 5v7.4c0 7.3 10.5 3.9 10.5 11.8V31"
          stroke="#078069"
          strokeWidth="5.4"
          strokeLinecap="round"
        />
        <path
          d="M28.5 5v7.4c0 7.3-10.5 3.9-10.5 11.8V31"
          stroke="#8261cf"
          strokeWidth="5.4"
          strokeLinecap="round"
        />
        <circle cx="7.5" cy="6" r="5.7" fill="#097461" />
        <circle cx="28.5" cy="6" r="5.7" fill="#8061c8" />
        <circle cx="18" cy="30" r="5.8" fill="#163d38" />
        <g fill="white">
          <circle cx="7.5" cy="6" r="2.1" />
          <circle cx="28.5" cy="6" r="2.1" />
          <circle cx="18" cy="30" r="2.2" />
        </g>
      </svg>
      잇기
    </span>
  );
}
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: SymbolName;
  after?: SymbolName;
  label?: string;
  size?: number;
  tone?: "base" | "text" | "primary" | "pale" | "danger" | "purple" | "ghost" | "mint";
};
export function Btn({
  icon,
  after,
  size,
  tone = "base",
  label,
  children,
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={["btn", tone, children ? "" : "square", className].join(" ")}
      {...props}
    >
      {icon && <Icon name={icon} size={size} />}
      {children}
      {after && <Icon name={after} size={size} />}
    </button>
  );
}
export function Dialog({
  title,
  children,
  wide = false,
  close,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
  close?: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const { show: popup } = useStudio();
  const dismiss = close || (() => popup(null));
  useLayoutEffect(() => {
    const d = box.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={box}
      className={wide ? "wide" : ""}
      aria-labelledby="dialogHeading"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <header className="dialogTop">
        <h2 id="dialogHeading">{title}</h2>
        <Btn id="dismiss" tone="text" icon="cross" label="닫기" onClick={dismiss} />
      </header>
      {children}
    </dialog>
  );
}
export function Notice({ error }: { error: unknown }) {
  return error ? (
    <div className="notice" role="alert">
      <Icon name="alert" />
      <span>{explain(error)}</span>
    </div>
  ) : null;
}
export function download(name: string, data: string | Uint8Array, mime = "application/json") {
  const blob = new Blob([typeof data === "string" ? data : new Uint8Array(data)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.download = name;
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 45_000);
}
export const kb = (bytes: number) => (bytes / 1024).toFixed(1) + " KiB";
