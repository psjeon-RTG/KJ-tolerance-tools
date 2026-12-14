import { SPECIAL_SYMBOLS } from "../core/datumSymbol";
import { insertSymbolText } from "../ppt/fcfShapes";
import { $, el, run, shared, type SetStatus } from "./shared";

export function initSymbolPanel(setStatus: SetStatus, officeReady: boolean) {
  $("symbol-grid").replaceChildren(
    ...SPECIAL_SYMBOLS.map((s) => {
      const b = el("button", { title: s.name, disabled: !officeReady },
        el("span", { className: "g", textContent: s.glyph }),
        el("span", { className: "n", textContent: s.name }));
      b.addEventListener("click", () =>
        run("#tab-symbol", setStatus, async () => {
          const where = await insertSymbolText(s.glyph, shared.style);
          return where === "cursor" ? `${s.glyph} 를 커서 위치에 넣었습니다.` : `커서가 없어 ${s.glyph} 를 새 글자 상자로 넣었습니다.`;
        }),
      );
      return b;
    }),
  );
}
