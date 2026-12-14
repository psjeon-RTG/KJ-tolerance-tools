@echo off
setlocal
rem KJ GDT Studio 제거
tasklist /FI "IMAGENAME eq POWERPNT.EXE" | find /I "POWERPNT.EXE" >nul && (
  echo PowerPoint를 모두 닫은 뒤 다시 실행해 주세요.
  pause
  exit /b 1
)
if exist "C:\KJAddin\kj-fcf.xml" del /F /Q "C:\KJAddin\kj-fcf.xml"
if exist "C:\KJAddin\*.xml" goto keep
rem 남은 KJ 애드인이 없으면 카탈로그 등록과 공유를 해제한다
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\TrustedCatalogs\{4B7E2C1A-9D3F-4A6B-8E21-5C0D7F3A9B44}" /f >nul 2>&1
dir "\\%COMPUTERNAME%\KJAddin" >nul 2>&1 || goto done
echo 공유 폴더 KJAddin 을 해제합니다. 확인 창이 뜨면 [예]를 눌러 주세요.
powershell -NoProfile -Command "Start-Process cmd -Verb RunAs -Wait -ArgumentList '/c net share KJAddin /delete /y'"
goto done
:keep
echo 다른 KJ 애드인이 남아 있어 공유 폴더와 카탈로그 등록은 그대로 둡니다.
echo 캐시를 지우므로 다른 KJ 애드인 탭이 사라지면 [공유 폴더]에서 다시 추가하세요.
:done
rem Office가 이미 추가한 애드인 정보(캐시)를 지워야 탭이 바로 사라진다
if exist "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" rmdir /S /Q "%LOCALAPPDATA%\Microsoft\Office\16.0\Wef" >nul 2>&1
echo.
echo 제거 완료. PowerPoint를 다시 실행하면 [GD^&T] 탭이 사라집니다.
echo C:\KJAddin 폴더는 남겨 둡니다. 필요 없으면 직접 지우세요.
pause
