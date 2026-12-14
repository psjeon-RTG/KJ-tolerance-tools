@echo off
rem KJ Fit Studio 제거
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "736df26d-b173-4923-aeb6-286f5dd6fb2c" /f >nul 2>&1
if exist "%LOCALAPPDATA%\KJ-Fit-Studio" rmdir /S /Q "%LOCALAPPDATA%\KJ-Fit-Studio"
echo 제거 완료. 엑셀을 다시 실행하면 버튼이 사라집니다.
pause
