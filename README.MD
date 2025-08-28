# Slack MCP Server

## Project Summary

**Slack MCP Server** is a professional, extensible Node.js platform for automating, integrating, and managing Slack workspaces using a standardized tool-based protocol. It enables multi-bot management, rich Slack API interactions, and seamless handling of interactive events, all exposed via a clean HTTP interface for use by clients, scripts, or external systems.

---

## Quick Start for New Users

1. **Install dependencies** in both the root and `multi-bot-client` directories:
   ```sh
   npm install
   cd multi-bot-client && npm install
   ```
2. **Set up your environment variables** (see `.env.example` or your deployment instructions).
3. **Start the server:**
   ```sh
   node server/Slack-Mcp-Server.js
   ```
4. **Use the CLI client** to interact with the server:
   ```sh
   cd multi-bot-client
   node src/testMcpServer.js
   ```
5. **Explore available tools** and try sending requests!

---

## Architecture & Components

- **Server (`server/Slack-Mcp-Server.js`):**
  - Exposes a set of "tools" (Slack actions) via HTTP endpoints using the Model Context Protocol (MCP).
  - Supports multiple Slack bots, each with their own credentials, for flexible workspace automation.
  - Implements a `SlackClient` abstraction to encapsulate all Slack API calls (posting messages, threads, reactions, modals, user/channel management, etc.).
  - Handles Slack interactive events (button clicks, modal submissions) via a dedicated endpoint, processing them asynchronously and responding with confirmations, modals, or follow-up actions.
  - All configuration (bot tokens, team IDs, channel restrictions) is managed via environment variables for security and scalability.
  - Returns all responses as structured JSON, making integration with clients and automation scripts straightforward.

- **Client (`multi-bot-client/src`):**
  - `mcpClient.js`: A simple Node.js client for sending tool requests and listing available tools from the MCP server.
  - `testMcpServer.js`: An interactive CLI for selecting bots, choosing tools, entering arguments, and viewing results—demonstrates real-world usage and testing of the server.
  - `botsConfig.js`: Loads bot credentials from environment variables, supporting easy addition of new bots.

---

## What is a "Tool"?

A **tool** is a single, well-defined Slack action (e.g., post a message, add a reaction, open a modal, fetch users, etc.) that is exposed by the server. Each tool has:
- A unique name (e.g., `slack_post_message`)
- A JSON schema describing its input parameters
- A clear, structured response format
- Is discoverable by clients via the `ListToolsRequest` endpoint

---

## Tool Flow: How Tools Work

### 1. **Discovery**
- The client sends a `ListToolsRequest` to `/mcp` to get all available tools and their schemas.

### 2. **Invocation**
- The client sends a `CallToolRequest` to `/mcp` with:
  - The tool name (e.g., `slack_post_message`)
  - The required arguments (e.g., `bot_id`, `channel_id`, `text`, ...)

### 3. **Server Processing**
- The server:
  - Validates the request and arguments
  - Selects the correct bot credentials
  - Calls the appropriate Slack API via the `SlackClient`
  - Handles any Slack API errors and formats the response

### 4. **Response**
- The server returns a JSON response with the result of the Slack action (or an error message)

### 5. **Interactive Events**
- For Slack interactive events (button clicks, modal submissions), Slack sends a payload to `/slack/interactive-endpoint`.
- The server processes the event, may trigger additional tool actions, and always responds quickly to avoid timeouts.

---

## Tool Flow Sequence Diagram

```mermaid
graph TD
  A[Client (CLI, script, or system)] -- ListToolsRequest --> B(Server /mcp endpoint)
  A -- CallToolRequest (tool name + args) --> B
  B -- Validate, select bot, call Slack API --> C(Slack API)
  C -- Slack API response --> B
  B -- JSON result --> A
  D(Slack UI user) -- Button/Modal --> E(Slack)
  E -- Interactive event --> F(Server /slack/interactive-endpoint)
  F -- Process event, may call tool --> C
  F -- Respond to Slack --> E
```

