# Environment Setup Guide

## ⚠️ Security Notice
This project contains sensitive configuration files that should never be committed to Git.

## Setup Steps

### 1. Environment Variables
Create a `.env` file in the root directory with your Slack API tokens:

```env
MCP_TEST_BOT_TOKEN=your_mcp_test_bot_token_here
MCP_TEST_BOT_TEAM_ID=your_mcp_test_bot_team_id_here
SHIFTAI_BOT_TOKEN=your_shiftai_bot_token_here
SHIFTAI_BOT_TEAM_ID=your_shiftai_bot_team_id_here
```

### 2. Configuration File
Copy the template and update with your actual values:

```bash
cp claude_desktop_config.template.json claude_desktop_config.json
```

Then edit `claude_desktop_config.json` and replace the placeholder values with your actual Slack tokens.

### 3. Getting Slack API Tokens
1. Go to [Slack API Apps](https://api.slack.com/apps)
2. Create a new app or select existing app
3. Go to "OAuth & Permissions"
4. Copy the "Bot User OAuth Token" (starts with `xoxb-`)
5. Copy the "Team ID" from the app settings

## Security Best Practices
- ✅ Never commit `.env` files
- ✅ Never commit `claude_desktop_config.json` with real tokens
- ✅ Use environment variables when possible
- ✅ Regenerate tokens if they're ever exposed
- ✅ Use the template file as a reference

## Troubleshooting
If you see "Push cannot contain secrets" error:
1. Run the cleanup script: `./cleanup_secrets.ps1`
2. Regenerate your Slack API tokens
3. Update your configuration files with new tokens
