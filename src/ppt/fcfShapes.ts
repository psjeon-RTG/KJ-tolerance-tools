/**
 * 기입틀·데이텀 기호 ↔ PowerPoint 도형.
 * - 칸/글자 상자마다 도형 1개, 전체를 그룹으로 묶고 그룹 태그에 입력값(JSON) 저장
 * - 재편집 시 도형 이름(KJ_FCF:역할)으로 슬라이드 글자를 읽어 저장값과 합침(슬라이드 글자 우선)
 */
import {
  TAG_KEY,
  cellText,
  deserialize,
  mergeSlideText,
  serialize,
  type CellRole,
  type FcfData,
  type GlyphScale,
  type MergeResult,
} from "../core/fcf";
import {
  DATUM_TAG_KEY,
  deserializeDatum,
  serializeDatum,
  type DatumSymbolData,
} from "../core/datumSymbol";
import { layoutDatumSymbol, layoutFcf, placeNew, type Item, type Rect } from "../core/layout";

export const GROUP_NAME = "KJ_FCF";
const CELL_PREFIX = "KJ_FCF:";
const DATUM_GROUP = "KJ_DATUM";

export interface DrawStyle {
  fontSize: number;
  scale: GlyphScale;
  font: string;
}

export const DEFAULT_STYLE: DrawStyle = {
  fontSize: 12,
  scale: { symbol: 1.4, circled: 1.35 },
  font: "Segoe UI Symbol",
};

async function currentSlide(context: PowerPoint.RequestContext): Promise<PowerPoint.Slide> {
  const sel = context.presentation.getSelectedSlides();
  sel.load("items");
  await context.sync();
  return sel.items[0] ?? context.presentation.slides.getItemAt(0);
}

/** 슬라이드 크기(pt). PowerPointApi 1.10 미만이면 16:9 기본값(960×540). */
async function slideSize(context: PowerPoint.RequestContext): Promise<{ width: number; height: number }> {
  if (Office.context.requirements.isSetSupported("PowerPointApi", "1.10")) {
    const ps = context.presentation.pageSetup;
    ps.load("slideWidth,slideHeight");
    await context.sync();
    return { width: ps.slideWidth, height: ps.slideHeight };
  }
  return { width: 960, height: 540 };
}

function setupText(tf: PowerPoint.TextFrame, item: Item, style: DrawStyle) {
  tf.leftMargin = 0;
  tf.rightMargin = 0;
  tf.topMargin = 0;
  tf.bottomMargin = 0;
  tf.wordWrap = false;
  tf.autoSizeSetting = PowerPoint.ShapeAutoSize.autoSizeNone;
  tf.verticalAlignment = PowerPoint.TextVerticalAlignment.middle;
  const tr = tf.textRange;
  tr.text = cellText(item.cell);
  tr.font.name = style.font;
  tr.font.size = style.fontSize;
  tr.font.color = "#000000";
  tr.paragraphFormat.horizontalAlignment =
    item.kind === "cell" ? PowerPoint.ParagraphHorizontalAlignment.center : PowerPoint.ParagraphHorizontalAlignment.left;
  // 기호 크기 보정: 배율이 1이 아닌 조각만 글자 크기 변경
  let pos = 0;
  for (const run of item.cell.runs) {
    if (run.scale !== 1) tr.getSubstring(pos, run.text.length).font.size = Math.round(style.fontSize * run.scale * 2) / 2;
    pos += run.text.length;
  }
}

/** 기입틀 도형을 그리고 그룹으로 묶어 태그를 단다. */
async function drawFcf(
  context: PowerPoint.RequestContext,
  slide: PowerPoint.Slide,
  data: FcfData,
  style: DrawStyle,
  at: { left: number; top: number },
): Promise<PowerPoint.Shape> {
  const { items } = layoutFcf(data, style.fontSize, style.scale);
  const shapes: PowerPoint.Shape[] = [];
  for (const it of items) {
    const box = { left: at.left + it.left, top: at.top + it.top, width: it.width, height: it.height };
    let s: PowerPoint.Shape;
    if (it.kind === "cell") {
      s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.rectangle, box);
      s.fill.setSolidColor("#FFFFFF");
      s.lineFormat.color = "#000000";
      s.lineFormat.weight = 0.75;
    } else {
      s = slide.shapes.addTextBox(cellText(it.cell), box);
      s.fill.clear();
      s.lineFormat.visible = false;
    }
    s.name = CELL_PREFIX + it.role;
    setupText(s.textFrame, it, style);
    shapes.push(s);
  }
  await context.sync();

  const group = slide.shapes.addGroup(shapes);
  group.name = GROUP_NAME;
  group.tags.add(TAG_KEY, serialize(data));
  await context.sync();
  return group;
}

