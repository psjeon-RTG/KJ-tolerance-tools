/** SVG → PNG 변환 후 클립보드 복사. 막히면 그림을 보여 주고 오른쪽 클릭 복사를 안내한다. */
import { el } from "./shared";

/** 화면 배율(pt → px). 3배면 12pt 기준 선명하게 붙여 넣어짐 */
const PX = 3;

function svgToPng(svg: string, width: number, height: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = Math.ceil(width * PX);
      c.height = Math.ceil(height * PX);
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("그림 변환에 실패했습니다."))), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("그림 변환에 실패했습니다."));
    };
    img.src = url;
  });
}

/**
 * PNG로 클립보드에 복사. 성공하면 "copied", 브라우저가 막으면 fallbackBox에
 * 그림을 보여 주고 "shown" 을 반환한다.
 */
export async function copyImage(img: { svg: string; width: number; height: number }, fallbackBox: HTMLElement): Promise<"copied" | "shown"> {
  const png = await svgToPng(img.svg, img.width, img.height);
  fallbackBox.replaceChildren();
  fallbackBox.hidden = true;
  try {
    if (!("ClipboardItem" in window) || !navigator.clipboard?.write) throw new Error("no clipboard");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    return "copied";
  } catch {
    const pic = el("img", { src: URL.createObjectURL(png), alt: "복사할 그림" });
    pic.style.width = `${Math.round(img.width * 1.5)}px`;
    fallbackBox.append(el("p", { className: "muted", textContent: "자동 복사가 막혔습니다. 아래 그림을 오른쪽 클릭해 [복사]하세요." }), pic);
    fallbackBox.hidden = false;
    return "shown";
  }
}
