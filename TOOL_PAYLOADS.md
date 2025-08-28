# Slack MCP Server - Tool Payloads Documentation

This document provides comprehensive JSON payload examples for all 18 tools available in the Slack MCP Server.

## Table of Contents
1. [Channel Management Tools](#channel-management-tools)
2. [Message Tools](#message-tools)
3. [Reaction Tools](#reaction-tools)
4. [User Management Tools](#user-management-tools)
5. [Modal Tools](#modal-tools)
6. [Event Handling Tools](#event-handling-tools)
7. [History and Thread Tools](#history-and-thread-tools)

---

## Channel Management Tools

### 1. slack_list_channels

**Description**: List public or pre-defined channels in the workspace with pagination

**Input Schema**:
```json
{
  "bot_id": "string",
  "limit": "number (optional, default: 100, max: 200)",
  "cursor": "string (optional, pagination cursor)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_list_channels",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "limit": 50,
      "cursor": ""
    }
  }
}
```

**Example Response**:
```json
{
  "content": [
    {
      "type": "text",
      "text": {
        "ok": true,
        "channels": [
          {
            "id": "C1234567890",
            "name": "general",
            "is_channel": true,
            "is_private": false,
            "is_archived": false,
            "num_members": 10
          }
        ],
        "response_metadata": {
          "next_cursor": ""
        }
      }
    }
  ]
}
```

---

## Message Tools

### 2. slack_post_message (Multi-Bot Aware)

**Description:**
Post a message to a Slack channel with interactive buttons, supporting multiple bots. All interactive flows (approve, reject, modals, etc.) will use the correct bot if the button value starts with the bot_id. Messages can be logged to Communication Infrastructure when conversation_id is provided.

**Payload Example:**

```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_post_message",
    "arguments": {
      "bot_id": "test_mcp", // The bot that will send the message (use "ShiftAiBot" for the other bot)
      "channel_id": "C091SLUVA4D",
      "text": "@T091KRQFH46 Your weekly Performance Report of Org \"Zesty Bakers\" for Week June 09, 2025 to June 15, 2025",
      "conversation_id": "550e8400-e29b-41d4-a716-446655440000", // Optional: UUID for logging to Communication Infrastructure
      "blocks": [
        { "type": "section", "text": { "type": "mrkdwn", "text": "*:dart: Performance Report Ready for Review*" } },
        { "type": "section", "text": { "type": "mrkdwn", "text": "*:bar_chart: Report Details:*\n• *Advertiser:* Zesty Bakers\n• *Period:* June 09, 2025 to June 15, 2025\n• *Status:* Generated and ready for approval" } },
        { "type": "section", "text": { "type": "mrkdwn", "text": ":file_folder: *Access Report:*\nhttps://docs.google.com/document/d/1hmlqPFvXw_XoQuILouuMNy3PxerqWGqj/edit?usp=drivesdk&ouid=105351745845060470839&rtpof=true&sd=true" } },
        { "type": "section", "text": { "type": "mrkdwn", "text": ":brain: *AI Summary:*\nTop two positives: High engagement in video ads and effective messaging. Bad thing: The \"Instant form | Video 1\" ad had no clicks, indicating a critical performance issue.\n\nPlease review the report and let us know if you approve or if any changes are needed!" } },
        { "type": "section", "text": { "type": "mrkdwn", "text": "*Reports Folder:*\nhttps://docs.google.com/document/d/1hmlqPFvXw_XoQuILouuMNy3PxerqWGqj/edit?usp=drivesdk&ouid=105351745845060470839&rtpof=true&sd=true" } },
        {
          "type": "actions",
          "elements": [
            {
              "type": "button",
              "text": { "type": "plain_text", "text": "Approve" },
              "style": "primary",
              "action_id": "approve_report",
              "value": "test_mcp|ZestyBakers|2025-06-09|2025-06-15"
              // value format: "<bot_id>|<advertiser_name>|<start_date>|<end_date>"
            },
            {
              "type": "button",
              "text": { "type": "plain_text", "text": "Reject" },
              "style": "danger",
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

**Key Points:**
- `bot_id` must match a key in your botCredentials mapping.
- Button `value` must start with `bot_id` and use `|` as a separator.
- All follow-up actions (modals, messages) will use the correct bot if this format is followed.
- This pattern applies to all interactive workflows (approve, reject, regenerate, task assignment, etc.).

---

### 3. slack_reply_to_thread

**Description**: Reply to a specific message thread in Slack (supports blocks). Messages can be logged to Communication Infrastructure when conversation_id is provided.

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "thread_ts": "string (timestamp of parent message)",
  "text": "string",
  "blocks": "array (optional, Slack Block Kit blocks)",
  "conversation_id": "string (optional, UUID for logging to Communication Infrastructure)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_reply_to_thread",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "thread_ts": "1234567890.123456",
      "text": "This is a reply to the thread",
      "conversation_id": "550e8400-e29b-41d4-a716-446655440000"
    }
  }
}
```

### 4. slack_post_ephemeral

**Description**: Send an ephemeral message to a user in a channel. Messages can be logged to Communication Infrastructure when conversation_id is provided.

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "user_id": "string",
  "text": "string",
  "conversation_id": "string (optional, UUID for logging to Communication Infrastructure)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_post_ephemeral",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "user_id": "U1234567890",
      "text": "This message is only visible to you",
      "conversation_id": "550e8400-e29b-41d4-a716-446655440000"
    }
  }
}
```

---

## Reaction Tools

### 5. slack_add_reaction

**Description**: Add a reaction emoji to a message

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "timestamp": "string (message timestamp)",
  "reaction": "string (emoji name without ::)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_add_reaction",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "timestamp": "1234567890.123456",
      "reaction": "thumbsup"
    }
  }
}
```

---

## User Management Tools

### 6. slack_get_users

**Description**: Get a list of all users in the workspace with their basic profile information

**Input Schema**:
```json
{
  "bot_id": "string",
  "cursor": "string (optional, pagination cursor)",
  "limit": "number (optional, default: 100, max: 200)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_get_users",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "limit": 50
    }
  }
}
```

**Example Response**:
```json
{
  "content": [
    {
      "type": "text",
      "text": {
        "ok": true,
        "members": [
          {
            "id": "U1234567890",
            "name": "john_doe",
            "real_name": "John Doe",
            "profile": {
              "display_name": "John",
              "real_name": "John Doe",
              "email": "john@example.com"
            }
          }
        ]
      }
    }
  ]
}
```

### 7. slack_get_user_profile

**Description**: Get detailed profile information for a specific user

**Input Schema**:
```json
{
  "bot_id": "string",
  "user_id": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_get_user_profile",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "user_id": "U1234567890"
    }
  }
}
```

### 8. slack_get_channel_members

**Description**: Fetch a list of non-bot, active users in the given Slack channel

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_get_channel_members",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890"
    }
  }
}
```

### 9. slack_open_conversation

**Description**: Open a DM or group DM and return the channel_id

**Input Schema**:
```json
{
  "bot_id": "string",
  "users": "array of user IDs"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_open_conversation",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "users": ["U1234567890", "U0987654321"]
    }
  }
}
```

---

## Modal Tools

### 10. slack_open_feedback_modal

**Description**: Open the Slack 'Report Feedback' modal using views.open

**Input Schema**:
```json
{
  "bot_id": "string",
  "trigger_id": "string",
  "org_id": "string",
  "advertiser_name": "string",
  "channel_id": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_open_feedback_modal",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "trigger_id": "1234567890.123456",
      "org_id": "org123",
      "advertiser_name": "Acme Corp",
      "channel_id": "C1234567890"
    }
  }
}
```

### 11. slack_open_regenerate_report_modal

**Description**: Open a modal to collect instructions for regenerating a report

**Input Schema**:
```json
{
  "trigger_id": "string",
  "org_id": "string",
  "advertiser_name": "string",
  "channel_id": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_open_regenerate_report_modal",
    "arguments": {
      "trigger_id": "1234567890.123456",
      "org_id": "org123",
      "advertiser_name": "Acme Corp",
      "channel_id": "C1234567890"
    }
  }
}
```

### 12. slack_open_task_assignment_modal

**Description**: Open a modal to assign a task to a member

**Input Schema**:
```json
{
  "trigger_id": "string",
  "channel_id": "string",
  "user_options": "array of user options [{label, value}]"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_open_task_assignment_modal",
    "arguments": {
      "trigger_id": "1234567890.123456",
      "channel_id": "C1234567890",
      "user_options": [
        {
          "label": "John Doe",
          "value": "U1234567890"
        },
        {
          "label": "Jane Smith",
          "value": "U0987654321"
        }
      ]
    }
  }
}
```

### 13. slack_open_task_response_modal

**Description**: Open a modal to let assignee submit a task response

**Input Schema**:
```json
{
  "trigger_id": "string",
  "channel_id": "string",
  "task_id": "string",
  "assignee_id": "string",
  "assigner_id": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_open_task_response_modal",
    "arguments": {
      "trigger_id": "1234567890.123456",
      "channel_id": "C1234567890",
      "task_id": "task123",
      "assignee_id": "U1234567890",
      "assigner_id": "U0987654321"
    }
  }
}
```

### 14. slack_open_reject_task_modal

**Description**: Open a modal to let assignee give rejection reason

**Input Schema**:
```json
{
  "trigger_id": "string",
  "org_id": "string",
  "assignee_id": "string",
  "channel_id": "string",
  "assigner_id": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_open_reject_task_modal",
    "arguments": {
      "trigger_id": "1234567890.123456",
      "org_id": "org123",
      "assignee_id": "U1234567890",
      "channel_id": "C1234567890",
      "assigner_id": "U0987654321"
    }
  }
}
```

---

## Event Handling Tools

### 15. slack_handle_button_click

**Description**: Handle button click events from Slack interactive messages

**Input Schema**:
```json
{
  "action_id": "string",
  "value": "string",
  "user_id": "string",
  "channel_id": "string",
  "message_ts": "string (optional)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_handle_button_click",
    "arguments": {
      "action_id": "approve_report",
      "value": "org123_AcmeCorp_conv456",
      "user_id": "U1234567890",
      "channel_id": "C1234567890",
      "message_ts": "1234567890.123456"
    }
  }
}
```

### 16. slack_handle_modal_submission

**Description**: Handle modal form submissions from Slack

**Input Schema**:
```json
{
  "bot_id": "string",
  "view_id": "string",
  "user_id": "string",
  "channel_id": "string (optional)",
  "submission_data": "object",
  "callback_id": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_handle_modal_submission",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "view_id": "V1234567890",
      "user_id": "U1234567890",
      "channel_id": "C1234567890",
      "submission_data": {
        "feedback_input": {
          "value": "This report needs more detail"
        }
      },
      "callback_id": "feedback_modal"
    }
  }
}
```

### 17. slack_handle_mention_event

**Description**: Handle when the bot is mentioned in a message

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "user_id": "string",
  "text": "string",
  "timestamp": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_handle_mention_event",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "user_id": "U1234567890",
      "text": "<@U1234567890> help me with reports",
      "timestamp": "1234567890.123456"
    }
  }
}
```

