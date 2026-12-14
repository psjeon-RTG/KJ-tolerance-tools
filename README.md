# kj-tolerance-tools

광진 자체 GD&T·공차 도구. 애드인 2개를 따로 배포한다.

| 애드인 | 프로그램 | 매니페스트 | 설치 가이드 |
| --- | --- | --- | --- |
| KJ GD&T Studio (기입틀·데이텀·특수기호) | PowerPoint | `docs/kj-fcf.xml` | [INSTALL_FCF_ko.md](INSTALL_FCF_ko.md) |
| KJ Fit Studio (ISO 286 끼워맞춤 계산) | 엑셀 | `docs/kj-fit.xml` | `install-fit/README_ko.txt` |

두 애드인은 같은 저장소의 계산 코어(`src/core/`)를 공유한다.

## 간편 설치(관리자 권한 불필요)
PowerPoint: `install/` + `docs/kj-fcf.xml`, 엑셀: `install-fit/` + `docs/kj-fit.xml`. 각 폴더의 `install.bat` + 매니페스트 을 한 폴더에 넣어 압축해 배포한다. 사용자는 `install.bat` 더블클릭 → PowerPoint 실행.
현재 사용자 레지스트리(HKCU `…\Office\16.0\WEF\Developer`)에 매니페스트 경로를 등록하는 사이드로드 방식이다(Microsoft 문서상 개발·시험용). 배치 파일은 CP949·CRLF로 저장한다.

## 현재 상태: 0.11.0 (리본 전용 탭 · 엑셀: 끼워맞춤·재료조건·위치도·공차 변환·Fixed/Floating·누적공차·홀/핀 간섭)
- 기입틀(FCF): 규격별 기호 세트(ASME 12종, ISO 14종), 공차·데이텀 수정기호, 입력 검사, 미리보기
- 구조: 단일 / 복합(기호 1칸, 2행) / 단일 2개
- 크기 치수 행(Ø10±0.1, 편측 +/−), 앞·뒤·오른쪽·아래 주석(2X, THRU, SEP REQT 등)
- 데이텀 형체 기호: 삼각형 위치 8방향, 연결선 길이, 문자 수평 유지(ASME 채움 고정, ISO 채움 선택)
- 데이텀 타겟 기호: 영역 크기(Ø/□), 타겟 문자(A1), 연결선 길이·8방향, 실선/점선, 끝단(없음/점/화살표)
- 좌우·대각선 방향 일부는 도형 회전(PowerPointApi 1.10) 필요 → 미지원 PC에서는 해당 방향 잠금
- 특수기호 50종(공통/ASME/ISO) 커서 위치 삽입
- 여러 개 삽입(겹침 방지), 재편집(슬라이드 글자 우선), 기호 크기 보정

## 계획(1단계)
| 단위 | 내용 | 프로그램 |
| --- | --- | --- |
| M0 | 기반 구성(빌드·테스트·CI·매니페스트·테마) | 공통 |
| M1 | 기입틀(FCF) 작성·재편집, 여러 개 삽입 | PowerPoint |
| M2 | 데이텀·특수기호·2행 기입틀·주석 | PowerPoint |
| M3 | ISO 286 계산 코어 + 테스트 (`src/core/iso286.ts`, ≤500 mm, 완료) | 공통 |
| M4 | 끼워맞춤 작업창(결과를 셀에 기록·일괄 계산), 매니페스트·설치 파일 (완료) | 엑셀 |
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
