@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo    TGS Tap - APK Build Script
echo ==========================================
echo.
echo Building APK using EAS Build (no Git required)...
echo.
npx eas build --platform android --profile preview --non-interactive
if %errorlevel% neq 0 (
    echo.
    echo Build failed! Please check the error above.
    pause
    exit /b %errorlevel%
)
echo.
echo Build completed! Check your Expo dashboard for the APK download link.
pause