/** FCF·데이텀 기호 → 독립 SVG 글자(이미지 복사용). 배치는 슬라이드 삽입과 같은 계산(layoutFcf) 사용. */
import type { FcfData, GlyphScale } from "./fcf";
import { layoutFcf } from "./layout";
import { LINE_W } from "./annot";

export interface SvgImage {
  svg: string;
  width: number;
  height: number;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function fcfToSvg(d: FcfData, fontSize: number, scale: GlyphScale, font = "Segoe UI Symbol"): SvgImage {
  const { items, width, height } = layoutFcf(d, fontSize, scale);
  const pad = 2;
  const parts: string[] = [];
  for (const it of items) {
    if (it.kind === "cell")
      parts.push(`<rect x="${it.left}" y="${it.top}" width="${it.width}" height="${it.height}" fill="#fff" stroke="#000" stroke-width="${LINE_W}"/>`);
    const x = it.kind === "cell" ? it.left + it.width / 2 : it.left;
    const anchor = it.kind === "cell" ? "middle" : "start";
    const spans = it.cell.runs
      .map((r) => `<tspan${r.scale !== 1 ? ` font-size="${Math.round(fontSize * r.scale * 2) / 2}"` : ""}>${esc(r.text)}</tspan>`)
      .join("");
    parts.push(`<text x="${x}" y="${it.top + it.height / 2}" text-anchor="${anchor}" dominant-baseline="central" xml:space="preserve">${spans}</text>`);
  }
  const w = width + pad * 2, h = height + pad * 2;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${-pad} ${-pad} ${w} ${h}" ` +
    `font-family="${esc(font)}, Segoe UI, sans-serif" font-size="${fontSize}" fill="#000">` +
    `<rect x="${-pad}" y="${-pad}" width="${w}" height="${h}" fill="#fff"/>${parts.join("")}</svg>`;
  return { svg, width: w, height: h };
}
