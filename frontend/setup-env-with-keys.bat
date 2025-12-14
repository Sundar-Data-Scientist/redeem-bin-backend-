@echo off
echo Setting up Enhanced Email Analyzer with your API keys...
echo.

if exist .env (
    echo .env file already exists!
    echo Please edit it manually to add your API keys.
    pause
    exit /b
)

echo Creating .env file with your API keys...
echo # Enhanced Email Analyzer API Keys > .env
echo # Get your free API keys from: >> .env
echo # VirusTotal: https://www.virustotal.com/gui/join-us >> .env
echo # URLScan.io: https://urlscan.io/user/signup >> .env
echo. >> .env
echo VITE_VIRUSTOTAL_API_KEY=0a652df76030f9f119591372ef2daf30bdf72e735a3ed153d7dc2d88d4eba594 >> .env
echo VITE_URLSCAN_API_KEY=0198a1e2-ae97-707a-8cda-3669f7ca3811 >> .env
echo. >> .env
echo # Ollama Configuration (Optional) >> .env
echo VITE_OLLAMA_BASE_URL=http://localhost:11434 >> .env
echo VITE_OLLAMA_MODEL=llama2 >> .env
echo. >> .env

echo .env file created successfully with your API keys!
echo.
echo Your API keys have been added:
echo - VirusTotal: 0a652df76030f9f119591372ef2daf30bdf72e735a3ed153d7dc2d88d4eba594
echo - URLScan.io: 0198a1e2-ae97-707a-8cda-3669f7ca3811
echo.
echo Next steps:
echo 1. Install Ollama from https://ollama.ai
echo 2. Download a model: ollama pull llama2
echo 3. Start Ollama: ollama serve
echo 4. Restart your development server: npm run dev
echo.
echo Press any key to open the .env file for verification...
pause >nul
notepad .env
