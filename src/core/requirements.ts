/** 기능별로 필요한 PowerPointApi 최소 버전. 근거: Microsoft Learn PowerPoint 요구 집합 문서. */
export const FEATURE_REQUIREMENTS = {
  /** 도형 삽입(addGeometricShape, addTextBox) */
  shapes: "1.4",
  /** 선택한 슬라이드·도형 읽기(getSelectedSlides, getSelectedShapes) */
  selection: "1.5",
  /** 도형 태그(Shape.tags) — 재편집 데이터 저장 */
  tags: "1.3",
  /** 그룹화(addGroup), 표(addTable) */
  groupAndTable: "1.8",
  /** 도형 회전(Shape.rotation) — 데이텀 기호 좌우·대각선 방향 */
  rotation: "1.10",
} as const;

/** 없어도 기본 기능은 되는 항목(지원 안 하면 일부 옵션만 잠김) */
export const OPTIONAL_FEATURES: Feature[] = ["rotation"];

export type Feature = keyof typeof FEATURE_REQUIREMENTS;

export interface FeatureStatus {
  feature: Feature;
  minVersion: string;
  supported: boolean;
}

/** isSetSupported 를 주입받아 기능별 지원 여부를 계산한다(Office 없이 테스트 가능). */
export function checkFeatures(isSupported: (version: string) => boolean): FeatureStatus[] {
  return (Object.keys(FEATURE_REQUIREMENTS) as Feature[]).map((feature) => {
    const minVersion = FEATURE_REQUIREMENTS[feature];
    return { feature, minVersion, supported: isSupported(minVersion) };
  });
}

/** 1단계 전체 기능을 쓰려면 모든 기능이 지원되어야 한다. */
export function allSupported(statuses: FeatureStatus[]): boolean {
  return statuses.every((s) => s.supported || OPTIONAL_FEATURES.includes(s.feature));
}
