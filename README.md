# kj-tolerance-tools

광진 자체 GD&T·공차 도구. 애드인 2개를 따로 배포한다.

| 애드인 | 프로그램 | 매니페스트 | 설치 가이드 |
| --- | --- | --- | --- |
| 광진 GD&T 기입틀 | PowerPoint | `docs/kj-fcf.xml` | [INSTALL_FCF_ko.md](INSTALL_FCF_ko.md) |
| 광진 공차 계산 | 엑셀 | (M4에서 추가) | (M4에서 추가) |

두 애드인은 같은 저장소의 계산 코어(`src/core/`)를 공유한다.

## 현재 상태: 0.2 (M0 기반 구성)
- 기입틀 애드인: 작업창 틀, 다크 테마 대응, 지원 기능 확인
- 시험용 애드인(0.1): `docs/kj-fcf-test.xml`, [INSTALL_TEST_ko.md](INSTALL_TEST_ko.md) — 함께 설치 가능(Id 다름)

## 계획(1단계)
| 단위 | 내용 | 프로그램 |
| --- | --- | --- |
| M0 | 기반 구성(빌드·테스트·CI·매니페스트·테마) | 공통 |
| M1 | 기입틀(FCF) 작성·재편집, 여러 개 삽입 | PowerPoint |
| M2 | 데이텀·특수기호·2행 기입틀·주석 | PowerPoint |
| M3 | ISO 286 계산 코어 + 테스트 | 공통 |
| M4 | 끼워맞춤 작업창(결과를 셀에 기록), 계산 애드인 매니페스트·설치 가이드 | 엑셀 |
| M5 | 사내 시범 배포 → v1.0 | — |

## 구조
- `src/core/` : 계산·데이터 모델(Office 의존 없음, 단위 테스트 대상)
- `src/ui/` : 작업창 화면
- `app/taskpane.html` : 작업창 원본 HTML
- `docs/app/` : 빌드 결과(GitHub Pages 서빙). **직접 수정 금지**, `npm run build` 로 생성
- `test/` : Vitest 테스트

## 개발
```
npm ci
npm run check   # 타입 검사 + 테스트 + 빌드
```
변경 후 `docs/app/` 빌드 결과도 함께 커밋한다(CI가 확인).
