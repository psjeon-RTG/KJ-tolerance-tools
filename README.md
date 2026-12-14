# kj-tolerance-tools

광진 자체 GD&T·공차 도구. 애드인 2개를 따로 배포한다.

| 애드인 | 프로그램 | 매니페스트 | 설치 가이드 |
| --- | --- | --- | --- |
| KJ GD&T Studio (FCF·데이텀·특수기호) | PowerPoint | `docs/kj-fcf.xml` | [INSTALL_ko.md](INSTALL_ko.md), `install/` |
| KJ Fit Studio (끼워맞춤·GD&T 계산) | 엑셀 | `docs/kj-fit.xml` | [INSTALL_ko.md](INSTALL_ko.md), `install-fit/` |

두 애드인은 같은 저장소의 계산 코어(`src/core/`)를 공유한다.

## 설치(배포 방식)
`install.bat`가 `C:\KJAddin`에 매니페스트를 넣고 네트워크 공유(`\\PC이름\KJAddin`)로 열어 Office **신뢰할 수 있는 추가 기능 카탈로그**로 등록한다. 사용자는 Office [공유 폴더] 탭에서 한 번 추가(재시작 후 유지). 공유를 만들 때 PC 관리자 권한 필요. 자세한 내용은 [INSTALL_ko.md](INSTALL_ko.md).
배치 파일은 CP949·CRLF로 저장한다.

## 현재 상태: 0.12.1
- PowerPoint [GD&T] 탭: FCF(단일·복합·다중 단일, 최대 8행), 크기 치수 행·주석, 데이텀 형체 기호(8방향), 데이텀 타겟, 특수기호 50여 종(ST·CF 육각형, △ 동적 윤곽), 재편집(불러오기·적용), 이미지 복사
- 엑셀 [KJ Fit] 탭: ISO 286 끼워맞춤(≤500 mm)·일괄 계산·수동, 재료조건·위치도, 공차 변환, Floating/Fixed, 누적공차(수식 표), 홀/핀 간섭
- 좌우·대각선 데이텀 방향은 도형 회전(PowerPointApi 1.10) 필요 → 미지원 PC에서는 잠금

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
