# 설치 요약 (KJ GD&T Studio · KJ Fit Studio)

자세한 그림 설명은 설치 가이드 PDF(`KJ-GDT-Studio_설치가이드.pdf`, `KJ-Fit-Studio_설치가이드.pdf`, zip과 별도 파일로 배포)를 본다. 설치 중에는 PowerPoint를 닫아야 하므로 PDF로 배포한다.
사용법은 사용 가이드 PDF(`…_사용가이드.pdf`, 각 zip 안에 포함)를 본다.

## 방식
`install.bat`가 이 PC에 `C:\KJAddin` 폴더를 만들어 매니페스트(xml)를 넣고, 그 폴더를 네트워크 공유(`\\PC이름\KJAddin`, 읽기 전용)로 연 뒤
Office의 **신뢰할 수 있는 추가 기능 카탈로그**로 등록한다. 사용자는 Office에서 [공유 폴더] 탭으로 한 번 추가한다. 재시작해도 유지된다.
PowerPoint용과 엑셀용은 같은 폴더·같은 카탈로그를 함께 쓴다.

- 필요: Windows + Microsoft 365, 인터넷 연결(작업창을 GitHub Pages에서 불러옴), 공유를 만들 때 PC 관리자 권한(확인 창 [예])
- 배포 파일: `KJ-GDT-Studio-setup.zip`(install/ + docs/kj-fcf.xml), `KJ-Fit-Studio-setup.zip`(install-fit/ + docs/kj-fit.xml)

## 설치
1. PowerPoint(또는 엑셀)를 모두 닫는다.
2. zip을 [모두 풀기] → 풀린 폴더의 `install.bat` 실행 → 공유 확인 창 [예] → "설치 완료" 확인.
   - 더블클릭해도 반응이 없으면 폴더 주소창에 `cmd` → 검은 창에 `install.bat`.
   - 자동 공유가 실패하면 `C:\KJAddin` 우클릭 → 속성 → 공유 탭 → 공유 → 공유 후 `install.bat` 다시 실행.
3. Office 실행 → 삽입 → 추가 기능 → 고급(내 추가 기능) → **[공유 폴더]** 탭 → 애드인 선택 → 추가.
4. 리본 [GD&T](PowerPoint) / [KJ Fit](엑셀) 탭 확인.

## 업데이트
- 작업창 기능: 자동(main 병합 → GitHub Pages, 웹 캐시 최대 약 10분). 재설치 불필요.
- 리본 버튼·이름이 바뀌는 업데이트(매니페스트 변경): 새 zip으로 `install.bat` 다시 실행 → Office 재시작. 버튼이 안 바뀌면 캐시 삭제.

## 제거
`uninstall.bat` 실행. 두 애드인을 모두 지우면 카탈로그 등록과 공유도 해제한다(확인 창 [예]). `C:\KJAddin` 폴더는 남긴다.

## Office 추가 기능 캐시 삭제
Office(PowerPoint·Word·Excel·Outlook) 모두 종료 → 파일 탐색기 주소창 `%LOCALAPPDATA%\Microsoft\Office\16.0\Wef` → 안의 내용 삭제 → Office 실행 → [공유 폴더]에서 다시 추가.

## 배치 파일 수정 시
`*.bat`, `README_ko.txt`는 CP949·CRLF로 저장한다(`.gitattributes`에서 binary 처리).