### 18. slack_handle_reaction_added

**Description**: Handle when a reaction is added to a message

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "user_id": "string",
  "reaction": "string",
  "message_ts": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_handle_reaction_added",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "user_id": "U1234567890",
      "reaction": "thumbsup",
      "message_ts": "1234567890.123456"
    }
  }
}
```

### 19. slack_handle_reaction_removed

**Description**: Handle when a reaction is removed from a message

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "user_id": "string",
  "reaction": "string",
  "message_ts": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_handle_reaction_removed",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "user_id": "U1234567890",
      "reaction": "thumbsup",
      "message_ts": "1234567890.123456"
    }
  }
}
```

### 20. slack_handle_message_event

**Description**: Handle general message events from Slack

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "user_id": "string",
  "text": "string",
  "timestamp": "string",
  "event_type": "string"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_handle_message_event",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "user_id": "U1234567890",
      "text": "Hello world!",
      "timestamp": "1234567890.123456",
      "event_type": "message"
    }
  }
}
```

---

## History and Thread Tools

### 21. slack_get_channel_history

**Description**: Get recent messages from a channel

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "limit": "number (optional, default: 10)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_get_channel_history",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "limit": 20
    }
  }
}
```

### 22. slack_get_thread_replies

**Description**: Get all replies in a message thread

