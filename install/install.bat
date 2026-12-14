@echo off
rem KJ GDT Studio 설치 (관리자 권한 불필요, 현재 사용자만)
set "DIR=%LOCALAPPDATA%\KJ-GDT-Studio"
if not exist "%~dp0kj-fcf.xml" (
  echo [오류] 이 파일과 같은 폴더에 kj-fcf.xml 이 없습니다. 압축을 먼저 풀어 주세요.
  pause
  exit /b 1
)
tasklist /FI "IMAGENAME eq POWERPNT.EXE" | find /I "POWERPNT.EXE" >nul && (
  echo PowerPoint를 모두 닫은 뒤 다시 실행해 주세요.
  pause
  exit /b 1
)
if not exist "%DIR%" mkdir "%DIR%"
copy /Y "%~dp0kj-fcf.xml" "%DIR%\kj-fcf.xml" >nul
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "111d3e4e-7b88-4088-b31c-4cd2854c8700" /t REG_SZ /d "%DIR%\kj-fcf.xml" /f >nul
if errorlevel 1 (
  echo [오류] 등록에 실패했습니다. 회사 보안 정책으로 막혔을 수 있습니다.
  pause
  exit /b 1
)
echo 설치 완료.
echo.
echo 다음 순서로 한 번만 추가하세요.
echo   1. PowerPoint 실행
echo   2. 삽입 - 추가 기능 - 고급(내 추가 기능)
echo   3. 개발자 추가 기능 목록의 KJ GD^&T Studio 선택 - 추가
echo   4. 리본에 [GD^&T] 탭(FCF·데이텀·특수기호 버튼) 확인
echo.
pause
