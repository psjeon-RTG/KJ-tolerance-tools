/**
 * 작업창 탭. 리본 버튼이 ?t=<탭> 으로 열면 그 기능만 보여 주고 탭 줄은 숨긴다.
 * ?t= 가 없으면(예전 매니페스트) 탭 줄을 그대로 보여 준다.
 */
export function initTabs(alias: Record<string, string> = {}): string | null {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".tabs button"));
  const show = (tab: string) => {
    for (const b of buttons) {
      const on = b.dataset.tab === tab;
      b.setAttribute("aria-selected", String(on));
      document.getElementById(`tab-${b.dataset.tab}`)!.hidden = !on;
      if (on && single) {
        const title = document.getElementById("pane-title");
        if (title) title.textContent = b.dataset.title ?? b.textContent ?? "";
      }
    }
  };
  let single = false;
  for (const btn of buttons) btn.addEventListener("click", () => show(btn.dataset.tab!));
  const q = new URLSearchParams(location.search).get("t");
  if (!q) return null;
  const tab = alias[q] ?? q;
  const btn = buttons.find((b) => b.dataset.tab === tab);
  if (!btn) return null;
  single = true;
  const nav = document.querySelector<HTMLElement>(".tabs");
  if (nav) nav.hidden = true;
  show(tab);
  return q;
}