/** 데이텀 피처 기호: 네모(문자) + 지시선 + 삼각형 */
async function drawDatum(
  context: PowerPoint.RequestContext,
  slide: PowerPoint.Slide,
  data: DatumSymbolData,
  style: DrawStyle,
  at: { left: number; top: number },
): Promise<PowerPoint.Shape> {
  const L = layoutDatumSymbol(style.fontSize);
  const box = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.rectangle, {
    left: at.left + L.box.left, top: at.top + L.box.top, width: L.box.width, height: L.box.height,
  });
  box.name = "KJ_DATUM:box";
  box.fill.setSolidColor("#FFFFFF");
  box.lineFormat.color = "#000000";
  box.lineFormat.weight = 0.75;
  const tf = box.textFrame;
  tf.leftMargin = 0; tf.rightMargin = 0; tf.topMargin = 0; tf.bottomMargin = 0;
  tf.wordWrap = false;
  tf.verticalAlignment = PowerPoint.TextVerticalAlignment.middleCentered;
  tf.textRange.text = data.letter.trim();
  tf.textRange.font.name = style.font;
  tf.textRange.font.size = style.fontSize;
  tf.textRange.font.color = "#000000";
  tf.textRange.paragraphFormat.horizontalAlignment = PowerPoint.ParagraphHorizontalAlignment.center;

  const line = slide.shapes.addLine(PowerPoint.ConnectorType.straight, {
    left: at.left + L.line.x, top: at.top + L.line.y1, width: 0, height: L.line.y2 - L.line.y1,
  });
  line.name = "KJ_DATUM:line";
  line.lineFormat.color = "#000000";
  line.lineFormat.weight = 0.75;

  const tri = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.triangle, {
    left: at.left + L.triangle.left, top: at.top + L.triangle.top, width: L.triangle.width, height: L.triangle.height,
  });
  tri.name = "KJ_DATUM:triangle";
  if (data.filled) tri.fill.setSolidColor("#000000");
  else tri.fill.setSolidColor("#FFFFFF");
  tri.lineFormat.color = "#000000";
  tri.lineFormat.weight = 0.75;
  await context.sync();

  const group = slide.shapes.addGroup([box, line, tri]);
  group.name = DATUM_GROUP;
  group.tags.add(DATUM_TAG_KEY, serializeDatum(data));
  await context.sync();
  return group;
}

/** 슬라이드에 있는 광진 도형들의 위치 */
async function existingRects(context: PowerPoint.RequestContext, slide: PowerPoint.Slide): Promise<Rect[]> {
  const shapes = slide.shapes;
  shapes.load("items/name,items/left,items/top,items/width,items/height");
  await context.sync();
  return shapes.items
    .filter((s) => s.name.startsWith("KJ_"))
    .map((s) => ({ left: s.left, top: s.top, width: s.width, height: s.height }));
}

/** 선택한 도형(없으면 null). 그룹 안 칸을 선택했으면 그 그룹을 돌려준다. */
async function selectedTopShape(context: PowerPoint.RequestContext): Promise<PowerPoint.Shape | null> {
  const sel = context.presentation.getSelectedShapes();
  sel.load("items/id,items/name,items/level,items/left,items/top,items/width,items/height");
  await context.sync();
  const s = sel.items[0];
  if (!s) return null;
  if (s.level > 0) {
    const parent = s.parentGroup;
    parent.load("id,name,level,left,top,width,height");
    await context.sync();
    return parent;
  }
  return s;
}

async function findPlace(context: PowerPoint.RequestContext, slide: PowerPoint.Slide, size: { width: number; height: number }) {
  const existing = await existingRects(context, slide);
  const anchor = await selectedTopShape(context).catch(() => null);
  const start = anchor ? { left: anchor.left, top: anchor.top + anchor.height + 8 } : { left: 100, top: 100 };
  return placeNew(size, existing, { start, gap: 8, slide: await slideSize(context) });
}

/** 새 기입틀 삽입. 선택한 도형이 있으면 그 아래, 없으면 빈 자리. */
export async function insertFcf(data: FcfData, style: DrawStyle = DEFAULT_STYLE): Promise<void> {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const { width, height } = layoutFcf(data, style.fontSize, style.scale);
    const pos = await findPlace(context, slide, { width, height });
    await drawFcf(context, slide, data, style, pos);
  });
}

