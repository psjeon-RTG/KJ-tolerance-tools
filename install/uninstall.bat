@echo off
rem KJ GDT Studio 제거
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "111d3e4e-7b88-4088-b31c-4cd2854c8700" /f >nul 2>&1
if exist "%LOCALAPPDATA%\KJ-GDT-Studio" rmdir /S /Q "%LOCALAPPDATA%\KJ-GDT-Studio"
echo 제거 완료. PowerPoint를 다시 실행하면 버튼이 사라집니다.
pause
