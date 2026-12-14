import { DEFAULT_STYLE, type DrawStyle } from "../ppt/fcfShapes";
import type { Standard } from "../core/symbols";

export const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
export type SetStatus = (msg: string, kind?: "ok" | "err") => void;

const STYLE_KEY = "kj-fcf-style-v3";
const STD_KEY = "kj-std";

function loadStd(): Standard {
  try {
    return localStorage.getItem(STD_KEY) === "ISO" ? "ISO" : "ASME";
  } catch {
    return "ASME";
  }
}

function loadStyle(): DrawStyle {
  try {
    const s = JSON.parse(localStorage.getItem(STYLE_KEY) ?? "null");
    if (s && s.fontSize && s.scale) return { ...DEFAULT_STYLE, ...s, scale: { ...DEFAULT_STYLE.scale, ...s.scale } };
  } catch {
    /* 기본값 사용 */
  }
  return structuredClone(DEFAULT_STYLE);
}

/** 작업창 공통 상태: 표시 설정과 현재 규격 */
export const shared = {
  style: loadStyle(),
  std: loadStd(),
  /** 규격을 바꾸고 기억(리본 버튼별로 작업창을 따로 열어도 같은 규격) */
  setStd(std: Standard) {
    this.std = std;
    try {
      localStorage.setItem(STD_KEY, std);
    } catch {
      /* 저장 불가 시 무시 */
    }
  },
  saveStyle() {
    localStorage.setItem(STYLE_KEY, JSON.stringify(this.style));
  },
};

export function option(value: string, label: string): HTMLOptionElement {
  const o = document.createElement("option");
  o.value = value;
  o.textContent = label;
  return o;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e: HTMLElementTagNameMap[K] = document.createElement(tag);
  Object.assign(e, props);
  e.append(...children);
  return e;
}

export function renderWarnings(id: string, warnings: string[]) {
  $(id).replaceChildren(...warnings.map((w) => el("li", { textContent: w })));
}

/** 버튼을 잠그고 작업 실행, 결과를 상태줄에 표시 */
export async function run(scope: string, setStatus: SetStatus, task: () => Promise<string>) {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(`${scope} button`));
  const was = buttons.map((b) => b.disabled);
  buttons.forEach((b) => (b.disabled = true));
  try {
    setStatus(await task(), "ok");
  } catch (e) {
    setStatus("오류: " + (e instanceof Error ? e.message : String(e)), "err");
  } finally {
    buttons.forEach((b, i) => (b.disabled = was[i]));
  }
}
