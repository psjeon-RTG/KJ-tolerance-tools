import "./style.css";
import { allSupported, checkFeatures, type Feature } from "../core/requirements";
import { themeVars } from "../core/theme";
import { initFcfPanel } from "./fcfPanel";
import { initDatumPanel } from "./datumPanel";
import { initSymbolPanel } from "./symbolPanel";

const FEATURE_LABEL: Record<Feature, string> = {
  shapes: "도형 삽입",
  selection: "선택 도형 읽기",
  tags: "재편집 데이터 저장",
  groupAndTable: "그룹·표",
  rotation: "도형 회전(선택: 데이텀 기호 좌우·대각선)",
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function setStatus(msg: string, kind?: "ok" | "err") {
  const el = $("status");
  el.textContent = msg;
  el.className = "status" + (kind ? " " + kind : "");
}

function applyTheme() {
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  let theme: Office.OfficeTheme | undefined;
  try {
    theme = Office.context?.officeTheme;
  } catch {
    theme = undefined;
  }
  const vars = themeVars(theme, prefersDark);
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) {
    if (k.startsWith("--")) root.style.setProperty(k, String(v));
  }
  root.dataset.theme = vars.dark ? "dark" : "light";
}

function initTabs() {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".tabs button"));
  for (const btn of buttons) {
    btn.addEventListener("click", () => {
      for (const b of buttons) {
        const on = b === btn;
        b.setAttribute("aria-selected", String(on));
        $(`tab-${b.dataset.tab}`).hidden = !on;
      }
    });
  }
}

function renderEnvironment() {
  const isSupported = (v: string) => Office.context.requirements.isSetSupported("PowerPointApi", v);
  const statuses = checkFeatures(isSupported);
  const tbody = $("features").querySelector("tbody")!;
  tbody.replaceChildren(
    ...statuses.map((s) => {
      const tr = document.createElement("tr");
      for (const text of [FEATURE_LABEL[s.feature], `PowerPointApi ${s.minVersion}`, s.supported ? "O" : "X"]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.appendChild(td);
      }
      return tr;
    }),
  );

  const d = Office.context.diagnostics;
  $("env").textContent = [
    `애드인 버전: ${__APP_VERSION__}`,
    `Host: ${d?.host ?? "-"}`,
    `Platform: ${d?.platform ?? "-"}`,
    `Office 버전: ${d?.version ?? "-"}`,
  ].join("\n");
  return allSupported(statuses);
}

$("version").textContent = `v${__APP_VERSION__}`;
initTabs();
applyTheme();

Office.onReady((info) => {
  applyTheme();
  if (info.host !== Office.HostType.PowerPoint) {
    initFcfPanel(setStatus, false);
    initDatumPanel(setStatus, false);
    initSymbolPanel(setStatus, false);
    setStatus("PowerPoint 안에서 열어야 동작합니다.", "err");
    return;
  }
  const ok = renderEnvironment();
  initFcfPanel(setStatus, ok);
  initDatumPanel(setStatus, ok);
  initSymbolPanel(setStatus, ok);
  setStatus(
    ok ? "준비 완료." : "이 PowerPoint는 일부 기능을 지원하지 않습니다. [정보] 탭을 확인하세요.",
    ok ? "ok" : "err",
  );
});
