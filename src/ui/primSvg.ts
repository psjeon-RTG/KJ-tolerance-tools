import { LINE_W, normalize, rotationFor, type Prim } from "../core/annot";

const esc = (s: string) => s.replace(/[<&>]/g, "");

/** 도형 요소 → 미리보기 SVG(실제 삽입과 같은 계산 결과 사용) */
export function primsToSvg(raw: Prim[], fontSize: number, maxW = 160, maxH = 120): SVGSVGElement {
  const { prims, width, height } = normalize(raw);
  const pad = 3;
  const k = Math.min(1.4, maxW / (width + pad * 2), maxH / (height + pad * 2));
  const parts: string[] = [];
  for (const p of prims) {
    switch (p.type) {
      case "rect":
        parts.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${p.fill}" stroke="${p.stroke ? "#000" : "none"}" stroke-width="${LINE_W}"/>`);
        if (p.text) parts.push(`<text x="${p.x + p.w / 2}" y="${p.y + p.h / 2}" font-size="${fontSize}" text-anchor="middle" dominant-baseline="central">${esc(p.text)}</text>`);
        break;
      case "ellipse":
        parts.push(`<ellipse cx="${p.x + p.w / 2}" cy="${p.y + p.h / 2}" rx="${p.w / 2}" ry="${p.h / 2}" fill="#fff" stroke="#000" stroke-width="${LINE_W}"/>`);
        break;
      case "text":
        if (p.text) parts.push(`<text x="${p.x + p.w / 2}" y="${p.y + p.h / 2}" font-size="${fontSize}" text-anchor="middle" dominant-baseline="central">${esc(p.text)}</text>`);
        break;
      case "line":
        parts.push(`<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="#000" stroke-width="${LINE_W}" ${p.dashed ? 'stroke-dasharray="3 2"' : ""}/>`);
        break;
      case "dot":
        parts.push(`<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="#000"/>`);
        break;
      case "triangle": {
        const { cx, cy, w, h } = p;
        parts.push(`<polygon points="${cx},${cy - h / 2} ${cx - w / 2},${cy + h / 2} ${cx + w / 2},${cy + h / 2}" fill="${p.filled ? "#000" : "#fff"}" stroke="#000" stroke-width="${LINE_W}" transform="rotate(${rotationFor(p.apex)} ${cx} ${cy})"/>`);
        break;
      }
    }
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", String(Math.round((width + pad * 2) * k)));
  svg.setAttribute("height", String(Math.round((height + pad * 2) * k)));
  svg.setAttribute("viewBox", `${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`);
  svg.setAttribute("font-family", "Segoe UI, Segoe UI Symbol, sans-serif");
  svg.innerHTML = parts.join("");
  return svg;
}
