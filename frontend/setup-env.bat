@echo off
echo Creating .env file for Enhanced Email Analyzer...
echo.

if exist .env (
    echo .env file already exists!
    echo Please edit it manually to add your API keys.
    pause
    exit /b
)

echo Creating .env file...
echo # Enhanced Email Analyzer API Keys > .env
echo # Get your free API keys from: >> .env
echo # VirusTotal: https://www.virustotal.com/gui/join-us >> .env
echo # URLScan.io: https://urlscan.io/user/signup >> .env
echo. >> .env
echo VITE_VIRUSTOTAL_API_KEY=your_virustotal_api_key_here >> .env
echo VITE_URLSCAN_API_KEY=your_urlscan_api_key_here >> .env
echo. >> .env

echo .env file created successfully!
echo.
echo Next steps:
echo 1. Edit the .env file and replace the placeholder values with your actual API keys
echo 2. Restart your development server with: npm run dev
echo.
echo Press any key to open the .env file for editing...
pause >nul
notepad .env
