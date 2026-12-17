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
  TARGET_TAG_KEY,
  deserializeDatum,
  deserializeTarget,
  serializeDatum,
  serializeTarget,
  targetSizeText,
  type DatumSymbolData,
  type DatumTargetData,
} from "../core/datumSymbol";
import { LINE_W, datumFeaturePrims, datumTargetPrims, lineBars, needsRotation, normalize, rotationFor, type Prim } from "../core/annot";
import { layoutFcf, placeNew, type Item, type Rect } from "../core/layout";
import { layoutNumberCircles } from "../core/numberCircles";

export const GROUP_NAME = "KJ_FCF";
const CELL_PREFIX = "KJ_FCF:";
const DATUM_GROUP = "KJ_DATUM";
const TARGET_GROUP = "KJ_DTGT";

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

export const rotationSupported = () => Office.context.requirements.isSetSupported("PowerPointApi", "1.10");

function plainText(tf: PowerPoint.TextFrame, text: string, style: DrawStyle) {
  tf.leftMargin = 0; tf.rightMargin = 0; tf.topMargin = 0; tf.bottomMargin = 0;
  tf.wordWrap = false;
  tf.autoSizeSetting = PowerPoint.ShapeAutoSize.autoSizeNone;
  tf.verticalAlignment = PowerPoint.TextVerticalAlignment.middleCentered;
  tf.textRange.text = text;
  tf.textRange.font.name = style.font;
  tf.textRange.font.size = style.fontSize;
  tf.textRange.font.color = "#000000";
  tf.textRange.paragraphFormat.horizontalAlignment = PowerPoint.ParagraphHorizontalAlignment.center;
}

function outline(s: PowerPoint.Shape) {
  s.lineFormat.color = "#000000";
  s.lineFormat.weight = LINE_W;
}

/** 수평·수직 실선은 가는 사각형으로 그린다(선 도형 폭 0 문제 회피) */
function solidBar(slide: PowerPoint.Slide, x: number, y: number, w: number, h: number, name: string) {
  const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.rectangle, { left: x, top: y, width: Math.max(w, LINE_W), height: Math.max(h, LINE_W) });
  s.name = name;
  s.fill.setSolidColor("#000000");
  s.lineFormat.visible = false;
  return s;
}

/** 기본 요소 → PowerPoint 도형 */
function drawPrims(slide: PowerPoint.Slide, prims: Prim[], at: { left: number; top: number }, style: DrawStyle): PowerPoint.Shape[] {
  const X = (v: number) => at.left + v;
  const Y = (v: number) => at.top + v;
  const out: PowerPoint.Shape[] = [];
  for (const p of prims) {
    switch (p.type) {
      case "rect": {
        const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.rectangle, { left: X(p.x), top: Y(p.y), width: p.w, height: p.h });
        s.name = p.name;
        s.fill.setSolidColor(p.fill);
        if (p.stroke) outline(s); else s.lineFormat.visible = false;
        if (p.text !== undefined) plainText(s.textFrame, p.text, style);
        out.push(s);
        break;
      }
      case "ellipse": {
        const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.ellipse, { left: X(p.x), top: Y(p.y), width: p.w, height: p.h });
        s.name = p.name;
        s.fill.setSolidColor("#FFFFFF");
        outline(s);
        out.push(s);
        break;
      }
      case "text": {
        const s = slide.shapes.addTextBox(p.text, { left: X(p.x), top: Y(p.y), width: p.w, height: p.h });
        s.name = p.name;
        s.fill.clear();
        s.lineFormat.visible = false;
        plainText(s.textFrame, p.text, style);
        out.push(s);
        break;
      }
      case "dot": {
        const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.ellipse, { left: X(p.cx - p.r), top: Y(p.cy - p.r), width: p.r * 2, height: p.r * 2 });
        s.name = p.name;
        s.fill.setSolidColor("#000000");
        s.lineFormat.visible = false;
        out.push(s);
        break;
      }
      case "line": {
        // 선 도형(addLine)은 쓰지 않는다: 사용자 PowerPoint의 기본 선 서식(화살표 등)이 붙을 수 있음
        const bars = lineBars(p);
        bars.forEach((b, k) => {
          const name = bars.length > 1 ? `${p.name}:${k + 1}` : p.name;
          const vertical = b.angle === 90 || b.angle === 270;
          const s = vertical
            ? solidBar(slide, X(b.cx - LINE_W / 2), Y(b.cy - b.len / 2), LINE_W, b.len, name)
            : solidBar(slide, X(b.cx - b.len / 2), Y(b.cy - LINE_W / 2), b.len, LINE_W, name);
          if (!vertical && b.angle % 180 !== 0) s.rotation = b.angle;
          out.push(s);
        });
        break;
      }
      case "triangle": {
        const box = { left: X(p.cx - p.w / 2), top: Y(p.cy - p.h / 2), width: p.w, height: p.h };
        let s: PowerPoint.Shape;
        if (p.apex === "D") s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.flowChartMerge, box);
        else {
          s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.triangle, box);
          if (p.apex !== "U") s.rotation = rotationFor(p.apex);
        }
        s.name = p.name;
        s.fill.setSolidColor(p.filled ? "#000000" : "#FFFFFF");
        outline(s);
        out.push(s);
        break;
      }
    }
  }
  return out;
}

