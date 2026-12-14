/**
 * 기입틀 ↔ PowerPoint 도형.
 * - 칸마다 사각형 도형 1개, 전체를 그룹으로 묶고 그룹 태그(KJ_FCF)에 입력값(JSON) 저장
 * - 재편집 시 칸 이름(KJ_FCF:역할)으로 슬라이드 글자를 읽어 저장값과 합침(슬라이드 글자 우선)
 */
import {
  TAG_KEY,
  cellText,
  cellsOf,
  deserialize,
  mergeSlideText,
  serialize,
  type Cell,
  type FcfData,
  type GlyphScale,
  type MergeResult,
} from "../core/fcf";
import { layoutCells, placeNew, type Rect } from "../core/layout";

export const GROUP_NAME = "KJ_FCF";
const CELL_PREFIX = "KJ_FCF:";

export interface DrawStyle {
  fontSize: number;
  scale: GlyphScale;
  font: string;
}

export const DEFAULT_STYLE: DrawStyle = {
  fontSize: 12,
  scale: { symbol: 1.4, circled: 1.25 },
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

/** 칸 도형을 그리고 그룹으로 묶어 태그를 단다. */
async function draw(
  context: PowerPoint.RequestContext,
  slide: PowerPoint.Slide,
  data: FcfData,
  style: DrawStyle,
  at: { left: number; top: number },
): Promise<PowerPoint.Shape> {
  const cells = cellsOf(data, style.scale);
  const { boxes, height } = layoutCells(cells, style.fontSize);
  const shapes: PowerPoint.Shape[] = [];

  cells.forEach((cell: Cell, i) => {
    const b = boxes[i];
    const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.rectangle, {
      left: at.left + b.left,
      top: at.top,
      width: b.width,
      height,
    });
    s.name = CELL_PREFIX + cell.role;
    s.fill.setSolidColor("#FFFFFF");
    s.lineFormat.color = "#000000";
    s.lineFormat.weight = 0.75;
    const tf = s.textFrame;
    tf.leftMargin = 0;
    tf.rightMargin = 0;
    tf.topMargin = 0;
    tf.bottomMargin = 0;
    tf.wordWrap = false;
    tf.autoSizeSetting = PowerPoint.ShapeAutoSize.autoSizeNone;
    tf.verticalAlignment = PowerPoint.TextVerticalAlignment.middleCentered;
    const tr = tf.textRange;
    tr.text = cellText(cell);
    tr.font.name = style.font;
    tr.font.size = style.fontSize;
    tr.font.color = "#000000";
    tr.paragraphFormat.horizontalAlignment = PowerPoint.ParagraphHorizontalAlignment.center;
    // 기호 크기 보정: 배율이 1이 아닌 조각만 글자 크기 변경
    let pos = 0;
    for (const run of cell.runs) {
      if (run.scale !== 1) tr.getSubstring(pos, run.text.length).font.size = Math.round(style.fontSize * run.scale * 2) / 2;
      pos += run.text.length;
    }
    shapes.push(s);
  });
  await context.sync();

  const group = slide.shapes.addGroup(shapes);
  group.name = GROUP_NAME;
  group.tags.add(TAG_KEY, serialize(data));
  await context.sync();
  return group;
}

/** 슬라이드에 있는 기입틀(광진 도구로 만든 도형)들의 위치 */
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

/** 새 기입틀 삽입. 선택한 도형이 있으면 그 아래, 없으면 빈 자리. */
export async function insertFcf(data: FcfData, style: DrawStyle = DEFAULT_STYLE): Promise<void> {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const existing = await existingRects(context, slide);
    const anchor = await selectedTopShape(context).catch(() => null);
    const { width, height } = layoutCells(cellsOf(data, style.scale), style.fontSize);
    const start = anchor ? { left: anchor.left, top: anchor.top + anchor.height + 8 } : { left: 100, top: 100 };
    const pos = placeNew({ width, height }, existing, { start, gap: 8, slide: await slideSize(context) });
    await draw(context, slide, data, style, pos);
  });
}

export interface LoadedFcf extends MergeResult {
  groupId: string;
}

/** 선택한 기입틀을 읽는다. 광진 기입틀이 아니면 null. */
export async function loadSelectedFcf(): Promise<LoadedFcf | null> {
  return PowerPoint.run(async (context) => {
    const top = await selectedTopShape(context);
    if (!top) return null;
    const tag = top.tags.getItemOrNullObject(TAG_KEY);
    tag.load("value");
    await context.sync();
    if (tag.isNullObject) return null;
    const saved = deserialize(tag.value);
    if (!saved) return null;

    const inner = top.group.shapes;
    inner.load("items/name");
    await context.sync();
    const frames = inner.items
      .filter((s) => s.name.startsWith(CELL_PREFIX))
      .map((s) => ({ role: s.name.slice(CELL_PREFIX.length) as Cell["role"], range: s.textFrame.textRange }));
    frames.forEach((f) => f.range.load("text"));
    await context.sync();
    const texts = Object.fromEntries(frames.map((f) => [f.role, f.range.text]));
    return { groupId: top.id, ...mergeSlideText(saved, texts) };
  });
}

/** 기존 기입틀을 같은 위치에 새 내용으로 교체 */
export async function replaceFcf(groupId: string, data: FcfData, style: DrawStyle = DEFAULT_STYLE): Promise<void> {
  await PowerPoint.run(async (context) => {
    const slide = await currentSlide(context);
    const old = slide.shapes.getItemOrNullObject(groupId);
    old.load("left,top");
    await context.sync();
    if (old.isNullObject) throw new Error("교체할 기입틀을 찾지 못했습니다. 기입틀을 다시 선택하고 [불러오기]를 누르세요.");
    const at = { left: old.left, top: old.top };
    old.delete();
    await context.sync();
    await draw(context, slide, data, style, at);
  });
}
