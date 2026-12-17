import { SPECIAL_SYMBOLS } from "../core/datumSymbol";
import { insertHexSymbol, insertNumberCircles, insertSymbolText } from "../ppt/fcfShapes";
import { $, el, run, shared, type SetStatus } from "./shared";

export function initSymbolPanel(setStatus: SetStatus, officeReady: boolean) {
  const groups = [...new Set(SPECIAL_SYMBOLS.map((s) => s.group))];
  $("symbol-grid").replaceChildren(
    ...groups.flatMap((g) => [el("div", { className: "symbol-group", textContent: g }), el("div", { className: "symbol-grid" }, ...SPECIAL_SYMBOLS.filter((s) => s.group === g).map((s) => {
      const b = el("button", { title: s.name, disabled: !officeReady },
        el("span", { className: "g", textContent: s.glyph }),
        el("span", { className: "n", textContent: s.name }));
      b.addEventListener("click", () =>
        run("#tab-symbol", setStatus, async () => {
          if (s.frame === "hex") {
            await insertHexSymbol(s.glyph, shared.style);
            return `${s.glyph} 를 육각형 테두리 도형으로 넣었습니다(ASME Y14.5-2018).`;
          }
          const where = await insertSymbolText(s.glyph, shared.style);
          return where === "cursor" ? `${s.glyph} 를 커서 위치에 넣었습니다.` : `커서가 없어 ${s.glyph} 를 새 글자 상자로 넣었습니다.`;
        }),
      );
      return b;
    }))]),
  );

  const btn = $<HTMLButtonElement>("num-insert");
  btn.disabled = !officeReady;
  btn.addEventListener("click", () =>
    run("#tab-symbol", setStatus, async () => {
      const n = Number($("num-count").value);
      const d = Number($("num-dia").value);
      await insertNumberCircles(n, d, shared.style);
      return `원형 번호 1~${n}(지름 ${d} mm)을 슬라이드 가운데에 넣었습니다.`;
    }),
  );
}
