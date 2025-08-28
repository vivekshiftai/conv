#!/bin/bash

echo "🚨 SECURITY CLEANUP SCRIPT 🚨"
echo "This script will help remove sensitive files from Git history"
echo ""

# Step 1: Remove files from current tracking
echo "Step 1: Removing sensitive files from Git tracking..."
git rm --cached .env 2>/dev/null || echo ".env file not found in tracking"
git rm --cached claude_desktop_config.json 2>/dev/null || echo "claude_desktop_config.json not found in tracking"

# Step 2: Commit the removal
echo ""
echo "Step 2: Committing the removal of sensitive files..."
git add .gitignore
git commit -m "Remove sensitive files from tracking and update .gitignore"

# Step 3: Clean up Git history (interactive rebase)
echo ""
echo "Step 3: Starting interactive rebase to clean history..."
echo "In the editor that opens:"
echo "  - Find the commit with hash: 56bcd74aeab60c821ae4bc330d402ad7e628b3cd"
echo "  - Change 'pick' to 'edit' for that commit"
echo "  - Save and close the editor"
echo "  - In the next prompt, run: git rm --cached .env claude_desktop_config.json"
echo "  - Then run: git commit --amend --no-edit"
echo "  - Finally run: git rebase --continue"
echo ""
echo "Press Enter to start the interactive rebase..."
read

# Find the commit before the one with secrets
git rebase -i HEAD~5

echo ""
echo "✅ Cleanup complete! Now you can push safely."
echo "⚠️  IMPORTANT: Make sure to regenerate your Slack API tokens!"
