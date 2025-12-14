@echo off
echo Starting Vulnerability Scanner Backend...
cd /d "%~dp0"

echo Installing Python dependencies...
pip install -r requirements.txt

echo Starting FastAPI server...
python app.py

pause
