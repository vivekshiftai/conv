# PowerShell script to completely clean Git history of sensitive files

Write-Host "🧹 CLEANING GIT HISTORY OF SENSITIVE FILES 🧹" -ForegroundColor Red
Write-Host ""

# Step 1: Add new files
Write-Host "Step 1: Adding new files..." -ForegroundColor Green
git add SETUP.md cleanup_secrets.ps1 cleanup_secrets.sh claude_desktop_config.template.json .gitignore

# Step 2: Commit new files
Write-Host "Step 2: Committing new files..." -ForegroundColor Green
git commit -m "Add security improvements and documentation"

# Step 3: Remove sensitive files from Git history using filter-branch
Write-Host "Step 3: Removing sensitive files from Git history..." -ForegroundColor Green
Write-Host "This will rewrite Git history to remove .env and claude_desktop_config.json from all commits" -ForegroundColor Yellow

git filter-branch --force --index-filter "git rm --cached --ignore-unmatch .env claude_desktop_config.json" --prune-empty --tag-name-filter cat -- --all

# Step 4: Clean up the backup refs
Write-Host "Step 4: Cleaning up backup references..." -ForegroundColor Green
git for-each-ref --format="%(refname)" refs/original/ | ForEach-Object { git update-ref -d $_ }

# Step 5: Force garbage collection
Write-Host "Step 5: Running garbage collection..." -ForegroundColor Green
git reflog expire --expire=now --all
git gc --prune=now --aggressive

Write-Host ""
Write-Host "✅ Git history cleaned successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "Now you can push safely:" -ForegroundColor Yellow
Write-Host "git push --force-with-lease origin main" -ForegroundColor Cyan
Write-Host ""
Write-Host "⚠️  IMPORTANT: Remember to regenerate your Slack API tokens!" -ForegroundColor Red
