# PowerShell script to clean up sensitive files from Git history

Write-Host "🚨 SECURITY CLEANUP SCRIPT 🚨" -ForegroundColor Red
Write-Host "This script will help remove sensitive files from Git history" -ForegroundColor Yellow
Write-Host ""

# Step 1: Remove files from current tracking
Write-Host "Step 1: Removing sensitive files from Git tracking..." -ForegroundColor Green
try {
    git rm --cached .env 2>$null
    Write-Host "Removed .env from tracking" -ForegroundColor Green
} catch {
    Write-Host ".env file not found in tracking" -ForegroundColor Yellow
}

try {
    git rm --cached claude_desktop_config.json 2>$null
    Write-Host "Removed claude_desktop_config.json from tracking" -ForegroundColor Green
} catch {
    Write-Host "claude_desktop_config.json not found in tracking" -ForegroundColor Yellow
}

# Step 2: Commit the removal
Write-Host ""
Write-Host "Step 2: Committing the removal of sensitive files..." -ForegroundColor Green
git add .gitignore
git commit -m "Remove sensitive files from tracking and update .gitignore"

Write-Host ""
Write-Host "✅ Files removed from current tracking!" -ForegroundColor Green
Write-Host ""
Write-Host "⚠️  CRITICAL NEXT STEPS:" -ForegroundColor Red
Write-Host "1. Go to your Slack app settings and REGENERATE ALL API TOKENS" -ForegroundColor Yellow
Write-Host "2. Run the following commands to clean Git history:" -ForegroundColor Yellow
Write-Host ""
Write-Host "   git rebase -i HEAD~5" -ForegroundColor Cyan
Write-Host ""
Write-Host "3. In the editor that opens:" -ForegroundColor Yellow
Write-Host "   - Find commit: 56bcd74aeab60c821ae4bc330d402ad7e628b3cd" -ForegroundColor Cyan
Write-Host "   - Change 'pick' to 'edit' for that commit" -ForegroundColor Cyan
Write-Host "   - Save and close" -ForegroundColor Cyan
Write-Host "   - Run: git rm --cached .env claude_desktop_config.json" -ForegroundColor Cyan
Write-Host "   - Run: git commit --amend --no-edit" -ForegroundColor Cyan
Write-Host "   - Run: git rebase --continue" -ForegroundColor Cyan
Write-Host ""
Write-Host "4. After cleanup, you can push safely" -ForegroundColor Green
