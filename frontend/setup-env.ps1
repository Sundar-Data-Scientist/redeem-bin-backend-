# Enhanced Email Analyzer Environment Setup Script
Write-Host "Creating .env file for Enhanced Email Analyzer..." -ForegroundColor Green
Write-Host ""

if (Test-Path ".env") {
    Write-Host ".env file already exists!" -ForegroundColor Yellow
    Write-Host "Please edit it manually to add your API keys." -ForegroundColor Yellow
    Read-Host "Press Enter to continue"
    exit
}

Write-Host "Creating .env file..." -ForegroundColor Cyan

$envContent = @"
# Enhanced Email Analyzer API Keys
# Get your free API keys from:
# VirusTotal: https://www.virustotal.com/gui/join-us
# URLScan.io: https://urlscan.io/user/signup

VITE_VIRUSTOTAL_API_KEY=your_virustotal_api_key_here
VITE_URLSCAN_API_KEY=your_urlscan_api_key_here

"@

$envContent | Out-File -FilePath ".env" -Encoding UTF8

Write-Host ".env file created successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Edit the .env file and replace the placeholder values with your actual API keys" -ForegroundColor White
Write-Host "2. Restart your development server with: npm run dev" -ForegroundColor White
Write-Host ""

$openEditor = Read-Host "Would you like to open the .env file for editing? (y/n)"
if ($openEditor -eq "y" -or $openEditor -eq "Y") {
    if (Get-Command "code" -ErrorAction SilentlyContinue) {
        code .env
    } elseif (Get-Command "notepad" -ErrorAction SilentlyContinue) {
        notepad .env
    } else {
        Write-Host "Please open .env file manually in your preferred text editor." -ForegroundColor Yellow
    }
}

Write-Host "Setup complete! Remember to restart your development server after adding your API keys." -ForegroundColor Green