async function drawGroup(
  context: PowerPoint.RequestContext,
  slide: PowerPoint.Slide,
  prims: Prim[],
  at: { left: number; top: number },
  style: DrawStyle,
  groupName: string,
  tag: [string, string],
): Promise<PowerPoint.Shape> {
  if (!rotationSupported() && prims.some(needsRotation))
    throw new Error("이 방향은 도형 회전(PowerPointApi 1.10)이 필요한데, 이 PowerPoint는 지원하지 않습니다. 위·아래 방향을 쓰세요.");
  const shapes = drawPrims(slide, prims, at, style);
  await context.sync();
  const group = slide.shapes.addGroup(shapes);
  group.name = groupName;
  group.tags.add(tag[0], tag[1]);
  await context.sync();
  return group;
}

const featurePrims = (d: DatumSymbolData, style: DrawStyle) => normalize(datumFeaturePrims(d, style.fontSize));
const targetPrims = (d: DatumTargetData, style: DrawStyle) =>
  normalize(datumTargetPrims({ sizeText: targetSizeText(d), label: d.label, dir: d.dir, leader: d.leader, dashed: d.dashed, end: d.end }, style.fontSize));

const drawDatum = (c: PowerPoint.RequestContext, s: PowerPoint.Slide, d: DatumSymbolData, style: DrawStyle, at: { left: number; top: number }) =>
  drawGroup(c, s, featurePrims(d, style).prims, at, style, DATUM_GROUP, [DATUM_TAG_KEY, serializeDatum(d)]);
const drawTarget = (c: PowerPoint.RequestContext, s: PowerPoint.Slide, d: DatumTargetData, style: DrawStyle, at: { left: number; top: number }) =>
  drawGroup(c, s, targetPrims(d, style).prims, at, style, TARGET_GROUP, [TARGET_TAG_KEY, serializeTarget(d)]);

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
    const { width, height } = featurePrims(data, style);
    const pos = await findPlace(context, slide, { width, height });
    await drawDatum(context, slide, data, style, pos);
  });
}

export async function insertDatumTarget(data: DatumTargetData, style: DrawStyle = DEFAULT_STYLE): Promise<void> {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const { width, height } = targetPrims(data, style);
    const pos = await findPlace(context, slide, { width, height });
    await drawTarget(context, slide, data, style, pos);
  });
}

export type LoadedShape =
  | ({ kind: "fcf"; groupId: string } & MergeResult)
  | { kind: "datum"; groupId: string; data: DatumSymbolData }
  | { kind: "target"; groupId: string; data: DatumTargetData };

/** 그룹 안 도형 이름 → 글자 */
async function innerTexts(context: PowerPoint.RequestContext, top: PowerPoint.Shape, want: string[] | ((name: string) => boolean)): Promise<Record<string, string>> {
  const pick = typeof want === "function" ? want : (name: string) => want.includes(name);
  const inner = top.group.shapes;
  inner.load("items/name");
  await context.sync();
  const found = inner.items.filter((s) => pick(s.name)).map((s) => ({ name: s.name, tr: s.textFrame.textRange }));
  found.forEach((f) => f.tr.load("text"));
  await context.sync();
  return Object.fromEntries(found.map((f) => [f.name, f.tr.text.trim()]));
}

