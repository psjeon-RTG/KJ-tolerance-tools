@echo off
rem KJ Fit Studio 설치 (관리자 권한 불필요, 현재 사용자만)
set "DIR=%LOCALAPPDATA%\KJ-Fit-Studio"
if not exist "%~dp0kj-fit.xml" (
  echo [오류] 이 파일과 같은 폴더에 kj-fit.xml 이 없습니다. 압축을 먼저 풀어 주세요.
  pause
  exit /b 1
)
tasklist /FI "IMAGENAME eq EXCEL.EXE" | find /I "EXCEL.EXE" >nul && (
  echo 엑셀을 모두 닫은 뒤 다시 실행해 주세요.
  pause
  exit /b 1
)
if not exist "%DIR%" mkdir "%DIR%"
copy /Y "%~dp0kj-fit.xml" "%DIR%\kj-fit.xml" >nul
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "736df26d-b173-4923-aeb6-286f5dd6fb2c" /t REG_SZ /d "%DIR%\kj-fit.xml" /f >nul
if errorlevel 1 (
  echo [오류] 등록에 실패했습니다. 회사 보안 정책으로 막혔을 수 있습니다.
  pause
  exit /b 1
)
echo 설치 완료.
echo.
echo 다음 순서로 한 번만 추가하세요.
echo   1. 엑셀 실행
echo   2. 삽입 - 추가 기능 - 고급(내 추가 기능)
echo   3. 개발자 추가 기능 목록의 KJ Fit Studio 선택 - 추가
echo   4. 리본에 [KJ Fit] 탭(끼워맞춤·누적공차 등 버튼) 확인
echo.
pause