---

## Example Tool Request/Response

**Request:**
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_post_message",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "text": "Hello from the MCP Server!"
    }
  }
}
```

**Response:**
```json
{
  "content": [
    {
      "type": "text",
      "text": {
        "ok": true,
        "channel": "C1234567890",
        "ts": "1234567890.123456",
        "message": {
          "text": "Hello from the MCP Server!"
        }
      }
    }
  ]
}
```

---

## Key Features
- **Multi-Bot Support:** Manage and automate multiple Slack bots from a single server instance.
- **Tool-Based Protocol:** Each Slack action (post message, add reaction, open modal, etc.) is a "tool" with a defined schema, discoverable and callable by clients.
- **Rich Slack Integration:** Supports all major Slack API features, including Block Kit, threads, reactions, ephemeral messages, user/channel management, and interactive modals.
- **Interactive Event Handling:** Processes Slack interactive events (buttons, modals) and triggers appropriate workflows or responses.
- **Extensible:** Add new tools or event handlers by defining their schema and logic in the server.
- **Consistent, Clean API:** All responses are returned as JSON objects, never double-encoded, for easy parsing and automation.
- **Environment-Driven Configuration:** All sensitive data and settings are managed via `.env` files.

---

## Example Use Cases
- Automate posting of rich, interactive reports to Slack channels.
- Build bots that handle approvals, feedback, and task assignments via Slack modals and buttons.
- Integrate Slack with external systems using a standardized, discoverable protocol.
- Manage multiple bots and workspaces from a single, secure server.

---

## Project Structure
- `server/Slack-Mcp-Server.js` — Main server, tool definitions, Slack API logic, event handling.
- `multi-bot-client/src/mcpClient.js` — Client for calling tools and listing capabilities.
- `multi-bot-client/src/testMcpServer.js` — Interactive CLI for testing and demonstration.
- `multi-bot-client/src/botsConfig.js` — Loads bot credentials from environment variables.

---

## Security & Best Practices
- All credentials are loaded from environment variables; never hardcoded.
- The server is suitable for internal or trusted environments. For public deployment, add authentication and rate limiting as needed.
- All Slack API errors and server errors are handled gracefully and returned in a consistent format.

---

## Code Organization & Maintainability

The codebase is structured for clarity and extensibility, but there are areas for further improvement:

**Strengths:**
- Tool-based architecture: Each Slack action is a "tool" with a clear schema, making it easy to add or modify features.
- Modular separation: Modal-building logic is separated from server logic; client code is isolated in its own folder.
- Multi-bot support: Easily manage multiple Slack bots with environment-based credential management.
- Clean workflow: The flow from client request to Slack API and back is straightforward and well-documented.

**Areas for Improvement:**
- The main server file (`Slack-Mcp-Server.js`) is large and handles many concerns (tool definitions, HTTP server, event handling, Slack API calls). Consider splitting it into smaller modules (e.g., tool definitions, Slack client, event handlers, server setup).
- Remove dead code: Unused tool definitions and switch/case blocks should be cleaned up to reduce confusion.
- Configuration management: For larger deployments, consider using a config file or secrets manager instead of only environment variables.
- Testing: Add a clear structure for tests and increase test coverage for critical flows.

**Actionable Advice:**
- As the project grows, modularize the codebase further for maintainability.
- Keep documentation and code in sync.
- Regularly review for dead code and remove it.
- Invest in automated tests for reliability.

---

## Multi-Bot Support

This project supports posting and interacting with Slack messages from multiple bots. All interactive workflows (approve, reject, regenerate, task assignment, etc.) are now multi-bot aware.

### How to Post a Message with Interactive Buttons (Multi-Bot)

Use the `slack_post_message` tool with a payload like this:

```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_post_message",
    "arguments": {
      "bot_id": "test_mcp", // or "ShiftAiBot"
      "channel_id": "C091SLUVA4D",
      "text": "@T091KRQFH46 Your weekly Performance Report of Org ...",
      "blocks": [
        // ... (see TOOL_PAYLOADS.md for full example)
        {
          "type": "actions",
          "elements": [
            {
              "type": "button",
              "action_id": "approve_report",
              "value": "test_mcp|ZestyBakers|2025-06-09|2025-06-15"
            },
            {
              "type": "button",
              "action_id": "reject_report",
              "value": "test_mcp|ZestyBakers|2025-06-09|2025-06-15"
            }
          ]
        }
      ]
    }
  }
}
```

**Important:**
- The `bot_id` must match a key in your botCredentials mapping.
- All button `value` fields must start with `bot_id` and use `|` as a separator.
- The backend will use this to ensure all follow-up actions (modals, messages) are performed by the correct bot.

---

## Checklist: Modals to Test for Multi-Bot Support

- [x] Feedback Modal (opened on Reject)
- [x] Regenerate Report Modal
- [x] Task Assignment Modal
- [x] Task Response Modal
- [x] Reject Task Modal

**All of these modals must:**
- Receive `bot_id` as the first part of their private_metadata
- Use the correct bot for all follow-up actions

**Backend expects `bot_id` in all interactive flows.**

---

## Are Any Further Changes Needed?
- All modal builders and handlers have been updated to use `bot_id`.
- If you add new interactive workflows, ensure you follow the same pattern: always pass `bot_id` in button values and modal private_metadata.
- No further changes are needed for the current set of modals.

## Multi-Bot Interactive Modal Workflow

### Supported Modals & Action IDs
- **Task Assignment**: `assign_task`
- **Feedback**: `open_feedback_modal`
- **Regenerate Report**: `open_regenerate_report_modal`

### Button Value Format
- **Task Assignment**: `<bot_id>|<channel_id>`
- **Feedback**: `<bot_id>|<orgId>|<advertiserName>|<channel_id>`
- **Regenerate Report**: `<bot_id>|<orgId>|<advertiserName>|<channel_id>`

### Sample Payload (All Modals in One Message)
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_post_message",
    "arguments": {
      "bot_id": "ShiftAiBot", // or "test_mcp"
      "channel_id": "C12345678",
      "text": "Choose an action below.",
      "blocks": [
        { "type": "section", "text": { "type": "mrkdwn", "text": "*:rocket: Choose an action*" } },
        { "type": "actions", "elements": [
          { "type": "button", "text": { "type": "plain_text", "text": "Assign Task" }, "style": "primary", "action_id": "assign_task", "value": "ShiftAiBot|C12345678" },
          { "type": "button", "text": { "type": "plain_text", "text": "Give Feedback" }, "action_id": "open_feedback_modal", "value": "ShiftAiBot|ORG123|Acme Inc|C12345678" },
          { "type": "button", "text": { "type": "plain_text", "text": "Regenerate Report" }, "action_id": "open_regenerate_report_modal", "value": "ShiftAiBot|ORG123|Acme Inc|C12345678" }
        ]}
      ]
    }
  }
}
```

### Interactive Flow (for Each Modal)
1. User clicks a button (with correct value format).
2. Backend extracts `bot_id` and context from value.
3. Backend opens the modal using the correct bot's credentials and `trigger_id`.
4. On modal submission, backend uses `private_metadata` to route follow-up actions with the correct bot.

### Troubleshooting
- **Modal does not open:** Ensure the action_id is handled in `handleBlockActions` and `trigger_id` is passed to modal open methods.
- **Wrong bot used:** Ensure `bot_id` is always the first field in button value and is used for all Slack API calls.
- **Adding new modals:** Always add a new case in `handleBlockActions` and follow the value/context pattern above.

---
For more details, see `TOOL_PAYLOADS.md`.
