@echo off
setlocal
rem KJ GDT Studio 설치: 내 PC 공유 폴더 카탈로그 방식(재시작해도 유지)
set "SH=KJAddin"
set "DIR=C:\KJAddin"
set "UNC=\\%COMPUTERNAME%\KJAddin"
set "CAT=HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{4B7E2C1A-9D3F-4A6B-8E21-5C0D7F3A9B44}"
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
rem 1) 폴더에 매니페스트 복사
if not exist "%DIR%" mkdir "%DIR%"
if exist "%DIR%\kj-fcf.xml" del /F /Q "%DIR%\kj-fcf.xml"
copy /Y "%~dp0kj-fcf.xml" "%DIR%\kj-fcf.xml" >nul
rem 2) 폴더 공유(처음 한 번, 읽기 전용)
net share %SH% >nul 2>&1
if errorlevel 1 (
  echo 폴더 공유를 만듭니다. 확인 창이 뜨면 [예]를 눌러 주세요.
  powershell -NoProfile -Command "Start-Process cmd -Verb RunAs -Wait -ArgumentList '/c net share %SH%=%DIR%'"
)
net share %SH% >nul 2>&1
if errorlevel 1 (
  echo.
  echo [안내] 자동 공유에 실패했습니다. 아래처럼 직접 공유한 뒤 install.bat를 다시 실행하세요.
  echo   C:\KJAddin 폴더 우클릭 - 속성 - 공유 탭 - 공유 - 공유
  pause
  exit /b 1
)
rem 3) 신뢰할 수 있는 카탈로그 등록(Office 보안 센터의 카탈로그 추가와 같음)
reg add "%CAT%" /v Id /t REG_SZ /d "{4B7E2C1A-9D3F-4A6B-8E21-5C0D7F3A9B44}" /f >nul
reg add "%CAT%" /v Url /t REG_SZ /d "%UNC%" /f >nul
reg add "%CAT%" /v Flags /t REG_DWORD /d 1 /f >nul
rem 4) 예전 방식(개발자 추가 기능) 등록 정리
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "111d3e4e-7b88-4088-b31c-4cd2854c8700" /f >nul 2>&1
echo.
echo 설치 완료. 카탈로그: %UNC%
echo.
echo 다음 순서로 한 번만 추가하세요(이후 재시작해도 유지).
echo   1. PowerPoint 실행
echo   2. 삽입 - 추가 기능 - 고급(내 추가 기능)
echo   3. 위쪽 [공유 폴더] 탭 - KJ GD^&T Studio 선택 - 추가
echo   4. 리본 [GD^&T] 탭 확인
echo.
pause
