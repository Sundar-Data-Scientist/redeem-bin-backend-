@echo off
echo Starting Email Scan Guardian with Authentication...

echo.
echo Installing new backend dependencies...
cd backend
pip install PyJWT==2.8.0 email-validator==2.1.0

echo.
echo Starting backend server...
python app.py

pause