export async function insertDatumSymbol(data: DatumSymbolData, style: DrawStyle = DEFAULT_STYLE): Promise<void> {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const { width, height } = layoutDatumSymbol(style.fontSize);
    const pos = await findPlace(context, slide, { width, height });
    await drawDatum(context, slide, data, style, pos);
  });
}

export type LoadedShape =
  | ({ kind: "fcf"; groupId: string } & MergeResult)
  | { kind: "datum"; groupId: string; data: DatumSymbolData };

/** 선택한 광진 도형을 읽는다. 광진 도형이 아니면 null. */
export async function loadSelected(): Promise<LoadedShape | null> {
  return PowerPoint.run(async (context) => {
    const top = await selectedTopShape(context);
    if (!top) return null;
    const fcfTag = top.tags.getItemOrNullObject(TAG_KEY);
    const datumTag = top.tags.getItemOrNullObject(DATUM_TAG_KEY);
    fcfTag.load("value");
    datumTag.load("value");
    await context.sync();

    if (!datumTag.isNullObject) {
      const saved = deserializeDatum(datumTag.value);
      if (!saved) return null;
      // 슬라이드 글자 우선
      const inner = top.group.shapes;
      inner.load("items/name");
      await context.sync();
      const boxShape = inner.items.find((s) => s.name === "KJ_DATUM:box");
      if (boxShape) {
        const tr = boxShape.textFrame.textRange;
        tr.load("text");
        await context.sync();
        if (/^[A-Z]{1,2}$/.test(tr.text.trim())) saved.letter = tr.text.trim();
      }
      return { kind: "datum", groupId: top.id, data: saved };
    }
    if (fcfTag.isNullObject) return null;
    const saved = deserialize(fcfTag.value);
    if (!saved) return null;

    const inner = top.group.shapes;
    inner.load("items/name");
    await context.sync();
    const frames = inner.items
      .filter((s) => s.name.startsWith(CELL_PREFIX))
      .map((s) => ({ role: s.name.slice(CELL_PREFIX.length) as CellRole, range: s.textFrame.textRange }));
    frames.forEach((f) => f.range.load("text"));
    await context.sync();
    const texts = Object.fromEntries(frames.map((f) => [f.role, f.range.text]));
    return { kind: "fcf", groupId: top.id, ...mergeSlideText(saved, texts) };
  });
}

/** 기존 도형을 같은 위치에 새 내용으로 교체 */
async function replaceAt(groupId: string, draw: (c: PowerPoint.RequestContext, s: PowerPoint.Slide, at: { left: number; top: number }) => Promise<unknown>) {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const old = slide.shapes.getItemOrNullObject(groupId);
    old.load("left,top");
    await context.sync();
    if (old.isNullObject) throw new Error("교체할 도형을 찾지 못했습니다. 다시 선택하고 [불러오기]를 누르세요.");
    const at = { left: old.left, top: old.top };
    old.delete();
    await context.sync();
    await draw(context, slide, at);
  });
}

export const replaceFcf = (groupId: string, data: FcfData, style: DrawStyle = DEFAULT_STYLE) =>
  replaceAt(groupId, (c, s, at) => drawFcf(c, s, data, style, at));

export const replaceDatumSymbol = (groupId: string, data: DatumSymbolData, style: DrawStyle = DEFAULT_STYLE) =>
  replaceAt(groupId, (c, s, at) => drawDatum(c, s, data, style, at));

/**
 * 특수기호를 글자 커서 위치에 넣는다(선택한 글자가 있으면 바꿈).
 * 커서가 없으면 새 글자 상자로 넣는다. 반환: "cursor" | "textbox"
 */
export async function insertSymbolText(glyph: string, style: DrawStyle = DEFAULT_STYLE): Promise<"cursor" | "textbox"> {
  return PowerPoint.run(async (context) => {
    const tr = context.presentation.getSelectedTextRangeOrNullObject();
    tr.load("text");
    await context.sync();
    if (!tr.isNullObject) {
      tr.text = glyph;
      await context.sync();
      return "cursor";
    }
    const slide = await currentSlide(context);
    const size = { width: Math.round(style.fontSize * 2.4), height: Math.round(style.fontSize * 1.6) };
    const pos = await findPlace(context, slide, size);
    const s = slide.shapes.addTextBox(glyph, { ...pos, ...size });
    s.name = "KJ_SYM";
    s.textFrame.textRange.font.name = style.font;
    s.textFrame.textRange.font.size = style.fontSize;
    s.textFrame.textRange.font.color = "#000000";
    await context.sync();
    return "textbox";
  });
}