**Input Schema**:
```json
{
  "bot_id": "string",
  "channel_id": "string",
  "thread_ts": "string (timestamp of parent message)"
}
```

**Example Request**:
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_get_thread_replies",
    "arguments": {
      "bot_id": "ShiftAiBot",
      "channel_id": "C1234567890",
      "thread_ts": "1234567890.123456"
    }
  }
}
```

---

## Error Response Format

All tools return errors in a consistent format:

```json
{
  "content": [
    {
      "type": "text",
      "text": {
        "error": "Error message describing what went wrong"
      }
    }
  ]
}
```

## Common Error Scenarios

1. **Missing Required Arguments**: When required parameters are not provided
2. **Invalid Bot ID**: When the specified bot_id is not found in the configuration
3. **Slack API Errors**: When Slack API calls fail (rate limits, permissions, etc.)
4. **Network Errors**: When HTTP requests fail
5. **Invalid Channel/User IDs**: When provided IDs don't exist or are inaccessible

## Notes

- All timestamps should be in the format `1234567890.123456` (Unix timestamp with microseconds)
- Channel IDs start with `C`, User IDs start with `U`, Bot IDs start with `B`
- The `bot_id` parameter is used to select which bot's credentials to use for the API call
- All responses are wrapped in a `content` array with `type: "text"` and the actual response in the `text` field
- Modal tools require a valid `trigger_id` from a Slack interaction event
- Event handling tools are designed to process Slack events and can trigger additional actions 

## Multi-Bot Modal Support

### Button Value Format (for all modals)
- Always start with `bot_id` as the first field, followed by context fields as needed.

#### Task Assignment
- **action_id:** `assign_task`
- **value:** `<bot_id>|<channel_id>`

#### Feedback
- **action_id:** `open_feedback_modal`
- **value:** `<bot_id>|<orgId>|<advertiserName>|<channel_id>`

#### Regenerate Report
- **action_id:** `open_regenerate_report_modal`
- **value:** `<bot_id>|<orgId>|<advertiserName>|<channel_id>`

### Example: All Modals in One Message
```json
{
  "type": "CallToolRequest",
  "params": {
    "name": "slack_post_message",
    "arguments": {
      "bot_id": "test_mcp",
      "channel_id": "C12345678",
      "text": "Choose an action below.",
      "blocks": [
        { "type": "section", "text": { "type": "mrkdwn", "text": "*:rocket: Choose an action*" } },
        { "type": "actions", "elements": [
          { "type": "button", "text": { "type": "plain_text", "text": "Assign Task" }, "style": "primary", "action_id": "assign_task", "value": "test_mcp|C12345678" },
          { "type": "button", "text": { "type": "plain_text", "text": "Give Feedback" }, "action_id": "open_feedback_modal", "value": "test_mcp|ORG456|Beta Corp|C12345678" },
          { "type": "button", "text": { "type": "plain_text", "text": "Regenerate Report" }, "action_id": "open_regenerate_report_modal", "value": "test_mcp|ORG456|Beta Corp|C12345678" }
        ]}
      ]
    }
  }
}
```

### Best Practices
- Always include `bot_id` in every button value and modal `private_metadata`.
- Always add a handler for every new action_id in your block actions router.
- Always pass `trigger_id` to modal open methods.

### Troubleshooting
- **Modal not opening:** Check for missing action_id handler or missing trigger_id.
- **Wrong bot used:** Check that `bot_id` is extracted and used for all Slack API calls.
- **Adding new modals:** Follow the value/context pattern and update the router. 