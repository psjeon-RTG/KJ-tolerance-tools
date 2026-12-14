@echo off
rem KJ Fit Studio 제거
if exist "C:\KJAddin\kj-fit.xml" del /F /Q "C:\KJAddin\kj-fit.xml"
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "736df26d-b173-4923-aeb6-286f5dd6fb2c" /f >nul 2>&1
if not exist "C:\KJAddin\*.xml" reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{4B7E2C1A-9D3F-4A6B-8E21-5C0D7F3A9B44}" /f >nul 2>&1
echo 제거 완료. 엑셀를 다시 실행하면 탭이 사라집니다.
echo (공유 폴더 C:\KJAddin 은 남겨 둡니다. 필요 없으면 직접 지우세요.)
pause