/** 선택한 광진 도형을 읽는다. 광진 도형이 아니면 null. */
export async function loadSelected(): Promise<LoadedShape | null> {
  return PowerPoint.run(async (context) => {
    const top = await selectedTopShape(context);
    if (!top) return null;
    const fcfTag = top.tags.getItemOrNullObject(TAG_KEY);
    const datumTag = top.tags.getItemOrNullObject(DATUM_TAG_KEY);
    const targetTag = top.tags.getItemOrNullObject(TARGET_TAG_KEY);
    fcfTag.load("value");
    datumTag.load("value");
    targetTag.load("value");
    await context.sync();

    if (!datumTag.isNullObject) {
      const saved = deserializeDatum(datumTag.value);
      if (!saved) return null;
      // 슬라이드 글자 우선
      const t = await innerTexts(context, top, ["KJ_DATUM:box"]);
      if (/^[A-Z]{1,2}$/.test(t["KJ_DATUM:box"] ?? "")) saved.letter = t["KJ_DATUM:box"];
      return { kind: "datum", groupId: top.id, data: saved };
    }
    if (!targetTag.isNullObject) {
      const saved = deserializeTarget(targetTag.value);
      if (!saved) return null;
      const t = await innerTexts(context, top, ["KJ_DTGT:size", "KJ_DTGT:label"]);
      if (t["KJ_DTGT:label"]) saved.label = t["KJ_DTGT:label"];
      const sz = t["KJ_DTGT:size"];
      if (sz !== undefined) {
        const m = /^(Ø|□)?\s*(\d+(?:\.\d+)?)?$/.exec(sz);
        if (m) { saved.sizePrefix = m[1] ?? ""; saved.size = m[2] ?? ""; }
      }
      return { kind: "target", groupId: top.id, data: saved };
    }
    if (fcfTag.isNullObject) return null;
    const saved = deserialize(fcfTag.value);
    if (!saved) return null;

    const byName = await innerTexts(context, top, (name) => name.startsWith(CELL_PREFIX));
    const texts = Object.fromEntries(Object.entries(byName).map(([name, t]) => [name.slice(CELL_PREFIX.length) as CellRole, t]));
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
    // 새 도형을 먼저 그린 뒤 예전 도형을 지운다(그리다 실패해도 원본이 남음)
    await draw(context, slide, at);
    old.delete();
    await context.sync();
  });
}

export const replaceFcf = (groupId: string, data: FcfData, style: DrawStyle = DEFAULT_STYLE) =>
  replaceAt(groupId, (c, s, at) => drawFcf(c, s, data, style, at));

export const replaceDatumSymbol = (groupId: string, data: DatumSymbolData, style: DrawStyle = DEFAULT_STYLE) =>
  replaceAt(groupId, (c, s, at) => drawDatum(c, s, data, style, at));

export const replaceDatumTarget = (groupId: string, data: DatumTargetData, style: DrawStyle = DEFAULT_STYLE) =>
  replaceAt(groupId, (c, s, at) => drawTarget(c, s, data, style, at));

/** 육각형 테두리 기호(ST·CF)를 새 도형으로 넣는다(글자는 도형 안 가운데) */
export async function insertHexSymbol(glyph: string, style: DrawStyle = DEFAULT_STYLE): Promise<void> {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const size = { width: Math.round(style.fontSize * 2.4), height: Math.round(style.fontSize * 1.35) };
    const pos = await findPlace(context, slide, size);
    const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.hexagon, { ...pos, ...size });
    s.name = "KJ_SYM_HEX";
    s.fill.clear();
    s.lineFormat.color = "#000000";
    s.lineFormat.weight = LINE_W;
    const tf = s.textFrame;
    tf.leftMargin = 0;
    tf.rightMargin = 0;
    tf.topMargin = 0;
    tf.bottomMargin = 0;
    tf.wordWrap = false;
    tf.verticalAlignment = PowerPoint.TextVerticalAlignment.middleCentered;
    tf.textRange.text = glyph;
    tf.textRange.paragraphFormat.horizontalAlignment = PowerPoint.ParagraphHorizontalAlignment.center;
    tf.textRange.font.name = style.font;
    tf.textRange.font.size = style.fontSize;
    tf.textRange.font.color = "#000000";
    await context.sync();
  });
}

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

/**
 * 분해도용 원형 번호 1~count를 슬라이드 가운데에 삽입.
 * 번호마다 원 도형 1개(글자 포함)라 하나씩 끌어 배치 가능. 배경 없음·검정 선·검정 글자.
 */
export async function insertNumberCircles(count: number, diameterMm: number, style: DrawStyle = DEFAULT_STYLE): Promise<void> {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const items = layoutNumberCircles(count, diameterMm, await slideSize(context));
    for (const c of items) {
      const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.ellipse, { left: c.left, top: c.top, width: c.size, height: c.size });
      s.name = `KJ_NUM:${c.n}`;
      s.fill.clear();
      s.lineFormat.color = "#000000";
      s.lineFormat.weight = LINE_W;
      const tf = s.textFrame;
      tf.leftMargin = 0;
      tf.rightMargin = 0;
      tf.topMargin = 0;
      tf.bottomMargin = 0;
      tf.wordWrap = false;
      tf.autoSizeSetting = PowerPoint.ShapeAutoSize.autoSizeNone;
      tf.verticalAlignment = PowerPoint.TextVerticalAlignment.middleCentered;
      tf.textRange.text = String(c.n);
      tf.textRange.paragraphFormat.horizontalAlignment = PowerPoint.ParagraphHorizontalAlignment.center;
      tf.textRange.font.name = style.font;
      tf.textRange.font.size = c.fontSize;
      tf.textRange.font.color = "#000000";
    }
    await context.sync();
  });
}
