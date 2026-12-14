KJ GD&T Studio (PowerPoint 애드인) 설치

1. PowerPoint를 모두 닫는다.
2. 압축을 "모두 풀기"로 푼 뒤, 풀린 폴더에서 [install.bat]를 더블클릭한다.
   - "Windows의 PC 보호" 창이 뜨면 [추가 정보] -> [실행]
   - 아무 반응이 없으면: 폴더 주소창에 cmd 입력 후 Enter -> 검은 창에 install.bat 입력 후 Enter
   - 처음 한 번 "폴더 공유" 확인 창(사용자 계정 컨트롤)이 뜨면 [예] (PC 관리자 권한 필요)
3. "설치 완료"가 뜨면 PowerPoint를 실행한다.
4. 삽입 -> 추가 기능 -> 고급(내 추가 기능) -> [공유 폴더] 탭의 [KJ GD&T Studio] 선택 -> [추가] (처음 한 번만)
5. 리본에 [GD&T] 탭이 생긴다(FCF·데이텀·데이텀 타겟·특수기호 버튼).

- C:\KJAddin 폴더를 공유 폴더로 만들어 Office 카탈로그로 쓴다(읽기 전용, 안에는 공개 매니페스트 xml만 있음).
  재시작해도 탭이 유지된다.
- 기능 업데이트는 자동이다(다시 설치할 필요 없음). 리본 버튼이 바뀌는 업데이트만 install.bat 재실행.
- 지우려면 [uninstall.bat]를 실행한다. 두 애드인을 모두 지우면 공유도 해제된다.
- PowerPoint용과 엑셀용은 같은 C:\KJAddin 폴더를 함께 쓴다.
- 그림 설치 설명: 이 폴더의 KJ-GDT-Studio_설치가이드.pdf (PowerPoint를 닫은 채로 볼 수 있음)
- 사용법: 이 폴더의 KJ-GDT-Studio_사용가이드.pdf
