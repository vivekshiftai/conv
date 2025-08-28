#!/usr/bin/env node
import 'dotenv/config';
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import http from "http";
import {
    buildFeedbackModal,
    buildRegenerateReportModal,
    buildTaskAssignmentModal,
    buildTaskResponseModal,
    buildRejectTaskModal
} from "./slackModals.js";
import fetch from "node-fetch";
// Multi-bot credentials mapping
const botCredentials = {
    ShiftAiBot: process.env.SLACK_ShiftAiBot_BOT_TOKEN,
    test_mcp: process.env.SLACK_test_mcp_BOT_TOKEN, // Added new bot
    // Add more bot_id: token pairs as needed
};

// Debug: Log environment variables
console.log('Environment variables check:');
console.log('SLACK_ShiftAiBot_BOT_TOKEN exists:', !!process.env.SLACK_ShiftAiBot_BOT_TOKEN);
console.log('SLACK_ShiftAiBot_BOT_TOKEN length:', process.env.SLACK_ShiftAiBot_BOT_TOKEN ? process.env.SLACK_ShiftAiBot_BOT_TOKEN.length : 0);
console.log('Available bot credentials:', Object.keys(botCredentials));
console.log('Bot credentials values:', Object.keys(botCredentials).map(key => ({ key, hasToken: !!botCredentials[key] })));
// Multi-bot team ID mapping
const botTeams = {
    ShiftAiBot: process.env.SLACK_ShiftAiBot_BOT_TEAM_ID,
    test_mcp: process.env.SLACK_test_mcp_BOT_TEAM_ID, // Added new bot
    // Add more bot_id: team_id pairs as needed
};
// Tool definitions
const listChannelsTool = {
    name: "slack_list_channels",
    description: "List public or pre-defined channels in the workspace with pagination",
    inputSchema: {
        type: "object",
        properties: {
            limit: {
                type: "number",
                description: "Maximum number of channels to return (default 100, max 200)",
                default: 100,
            },
            cursor: {
                type: "string",
                description: "Pagination cursor for next page of results",
            },
        },
    },
};
// New tool: Open Feedback Modal
const openFeedbackModalTool = {
    name: "slack_open_feedback_modal",
    description: "Open the Slack 'Report Feedback' modal using views.open",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            trigger_id: { type: "string", description: "Slack trigger_id from an interaction" },
            org_id: { type: "string", description: "Organization ID" },
            advertiser_name: { type: "string", description: "Advertiser name" },
            channel_id: { type: "string", description: "Channel ID" },
        },
        required: ["bot_id", "trigger_id", "org_id", "advertiser_name", "channel_id"],
    },
};
// New tool: Open Regenerate Report Modal
const openRegenerateReportModalTool = {
    name: "slack_open_regenerate_report_modal",
    description: "Open a modal to collect instructions for regenerating a report",
    inputSchema: {
        type: "object",
        properties: {
            trigger_id: { type: "string", description: "Slack trigger_id from an interaction" },
            org_id: { type: "string", description: "Organization ID" },
            advertiser_name: { type: "string", description: "Advertiser name" },
            channel_id: { type: "string", description: "Channel ID" },
        },
        required: ["trigger_id", "org_id", "advertiser_name", "channel_id"],
    },
};
// New tool: Open Task Assignment Modal
const openTaskAssignmentModalTool = {
    name: "slack_open_task_assignment_modal",
    description: "Open a modal to assign a task to a member",
    inputSchema: {
        type: "object",
        properties: {
            trigger_id: { type: "string", description: "Slack trigger_id from an interaction" },
            channel_id: { type: "string", description: "Channel ID" },
            user_options: {
                type: "array",
                description: "Array of user options for assignment [{label, value}]",
                items: {
                    type: "object",
                    properties: {
                        label: { type: "string" },
                        value: { type: "string" },
                    },
                    required: ["label", "value"],
                },
            },
        },
        required: ["trigger_id", "channel_id", "user_options"],
    },
};
// New tool: Open Task Response Modal
const openTaskResponseModalTool = {
    name: "slack_open_task_response_modal",
    description: "Open a modal to let assignee submit a task response",
    inputSchema: {
        type: "object",
        properties: {
            trigger_id: { type: "string", description: "Slack trigger_id from an interaction" },
            channel_id: { type: "string", description: "Channel ID" },
            task_id: { type: "string", description: "Task ID" },
            assignee_id: { type: "string", description: "Assignee user ID" },
            assigner_id: { type: "string", description: "Assigner user ID" },
        },
        required: ["trigger_id", "channel_id", "task_id", "assignee_id", "assigner_id"],
    },
};
// New tool: Open Reject Task Modal
const openRejectTaskModalTool = {
    name: "slack_open_reject_task_modal",
    description: "Open a modal to let assignee give rejection reason",
    inputSchema: {
        type: "object",
        properties: {
            trigger_id: { type: "string", description: "Slack trigger_id from an interaction" },
            org_id: { type: "string", description: "Organization ID" },
            assignee_id: { type: "string", description: "Assignee user ID" },
            channel_id: { type: "string", description: "Channel ID" },
            assigner_id: { type: "string", description: "Assigner user ID" },
        },
        required: ["trigger_id", "org_id", "assignee_id", "channel_id", "assigner_id"],
    },
};
// New tool: Post Ephemeral Message
const postEphemeralTool = {
    name: "slack_post_ephemeral",
    description: "Send an ephemeral message to a user in a channel using chat.postEphemeral",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "Channel ID" },
            user_id: { type: "string", description: "User ID to send ephemeral message to" },
            text: { type: "string", description: "Message text" },
            conversation_id: { type: "string", description: "(Optional) Conversation ID for logging" },
        },
        required: ["bot_id", "channel_id", "user_id", "text"],
    },
};
// New tool: Open Conversation (DM or group DM)
const openConversationTool = {
    name: "slack_open_conversation",
    description: "Open a DM or group DM and return the channel_id",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            users: {
                type: "array",
                description: "Array of user IDs to open a conversation with",
                items: { type: "string" },
            },
        },
        required: ["bot_id", "users"],
    },
};
// New tool: Get Channel Members
const getChannelMembersTool = {
    name: "slack_get_channel_members",
    description: "Fetch a list of non-bot, active users in the given Slack channel using conversations.members",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "Channel ID" },
        },
        required: ["bot_id", "channel_id"],
    },
};
// Improved slack_post_message tool
const postMessageTool = {
    name: "slack_post_message",
    description: "Post a new message to a Slack channel (supports blocks and metadata)",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "The ID of the channel to post to" },
            text: { type: "string", description: "The message text to post" },
            blocks: { type: "array", description: "(Optional) Slack Block Kit blocks", items: { type: "object" } },
            metadata: { type: "object", description: "(Optional) Metadata for the message" },
            conversation_id: { type: "string", description: "(Optional) Conversation ID for logging" },
        },
        required: ["bot_id", "channel_id", "text"],
    },
};
// Improved slack_reply_to_thread tool
const replyToThreadTool = {
    name: "slack_reply_to_thread",
    description: "Reply to a specific message thread in Slack (supports blocks)",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "The ID of the channel containing the thread" },
            thread_ts: { type: "string", description: "The timestamp of the parent message in the format '1234567890.123456'." },
            text: { type: "string", description: "The reply text" },
            blocks: { type: "array", description: "(Optional) Slack Block Kit blocks", items: { type: "object" } },
            conversation_id: { type: "string", description: "(Optional) Conversation ID for logging" },
        },
        required: ["bot_id", "channel_id", "thread_ts", "text"],
    },
};
const addReactionTool = {
    name: "slack_add_reaction",
    description: "Add a reaction emoji to a message",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: {
                type: "string",
                description: "The ID of the channel containing the message",
            },
            channel_id: {
                type: "string",
                description: "The ID of the channel containing the message",
            },
            timestamp: {
                type: "string",
                description: "The timestamp of the message to react to",
            },
            reaction: {
                type: "string",
                description: "The name of the emoji reaction (without ::)",
            },
        },
        required: ["bot_id", "channel_id", "timestamp", "reaction"],
    },
};
const getChannelHistoryTool = {
    name: "slack_get_channel_history",
    description: "Get recent messages from a channel",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: {
                type: "string",
                description: "The ID of the channel",
            },
            limit: {
                type: "number",
                description: "Number of messages to retrieve (default 10)",
                default: 10,
            },
        },
        required: ["bot_id", "channel_id"],
    },
};
const getThreadRepliesTool = {
    name: "slack_get_thread_replies",
    description: "Get all replies in a message thread",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: {
                type: "string",
                description: "The ID of the channel containing the thread",
            },
            thread_ts: {
                type: "string",
                description: "The timestamp of the parent message in the format '1234567890.123456'. Timestamps in the format without the period can be converted by adding the period such that 6 numbers come after it.",
            },
        },
        required: ["bot_id", "channel_id", "thread_ts"],
    },
};
const getUsersTool = {
    name: "slack_get_users",
    description: "Get a list of all users in the workspace with their basic profile information",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            cursor: {
                type: "string",
                description: "Pagination cursor for next page of results",
            },
            limit: {
                type: "number",
                description: "Maximum number of users to return (default 100, max 200)",
                default: 100,
            },
        },
        required: ["bot_id"],
    },
};
const getUserProfileTool = {
    name: "slack_get_user_profile",
    description: "Get detailed profile information for a specific user",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            user_id: {
                type: "string",
                description: "The ID of the user",
            },
        },
        required: ["bot_id", "user_id"],
    },
};
// Event handling tools
const handleButtonClickTool = {
    name: "slack_handle_button_click",
    description: "Handle button click events from Slack interactive messages",
    inputSchema: {
        type: "object",
        properties: {
            action_id: { type: "string", description: "Action ID of the clicked button" },
            value: { type: "string", description: "Value of the button" },
            user_id: { type: "string", description: "User who clicked the button" },
            channel_id: { type: "string", description: "Channel where the interaction occurred" },
            message_ts: { type: "string", description: "Timestamp of the original message" }
        },
        required: ["action_id", "value", "user_id", "channel_id"]
    }
};

const handleModalSubmissionTool = {
    name: "slack_handle_modal_submission",
    description: "Handle modal form submissions from Slack",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            view_id: { type: "string", description: "ID of the submitted modal view" },
            user_id: { type: "string", description: "User who submitted the modal" },
            channel_id: { type: "string", description: "Channel where the modal was opened" },
            submission_data: { type: "object", description: "Data submitted in the modal form" },
            callback_id: { type: "string", description: "Callback ID of the modal" }
        },
        required: ["bot_id", "view_id", "user_id", "submission_data", "callback_id"]
    }
};

const handleMentionEventTool = {
    name: "slack_handle_mention_event",
    description: "Handle when the bot is mentioned in a message",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "Channel where the mention occurred" },
            user_id: { type: "string", description: "User who mentioned the bot" },
            text: { type: "string", description: "Full message text including the mention" },
            timestamp: { type: "string", description: "Timestamp of the message" }
        },
        required: ["bot_id", "channel_id", "user_id", "text", "timestamp"]
    }
};

const handleReactionAddedTool = {
    name: "slack_handle_reaction_added",
    description: "Handle when a reaction is added to a message",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "Channel where the reaction was added" },
            user_id: { type: "string", description: "User who added the reaction" },
            reaction: { type: "string", description: "Name of the reaction emoji" },
            message_ts: { type: "string", description: "Timestamp of the message that was reacted to" }
        },
        required: ["bot_id", "channel_id", "user_id", "reaction", "message_ts"]
    }
};

const handleReactionRemovedTool = {
    name: "slack_handle_reaction_removed",
    description: "Handle when a reaction is removed from a message",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "Channel where the reaction was removed" },
            user_id: { type: "string", description: "User who removed the reaction" },
            reaction: { type: "string", description: "Name of the reaction emoji" },
            message_ts: { type: "string", description: "Timestamp of the message" }
        },
        required: ["bot_id", "channel_id", "user_id", "reaction", "message_ts"]
    }
};

const handleMessageEventTool = {
    name: "slack_handle_message_event",
    description: "Handle general message events from Slack",
    inputSchema: {
        type: "object",
        properties: {
            bot_id: { type: "string", description: "Bot identifier to select credentials" },
            channel_id: { type: "string", description: "Channel where the message was sent" },
            user_id: { type: "string", description: "User who sent the message" },
            text: { type: "string", description: "Content of the message" },
            timestamp: { type: "string", description: "Timestamp of the message" },
            event_type: { type: "string", description: "Type of message event" }
        },
        required: ["bot_id", "channel_id", "user_id", "text", "timestamp"]
    }
};
class SlackClient {
    botHeaders;
    constructor(botToken) {
        this.botHeaders = {
            Authorization: `Bearer ${botToken}`,
            "Content-Type": "application/json",
        };
    }
    async getChannels(limit = 100, cursor) {
        const predefinedChannelIds = process.env.SLACK_CHANNEL_IDS;
        if (!predefinedChannelIds) {
            const params = new URLSearchParams({
                types: "public_channel",
                exclude_archived: "true",
                limit: Math.min(limit, 200).toString(),
                team_id: process.env.SLACK_TEAM_ID,
            });
            if (cursor) {
                params.append("cursor", cursor);
            }
            const response = await fetch(`https://slack.com/api/conversations.list?${params}`, { headers: this.botHeaders });
            return response.json();
        }
        const predefinedChannelIdsArray = predefinedChannelIds.split(",").map((id) => id.trim());
        const channels = [];
        for (const channelId of predefinedChannelIdsArray) {
            const params = new URLSearchParams({
                channel: channelId,
            });
            const response = await fetch(`https://slack.com/api/conversations.info?${params}`, { headers: this.botHeaders });
            const data = await response.json();
            if (data.ok && data.channel && !data.channel.is_archived) {
                channels.push(data.channel);
            }
        }
        return {
            ok: true,
            channels: channels,
            response_metadata: { next_cursor: "" },
        };
    }
    async postMessage(channel_id, text, blocks = undefined, metadata = undefined) {
        const payload = {
                channel: channel_id,
                text: text,
        };
        if (blocks) payload.blocks = blocks;
        if (metadata) payload.metadata = metadata;
        const response = await fetch("https://slack.com/api/chat.postMessage", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        const data = await response.json();
        console.log('Slack API response:', data); // Debug log
        return data;
    }
    async postReply(channel_id, thread_ts, text, blocks = undefined) {
        const payload = {
                channel: channel_id,
                thread_ts: thread_ts,
                text: text,
        };
        if (blocks) payload.blocks = blocks;
        const response = await fetch("https://slack.com/api/chat.postMessage", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async addReaction(channel_id, timestamp, reaction) {
        const response = await fetch("https://slack.com/api/reactions.add", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify({
                channel: channel_id,
                timestamp: timestamp,
                name: reaction,
            }),
        });
        return response.json();
    }
    async getChannelHistory(channel_id, limit = 10) {
        const params = new URLSearchParams({
            channel: channel_id,
            limit: limit.toString(),
        });
        const response = await fetch(`https://slack.com/api/conversations.history?${params}`, { headers: this.botHeaders });
        return response.json();
    }
    async getThreadReplies(channel_id, thread_ts) {
        const params = new URLSearchParams({
            channel: channel_id,
            ts: thread_ts,
        });
        const response = await fetch(`https://slack.com/api/conversations.replies?${params}`, { headers: this.botHeaders });
        return response.json();
    }
    async getUsers(limit = 100, cursor) {
        const params = new URLSearchParams({
            limit: Math.min(limit, 200).toString(),
            team_id: process.env.SLACK_TEAM_ID,
        });
        if (cursor) {
            params.append("cursor", cursor);
        }
        const response = await fetch(`https://slack.com/api/users.list?${params}`, {
            headers: this.botHeaders,
        });
        return response.json();
    }
    async getUserProfile(user_id) {
        const params = new URLSearchParams({
            user: user_id,
            include_labels: "true",
        });
        const response = await fetch(`https://slack.com/api/users.profile.get?${params}`, { headers: this.botHeaders });
        return response.json();
    }
    async openFeedbackModal(trigger_id, bot_id, org_id, advertiser_name, channel_id, conversation_id) {
        const { view } = buildFeedbackModal(trigger_id, bot_id, org_id, advertiser_name, channel_id, conversation_id);
        const payload = { trigger_id, view };
        const response = await fetch("https://slack.com/api/views.open", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async openRegenerateReportModal(trigger_id, bot_id, org_id, advertiser_name, channel_id, conversation_id) {
        const { view } = buildRegenerateReportModal(trigger_id, bot_id, org_id, advertiser_name, channel_id, conversation_id);
        const payload = { trigger_id, view };
        const response = await fetch("https://slack.com/api/views.open", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async openTaskAssignmentModal(trigger_id, bot_id, channel_id, user_options, org_id, conversation_id) {
        const { view } = buildTaskAssignmentModal(trigger_id, bot_id, channel_id, user_options, org_id, conversation_id);
        const payload = { trigger_id, view };
        const response = await fetch("https://slack.com/api/views.open", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async openTaskResponseModal(trigger_id, bot_id, channel_id, task_id, assignee_id, assigner_id, conversation_id) {
        const { view } = buildTaskResponseModal(trigger_id, bot_id, channel_id, task_id, assignee_id, assigner_id, conversation_id);
        const payload = { trigger_id, view };
        const response = await fetch("https://slack.com/api/views.open", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async openRejectTaskModal(trigger_id, bot_id, org_id, assignee_id, channel_id, assigner_id, conversation_id) {
        const { view } = buildRejectTaskModal(trigger_id, bot_id, org_id, assignee_id, channel_id, assigner_id, conversation_id);
        const payload = { trigger_id, view };
        const response = await fetch("https://slack.com/api/views.open", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async postEphemeral(channel_id, user_id, text) {
        const payload = {
            channel: channel_id,
            user: user_id,
            text: text,
        };
        const response = await fetch("https://slack.com/api/chat.postEphemeral", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async openConversation(users) {
        const payload = { users };
        const response = await fetch("https://slack.com/api/conversations.open", {
            method: "POST",
            headers: this.botHeaders,
            body: JSON.stringify(payload),
        });
        return response.json();
    }
    async getChannelMembers(channel_id) {
        const params = new URLSearchParams({ channel: channel_id });
        const response = await fetch(`https://slack.com/api/conversations.members?${params}`, {
            headers: this.botHeaders,
        });
        const data = await response.json();
        if (!data.ok) return data;
        // Optionally filter out bots and inactive users here if needed
        return data;
    }

    // Event handling methods
    async handleButtonClick(action_id, value, user_id, channel_id, message_ts, trigger_id) {
        try {
            // Process the button click based on action_id
            switch (action_id) {
                case "approve_report":
                    return await this.processReportApproval(value, user_id, channel_id);
                case "reject_report":
                    return await this.processReportRejection(value, user_id, channel_id);
                case "generate_report_again":
                    return await this.processReportRegeneration(value, user_id, channel_id);
                case "proceed_feedback_action":
                    return await this.processFeedbackProceed(value, user_id, channel_id);
                case "task_assignment_feedback_action":
                    return await this.processTaskAssignment(value, user_id, channel_id);
                case "send_task_response":
                    return await this.processTaskResponse(value, user_id, channel_id);
                case "assign_task":
                    return await this.processTaskAssignment(value, user_id, channel_id);
                case "reject_task_assignment":
                    return await this.processTaskRejection(value, user_id, channel_id);
                case "open_feedback_modal":
                    return await this.handleFeedback(value, user_id, channel_id, trigger_id);
                case "open_regenerate_report_modal":
                    return await this.handleRegenerateReport(value, user_id, channel_id, trigger_id);
                default:
                    return { ok: false, error: "Unknown action_id" };
            }
        } catch (error) {
            return { ok: false, error: error.message };
        }
    }

    async handleModalSubmission(view_id, user_id, submission_data, callback_id, channel_id) {
        try {
            // Process modal submission based on callback_id
            switch (callback_id) {
                case "feedback_modal":
                    return await this.processFeedbackSubmission(submission_data, user_id, channel_id);
                case "regenerate_report_modal":
                    return await this.processRegenerateReportSubmission(submission_data, user_id, channel_id);
                case "task_assignment_modal":
                    return await this.processTaskAssignmentSubmission(submission_data, user_id, channel_id);
                case "task_response_modal":
                    return await this.processTaskResponseSubmission(submission_data, user_id, channel_id);
                case "reject_task_modal":
                    return await this.processTaskRejectionSubmission(submission_data, user_id, channel_id);
                default:
                    return { ok: false, error: "Unknown callback_id" };
            }
        } catch (error) {
            return { ok: false, error: error.message };
        }
    }

    async handleMentionEvent(channel_id, user_id, text, timestamp) {
        try {
            // Extract command from mention text (remove bot mention)
            const command = text.replace(/<@[A-Z0-9]+>/, '').trim();
            
            // Process different commands
            if (command.toLowerCase().includes('help')) {
                return await this.sendHelpMessage(channel_id, user_id);
            } else if (command.toLowerCase().includes('status')) {
                return await this.sendStatusMessage(channel_id, user_id);
            } else if (command.toLowerCase().includes('report')) {
                return await this.sendReportInfo(channel_id, user_id);
            } else {
                return await this.sendDefaultResponse(channel_id, user_id, command);
            }
        } catch (error) {
            return { ok: false, error: error.message };
        }
    }

    async handleReactionAdded(channel_id, user_id, reaction, message_ts) {
        try {
            // Process reactions for quick actions
            switch (reaction) {
                case "white_check_mark":
                case "heavy_check_mark":
                    return await this.processQuickApproval(channel_id, user_id, message_ts);
                case "x":
                case "negative_squared_cross_mark":
                    return await this.processQuickRejection(channel_id, user_id, message_ts);
                case "eyes":
                    return await this.processMarkAsReviewed(channel_id, user_id, message_ts);
                default:
                    return { ok: true, message: "Reaction recorded" };
            }
        } catch (error) {
            return { ok: false, error: error.message };
        }
    }

    async handleReactionRemoved(channel_id, user_id, reaction, message_ts) {
        try {
            // Handle reaction removal (undo actions)
            switch (reaction) {
                case "white_check_mark":
                case "heavy_check_mark":
                    return await this.processApprovalUndo(channel_id, user_id, message_ts);
                case "x":
                case "negative_squared_cross_mark":
                    return await this.processRejectionUndo(channel_id, user_id, message_ts);
                default:
                    return { ok: true, message: "Reaction removal recorded" };
            }
        } catch (error) {
            return { ok: false, error: error.message };
        }
    }

    async handleMessageEvent(channel_id, user_id, text, timestamp, event_type) {
        try {
            // Process general message events
            // You can add logic here for keyword detection, logging, etc.
            return { 
                ok: true, 
                message: "Message processed", 
                event_type: event_type,
                timestamp: timestamp 
            };
        } catch (error) {
            return { ok: false, error: error.message };
        }
    }

    // Helper methods for processing specific actions
    async processReportApproval(value, user_id, channel_id) {
        // Parse value to extract org_id, org_name, conversation_id
        const parts = value.split('_');
        const org_id = parts[1];
        const org_name = parts[2];
        const conversation_id = parts[3];
        
        // Send approval confirmation
        const response = await this.postMessage(
            channel_id,
            `✅ Report approved by <@${user_id}> for ${org_name}`,
            [
                {
                    "type": "section",
                    "text": {
                        "type": "mrkdwn",
                        "text": `✅ *Report Approved*\n\nYour approval for the ${org_name} report has been recorded. The report is now finalized and archived.\n\nThank you for your feedback! 🙏`
                    }
                }
            ]
        );
        
        return { ok: true, action: "report_approved", org_id, org_name, user_id };
        
    }

    async processReportRejection(value, user_id, channel_id) {
        const parts = value.split('_');
        const org_id = parts[1];
        const org_name = parts[2];
        const conversation_id = parts[3];
        
        // Send rejection confirmation
        const response = await this.postMessage(
            channel_id,
            `❌ Report rejected by <@${user_id}> for ${org_name}`,
            [
                {
                    "type": "section",
                    "text": {
                        "type": "mrkdwn",
                        "text": `❌ *Report Rejected*\n\nYour rejection for the ${org_name} report has been recorded. The report will be regenerated based on your feedback.\n\nThank you for your feedback! 🙏`
                    }
                }
            ]
        );
        
        return { ok: true, action: "report_rejected", org_id, org_name, user_id };
    }

    async processReportRegeneration(value, user_id, channel_id) {
        const parts = value.split('|');
        const conversation_id = parts[0];
        const org_id = parts[1];
        const org_name = parts[2];
        
        // Send regeneration confirmation
        const response = await this.postMessage(
            channel_id,
            `🔄 Report regeneration requested by <@${user_id}> for ${org_name}`,
            [
                {
                    "type": "section",
                    "text": {
                        "type": "mrkdwn",
                        "text": `🔄 *Report Regeneration*\n\nYour request to regenerate the ${org_name} report has been received. A new report will be generated shortly.\n\nPlease wait for the updated report.`
                    }
                }
            ]
        );
        
        return { ok: true, action: "report_regeneration_requested", org_id , org_name, user_id};

    }

    async processFeedbackSubmission(submission_data, user_id, channel_id) {
        const feedback = submission_data.feedback_input?.value || "No feedback provided";
        
        // Send feedback acknowledgment
        const response = await this.postMessage(
            channel_id,
            `✅ Feedback received from <@${user_id}>`,
            [
                {
                    "type": "section",
                    "text": {
                        "type": "mrkdwn",
                        "text": `✅ *Feedback Received*\n\nThank you for your feedback: "${feedback}"\n\nYour feedback has been recorded and will be processed.`
                    }
                }
            ]
        );
        
        return { ok: true, action: "feedback_submitted", feedback, user_id };
    }

    async sendHelpMessage(channel_id, user_id) {
        const helpText = `🤖 *Bot Commands*\n\nAvailable commands:\n• \`help\` - Show this help message\n• \`status\` - Check bot status\n• \`report\` - Get report information`;
        
        const response = await this.postMessage(channel_id, helpText, [
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": helpText
                }
            }
        ]);
        
        return { ok: true, action: "help_sent", user_id };
    }

    async sendStatusMessage(channel_id, user_id) {
        const statusText = `✅ *Bot Status*\n\nThe bot is running and ready to process your requests.`;
        
        const response = await this.postMessage(channel_id, statusText, [
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": statusText
                }
            }
        ]);
        
        return { ok: true, action: "status_sent", user_id };
    }

    async sendReportInfo(channel_id, user_id) {
        const reportText = `📊 *Report Information*\n\nReports are generated weekly and sent to this channel. You can approve, reject, or request regeneration using the buttons on report messages.`;
        
        const response = await this.postMessage(channel_id, reportText, [
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": reportText
                }
            }
        ]);
        
        return { ok: true, action: "report_info_sent", user_id };
    }

    async sendDefaultResponse(channel_id, user_id, command) {
        const responseText = `🤖 I received your message: "${command}"\n\nUse \`help\` to see available commands.`;
        
        const response = await this.postMessage(channel_id, responseText, [
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": responseText
                }
            }
        ]);
        
        return { ok: true, action: "default_response_sent", user_id, command };
    }

    async processQuickApproval(channel_id, user_id, message_ts) {
        // Send quick approval confirmation
        const response = await this.postMessage(
            channel_id,
            `✅ Quick approval by <@${user_id}>`,
            [
                {
                    "type": "section",
                    "text": {
                        "type": "mrkdwn",
                        "text": `✅ *Quick Approval*\n\n<@${user_id}> approved this report with a reaction.`
                    }
                }
            ]
        );
        
        return { ok: true, action: "quick_approval", user_id };
    }

    async processQuickRejection(channel_id, user_id, message_ts) {
        // Send quick rejection confirmation
        const response = await this.postMessage(
            channel_id,
            `❌ Quick rejection by <@${user_id}>`,
            [
                {
                    "type": "section",
                    "text": {
                        "type": "mrkdwn",
                        "text": `❌ *Quick Rejection*\n\n<@${user_id}> rejected this report with a reaction.`
                    }
                }
            ]
        );
        
        return { ok: true, action: "quick_rejection", user_id };
    }

    async processMarkAsReviewed(channel_id, user_id, message_ts) {
        // Send review confirmation
        const response = await this.postMessage(
            channel_id,
            `👀 Marked as reviewed by <@${user_id}>`,
            [
                {
                    "type": "section",
                    "text": {
                        "type": "mrkdwn",
                        "text": `👀 *Marked as Reviewed*\n\n<@${user_id}> has reviewed this report.`
                    }
                }
            ]
        );
        
        return { ok: true, action: "marked_as_reviewed", user_id };
    }

    // Placeholder methods for other actions (implement as needed)
    async processFeedbackProceed(value, user_id, channel_id) {
        return { ok: true, action: "feedback_proceed", user_id };
    }

    async processTaskAssignment(value, user_id, channel_id) {
        return { ok: true, action: "task_assignment", user_id };
    }

    async processTaskResponse(value, user_id, channel_id) {
        return { ok: true, action: "task_response", user_id };
    }

    async processTaskRejection(value, user_id, channel_id) {
        return { ok: true, action: "task_rejection", user_id };
    }

    async processRegenerateReportSubmission(submission_data, user_id, privateMetadata) {
        console.log(`User ${userId} submitted regenerate report request`);
        // Extract all modal fields
        const userInput = values.additional_requirements?.additional_requirements?.value || '';
        // Parse private metadata
        const parts = privateMetadata.split('|');
        const bot_id = parts[0];
        const channelId = parts[1];
        const orgId = parts[2];
        const advertiserName = parts[3];
        const conversation_id = parts[4] || null;
        // Send acknowledgment and start background processing
        const slackClient = new SlackClient(botCredentials[bot_id]);
        await slackClient.postMessage(
            channelId,
            `🔄 Regenerating report for ${advertiserName} based on your feedback...`,
            [
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: `🔄 *Regenerating Report*\n\nI'm working on regenerating your report for ${advertiserName} with your requested changes. Please hold on for a moment! 🚀`
                    }
                }
            ]
        );
        // Log regeneration submission to Communication Infra
        await logToCommInfra(
            conversation_id,
            `Report regeneration submitted by user ${userId} for org ${orgId}`,
            "report_regeneration_submitted",
            { user_id: userId, org_id: orgId, channel_id: channelId, advertiserName, conversation_id },
            "HUMAN",
            "TEXT",
            { instructions: userInput },
            {}
        );
        // Connect to agent's /generate-report endpoint
        try {
            const agentUrl = process.env.AGENT_URL || "http://localhost:8000";
            await fetch(`${agentUrl}/generate-report`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    org_id: orgId,
                    user_id: userId,
                    channel_id: channelId,
                    conversation_id: conversation_id,
                    instructions: userInput
                })
            });
            console.log("POSTed regenerate report request to agent.");
        } catch (err) {
            console.error("Error posting to agent /generate-report:", err);
        }
        console.log("Report regeneration started");
    }
    async processTaskAssignmentSubmission(values, userId, privateMetadata) {
        console.log(`User ${userId} submitted task assignment`);
        // Extract all modal fields
        const parts = privateMetadata.split('|');
        const bot_id = parts[0];
        const channelId = parts[1];
        const org_id = parts[2];
        const conversation_id = parts[3]; // <-- Now the UUID
        // Extract form values
        const taskName = values.task_name_block?.task_name_input?.value || '';
        const assigneeId = values.assignee_block?.assignee_select?.selected_option?.value || '';
        const taskDetails = values.task_details_block?.task_details_input?.value || '';
        const reminderDuration = values.reminder_duration_block?.reminder_duration_input?.value || '';
        const slackClient = new SlackClient(botCredentials[bot_id]);

        // Send DM to assignee with blocks (with buttons)
        const im = await slackClient.openConversation([assigneeId]);
        if (im.ok && im.channel) {
            const imChannel = im.channel.id;
            await slackClient.postMessage(
                imChannel,
                `You have been assigned a new task!\n\n*Task Name:* ${taskName}\n*Description:* ${taskDetails}`,
                [
                    {
                        type: "section",
                        text: {
                            type: "mrkdwn",
                            text: `You have been assigned a new task!\n\n*Task Name:* ${taskName}\n*Description:* ${taskDetails}`
                        }
                    },
                    {
                        type: "actions",
                        elements: [
                            {
                                type: "button",
                                text: { type: "plain_text", text: "Send Response" },
                                value: `${bot_id}|${channelId}|${assigneeId}|${userId}|${userId}|${conversation_id}`,
                                action_id: "send_task_response"
                            },
                            {
                                type: "button",
                                text: { type: "plain_text", text: "Reject" },
                                value: `${bot_id}|${channelId}|${assigneeId}|${userId}|${userId}|${conversation_id}`,
                                action_id: "reject_task_assignment"
                            }
                        ]
                    }
                ]
            );
        }

        // Send message to channel
        await slackClient.postMessage(
            channelId,
            `:bell: *Task Assigned!* <@${assigneeId}> has been assigned a new task.\n*Task Name:* ${taskName}\n*Description:* ${taskDetails}`
        );

        // Log to CommInfra (match existing format)
        await logToCommInfra(
            conversation_id,
            `Task assigned by user ${userId} to user ${assigneeId}`,
            "task_assigned",
            { user_id: userId, assignee_id: assigneeId, org_id, conversation_id },
            "HUMAN",
            "TEXT",
            { task_name: taskName, task_details: taskDetails, reminder_duration: reminderDuration },
            {}
        );
    }
    async processTaskResponseSubmission(values, userId, privateMetadata) {
        console.log(`User ${userId} submitted task response`);
        // Extract form values
        const responseText = values.response_text_block?.response_text_input?.value || '';
        const responseLink = values.response_link_block?.response_link_input?.value || '';
        // Parse private metadata
        const parts = privateMetadata.split('|');
        const bot_id = parts[0];
        const channelId = parts[1];
        const task_id = parts[2];
        const assigneeId = parts[3];
        const assignerId = parts[4];
        const conversation_id = parts[5] || null;
        // Send response to assigner and channel
        const slackClient = new SlackClient(botCredentials[bot_id]);
        // Send DM to assigner
        const im = await slackClient.openConversation([assignerId]);
        if (!im.ok || !im.channel) {
            console.error("Failed to open DM channel for assigner:", im);
            return;
        }
        const imChannel = im.channel.id;
        await slackClient.postMessage(
            imChannel,
            `You have received a response to your assigned task:\n\n*Response:* ${responseText}${responseLink ? `\n*Reference Link:* ${responseLink}` : ''}`
        );
        // Send message to channel
        if (channelId) {
            await slackClient.postMessage(
                channelId,
                `Task assignment response from <@${userId}>:\n\n*Response:* ${responseText}${responseLink ? `\n*Reference Link:* ${responseLink}` : ''}`
            );
        }
        // Log to CommInfra (match existing format)
        await logToCommInfra(
            conversation_id,
            `Task response submitted by user ${userId}`,
            "task_response_submitted",
            { user_id: userId, assigner_id: assignerId, conversation_id },
            "HUMAN",
            "TEXT",
            { response_text: responseText, response_link: responseLink },
            {}
        );
    }
    async processTaskRejectionSubmission(values, userId, privateMetadata) {
        console.log(`User ${userId} submitted task rejection`);
        // Extract form values
        const rejectionReason = values.rejection_reason_block?.rejection_reason_input?.value || '';
        // Parse private metadata
        const parts = privateMetadata.split('|');
        const bot_id = parts[0];
        const channelId = parts[3];
        const conversation_id = parts[2] || null;
        const assignerId = parts[4];
        // Send rejection message to assigner and channel
        const slackClient = new SlackClient(botCredentials[bot_id]);
        await slackClient.postMessage(
            channelId,
            `Task was rejected by <@${userId}>.\n\n*Reason for Rejection:* ${rejectionReason}`
        );
        // Log to CommInfra (match existing format)
        await logToCommInfra(
            conversation_id,
            `Task rejection submitted by user ${userId}`,
            "task_rejection_submitted",
            { user_id: userId, assigner_id: assignerId, conversation_id },
            "HUMAN",
            "TEXT",
            { rejection_reason: rejectionReason },
            {}
        );
    }


    async processApprovalUndo(channel_id, user_id, message_ts) {
        return { ok: true, action: "approval_undone", user_id };
    }

    async processRejectionUndo(channel_id, user_id, message_ts) {
        return { ok: true, action: "rejection_undone", user_id };
    }

    async handleFeedback(value, user_id, channel_id, trigger_id) {
        const [bot_id, orgId, advertiserName, ...rest] = value.split('|');
        const slackClient = new SlackClient(botCredentials[bot_id]);
        const response = await slackClient.openFeedbackModal(trigger_id, bot_id, orgId, advertiserName, channel_id, rest[0]);
        console.log('Slack API response (handleFeedback):', response);
    }

    async handleRegenerateReport(value, user_id, channel_id, trigger_id) {
        const [bot_id, orgId, advertiserName, ...rest] = value.split('|');
        const slackClient = new SlackClient(botCredentials[bot_id]);
        const response = await slackClient.openRegenerateReportModal(trigger_id, bot_id, orgId, advertiserName, channel_id, rest[0]);
        console.log('Slack API response (handleRegenerateReport):', response);
    }
}

// Utility function to log to Communication Infra
async function logToCommInfra(conversation_id, messageContent, intent, entities, senderType = "HUMAN", messageType = "TEXT", annotations = {}, sourceEvent = {}) {
    const backendUrl = process.env.COMM_INFRA_URL;
    if (!backendUrl) {
        console.error("COMM_INFRA_URL not set in environment");
        return;
    }
    const url = `${backendUrl.replace(/\/$/, '')}/api/session/${conversation_id}/message`;
    const payload = {
        senderType,
        messageContent,
        messageType,
        intent,
        entities,
        annotations,
        sourceEvent
    };
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            const text = await response.text();
            console.error(`Failed to log to CommInfra: ${response.status} ${text}`);
        }
    } catch (err) {
        console.error("Error logging to CommInfra:", err);
    }
}

// Handle Slack interactive events (button clicks, modal submissions)
async function handleSlackInteractiveEvent(payload) {
    try {
        console.log("Processing Slack interactive event:", payload.type);
        
        // Route based on event type
        if (payload.type === 'block_actions') {
            await handleBlockActions(payload);
        } else if (payload.type === 'view_submission') {
            await handleViewSubmission(payload);
        } else {
            console.log("Unhandled event type:", payload.type);
        }
    } catch (error) {
        console.error("Error processing Slack interactive event:", error);
    }
}

// Handle button clicks and other block actions
async function handleBlockActions(payload) {
    const actions = payload.actions || [];
    const user = payload.user || {};
    const channel = payload.channel || {};
    const trigger_id = payload.trigger_id;
    
    console.log("Handling block actions:", actions.map(a => a.action_id));
    
    for (const action of actions) {
        const actionId = action.action_id;
        const actionValue = action.value || '';
        const userId = user.id;
        const channelId = channel.id;
        
        console.log(`Processing action: ${actionId} with value: ${actionValue}`);
        
        // Route to appropriate handler based on action_id
        switch (actionId) {
            case 'approve_report':
                await handleApproveReport(actionValue, userId, channelId);
                break;
            case 'reject_report':
                await handleRejectReport(actionValue, userId, channelId, trigger_id);
                break;
            case 'generate_report_again':
                await handleGenerateReportAgain(actionValue, userId, channelId, trigger_id);
                break;
            case 'assign_task':
            case 'task_assignment_feedback_action':
                await handleTaskAssignment(actionValue, userId, channelId, trigger_id);
                break;
            case 'send_task_response':
                await handleTaskResponse(actionValue, userId, channelId, trigger_id);
                break;
            case 'reject_task_assignment':
                await handleTaskRejection(actionValue, userId, channelId, trigger_id);
                break;
            case 'open_feedback_modal': {
                const [bot_id, orgId, advertiserName, ...rest] = actionValue.split('|');
                const slackClient = new SlackClient(botCredentials[bot_id]);
                await slackClient.openFeedbackModal(trigger_id, bot_id, orgId, advertiserName, channelId, rest[0]);
                break;
            }
            case 'open_regenerate_report_modal': {
                const [bot_id, orgId, advertiserName, ...rest] = actionValue.split('|');
                const slackClient = new SlackClient(botCredentials[bot_id]);
                await slackClient.openRegenerateReportModal(trigger_id, bot_id, orgId, advertiserName, channelId, rest[0]);
                break;
            }
            case 'proceed_and_close': {
                await handleProceedAndClose(actionValue, userId, channelId);
                break;
            }
            default:
                console.log(`Unhandled action_id: ${actionId}`);
        }
    }
}

// Handle modal submissions
async function handleViewSubmission(payload) {
    const view = payload.view || {};
    const user = payload.user || {};
    const callbackId = view.callback_id;
    const userId = user.id;
    const state = view.state || {};
    const values = state.values || {};
    const privateMetadata = view.private_metadata || '';
    
    console.log(`Handling modal submission: ${callbackId}`);
    
    // Route to appropriate handler based on callback_id
    switch (callbackId) {
        case 'feedback_modal':
            await handleFeedbackSubmission(values, userId, privateMetadata);
            break;
        case 'regenerate_report_modal':
            await handleRegenerateReportSubmission(values, userId, privateMetadata);
            break;
        case 'task_assignment_modal':
            await handleTaskAssignmentSubmission(values, userId, privateMetadata);
            break;
        case 'task_response_modal':
            await handleTaskResponseSubmission(values, userId, privateMetadata);
            break;
        case 'reject_task_modal':
            await handleTaskRejectionSubmission(values, userId, privateMetadata);
            break;
        default:
            console.log(`Unhandled callback_id: ${callbackId}`);
    }
}

// Handler functions for different actions
async function handleApproveReport(value, userId, channelId) {
    const [bot_id, orgId, advertiserName, conversation_id] = value.split('|');
    const slackClient = new SlackClient(botCredentials[bot_id]);
    const response = await slackClient.postMessage(
        channelId,
        `✅ Report approved! Thank you for your feedback.`,
        [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `✅ *Report Approved*\n\nYour approval for the ${advertiserName} report has been recorded. The report is now finalized and archived.\n\nThank you for your feedback! 🙏`
                }
            }
        ]
    );
     // 1. Call the agent's session close endpoint
    try {
        const agentUrl = process.env.COMM_INFRA_URL || "http://localhost:8000";
        await fetch(`${agentUrl}/api/session/${conversation_id}/end`, {
            method: "POST",
            headers: { "Content-Type": "application/json" }
        });
    } catch (err) {
        console.error("Error closing session in agent:", err);
    }
    // Log approval to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Report approved by user ${userId} for org ${orgId}`,
        "report_approved",
        { user_id: userId, org_id: orgId, channel_id: channelId, advertiserName, conversation_id },
        "HUMAN",
        "TEXT",
        {},
        {}
    );
    console.log('Slack API response (approve):', response);
}

async function handleRejectReport(value, userId, channelId, triggerId) {
    const [bot_id, orgId, advertiserName, conversation_id] = value.split('|');
    const slackClient = new SlackClient(botCredentials[bot_id]);
    const response = await slackClient.openFeedbackModal(triggerId, bot_id, orgId, advertiserName, channelId, conversation_id);
    // Log rejection initiation to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Report rejection initiated by user ${userId} for org ${orgId}`,
        "report_reject_initiated",
        { user_id: userId, org_id: orgId, channel_id: channelId, advertiserName, conversation_id },
        "HUMAN",
        "TEXT",
        {},
        {}
    );
    console.log('Slack API response (reject):', response);
}

async function handleGenerateReportAgain(value, userId, channelId, triggerId) {
    const [bot_id, orgId, advertiserName, conversation_id] = value.split('|');
    const slackClient = new SlackClient(botCredentials[bot_id]);
    const response = await slackClient.openRegenerateReportModal(triggerId, bot_id, orgId, advertiserName, channelId, conversation_id);
    // Log regeneration initiation to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Report regeneration requested by user ${userId} for org ${orgId}`,
        "report_regeneration_initiated",
        { user_id: userId, org_id: orgId, channel_id: channelId, advertiserName, conversation_id },
        "HUMAN",
        "TEXT",
        {},
        {}
    );
    console.log('Slack API response (regenerate):', response);
}
async function handleProceedAndClose(value, userId, channelId) {
    const [bot_id, orgId, orgName, conversation_id] = value.split('|');
    const slackClient = new SlackClient(botCredentials[bot_id]);

    // 1. Post confirmation to Slack (optional)
    await slackClient.postMessage(
        channelId,
        `✅ Session closed!`,
        [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `✅ *Session Closed*\n\nThe session for ${orgName} has been closed.`
                }
            }
        ]
    );

    // 2. Call the agent's session close endpoint
    try {
        const agentUrl = process.env.COMM_INFRA_URL || "http://localhost:8000";
        await fetch(`${agentUrl}/api/session/${conversation_id}/end`, {
            method: "POST",
            headers: { "Content-Type": "application/json" }
        });
    } catch (err) {
        console.error("Error closing session in agent:", err);
    }

    // 3. Log to CommInfra
    await logToCommInfra(
        conversation_id,
        `Session closed by user ${userId} for org ${orgId}`,
        "session_closed",
        { user_id: userId, org_id: orgId, channel_id: channelId, orgName, conversation_id },
        "HUMAN",
        "TEXT",
        {},
        {}
    );
}

async function handleTaskAssignment(value, userId, channelId, triggerId) {
    // value = "ShiftAiBot|cdc1c981-e7c2-4373-987c-3fcf29ad405a|Katansi.com|7d96b8ae-84ae-4fa4-b0c1-a70d58ba2623"
    const [bot_id, org_id, org_name, conversation_id] = value.split('|');
    const slackClient = new SlackClient(botCredentials[bot_id]);
    const membersResp = await slackClient.getChannelMembers(channelId);
    const members = Array.isArray(membersResp.members) ? membersResp.members : [];
    // Fetch all users in one call
    const allUsersResp = await slackClient.getUsers();
    const allUsers = allUsersResp.members || [];
    const userIdToName = {};
    for (const user of allUsers) {
        if (!user.deleted && !user.is_bot) {
            userIdToName[user.id] = user.profile.display_name || user.profile.real_name || user.name || user.id;
        }
    }
    const userOptions = members.map(userId => ({
        text: { type: 'plain_text', text: userIdToName[userId] || userId, emoji: true },
        value: userId
    }));
    // Pass org_id and conversation_id to the modal builder
    const modalResp = await slackClient.openTaskAssignmentModal(triggerId, bot_id, channelId, userOptions, org_id, conversation_id);
    console.log('Slack modal open response (task assignment):', modalResp);
    // Log task assignment initiation to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Task assignment initiated by user <@${userId}> for org <@${org_id}>`,
        'task_assignment_initiated',
        { org_id, user_id: userId },
        'HUMAN',
        'TEXT',
        {} // annotations
    );
}

async function handleTaskResponse(value, userId, channelId, triggerId) {
    // value = "ShiftAiBot|C091SLUVA4D|U091B6RN81M|U091B6RN81M|U091B6RN81M|<conversation_id>"
    const [bot_id, channel_id, task_id, assignee_id, assigner_id, conversation_id] = value.split('|');
    const slackClient = new SlackClient(botCredentials[bot_id]);
    const response = await slackClient.openTaskResponseModal(triggerId, bot_id, channel_id, task_id, assignee_id, assigner_id, conversation_id);
    console.log('Slack API response (task response):', response);
    // Log task response initiation to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Task response initiated by user ${userId}`,
        "task_response_initiated",
        { user_id: userId, channel_id: channelId, conversation_id },
        "HUMAN",
        "TEXT",
        {},
        {}
    );
}

async function handleTaskRejection(value, userId, channelId, triggerId) {
    // value = "ShiftAiBot|U091B6RN81M|U091B6RN81M|D093UUXSENA|U091B6RN81M|<conversation_id>"
    const [bot_id, org_id, assignee_id, channel_id, assigner_id, conversation_id] = value.split('|');
    const slackClient = new SlackClient(botCredentials[bot_id]);
    const response = await slackClient.openRejectTaskModal(triggerId, bot_id, org_id, assignee_id, channel_id, assigner_id, conversation_id);
    console.log('Slack API response (task rejection):', response);
    // Log task rejection initiation to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Task rejection initiated by user ${userId}`,
        "task_rejection_initiated",
        { user_id: userId, channel_id: channelId, conversation_id },
        "HUMAN",
        "TEXT",
        {},
        {}
    );
}

// Handler functions for modal submissions
async function handleFeedbackSubmission(values, userId, privateMetadata) {
    console.log(`User ${userId} submitted feedback`);
    // Extract all modal fields
    const feedbackText = values.rejection_reasons?.rejection_reasons?.value || '';
    const adImprovements = values.ad_improvements?.ad_improvements?.value || '';
    const taskAssignments = values.task_assignments?.task_assignments?.value || '';
    // Parse private metadata
    const parts = privateMetadata.split('|');
    const bot_id = parts[0];
    const channelId = parts[1];
    const orgId = parts[2];
    const advertiserName = parts[3];
    const conversation_id = parts[4] || null;
    // Send acknowledgment
    const slackClient = new SlackClient(botCredentials[bot_id]);
    await slackClient.postMessage(
        channelId,
        `✅ Feedback received for ${advertiserName}. Thank you!`,
        [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `✅ *Feedback Received*\nThank you for your feedback...!`
                }
            }
        ]
    );
    // Log feedback submission to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Report rejected by user ${userId} for org ${orgId}. Feedback: ${feedbackText}${adImprovements ? `. Ad Improvements: ${adImprovements}` : ''}${taskAssignments ? `. Task Assignments: ${taskAssignments}` : ''}`,
        "report_rejected",
        { user_id: userId, org_id: orgId, channel_id: channelId, advertiserName, conversation_id },
        "HUMAN",
        "TEXT",
        { feedback: feedbackText, ad_improvements: adImprovements, task_assignments: taskAssignments },
        {}
    );
    console.log("Feedback processed successfully");
}

async function handleRegenerateReportSubmission(values, userId, privateMetadata) {
    console.log(`User ${userId} submitted regenerate report request`);
    // Extract all modal fields
    const userInput = values.additional_requirements?.additional_requirements?.value || '';
    // Parse private metadata
    const parts = privateMetadata.split('|');
    const bot_id = parts[0];
    const channelId = parts[1];
    const orgId = parts[2];
    const advertiserName = parts[3];
    const conversation_id = parts[4] || null;
    // Send acknowledgment and start background processing
    const slackClient = new SlackClient(botCredentials[bot_id]);
    await slackClient.postMessage(
        channelId,
        `🔄 Regenerating report for ${advertiserName} based on your feedback...`,
        [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `🔄 *Regenerating Report*\n\nI'm working on regenerating your report for ${advertiserName} with your requested changes. Please hold on for a moment! 🚀`
                }
            }
        ]
    );
    // Log regeneration submission to Communication Infra
    await logToCommInfra(
        conversation_id,
        `Report regeneration submitted by user ${userId} for org ${orgId}. Instructions: ${userInput}`,
        "report_regeneration_submitted",
        { user_id: userId, org_id: orgId, channel_id: channelId, advertiserName, conversation_id },
        "HUMAN",
        "TEXT",
        { instructions: userInput },
        {}
    );
    // Connect to agent's /generate-report endpoint
    try {
        const agentUrl = process.env.AGENT_URL || "http://localhost:8000";
        await fetch(`${agentUrl}/generate-report`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                org_id: orgId,
                user_id: userId,
                channel_id: channelId,
                conversation_id: conversation_id,
                instructions: userInput
            })
        });
        console.log("POSTed regenerate report request to agent.");
    } catch (err) {
        console.error("Error posting to agent /generate-report:", err);
    }
    console.log("Report regeneration started");
}

async function handleTaskAssignmentSubmission(values, userId, privateMetadata) {
    console.log(`User ${userId} submitted task assignment`);
    // Extract all modal fields
    const parts = privateMetadata.split('|');
    const bot_id = parts[0];
    const channelId = parts[1];
    const org_id = parts[2];
    const conversation_id = parts[3]; // <-- Now the UUID
    // Extract form values
    const taskName = values.task_name_block?.task_name_input?.value || '';
    const assigneeId = values.assignee_block?.assignee_select?.selected_option?.value || '';
    const taskDetails = values.task_details_block?.task_details_input?.value || '';
    const reminderDuration = values.reminder_duration_block?.reminder_duration_input?.value || '';
    const slackClient = new SlackClient(botCredentials[bot_id]);

    // Send DM to assignee with blocks (with buttons)
    const im = await slackClient.openConversation([assigneeId]);
    if (im.ok && im.channel) {
        const imChannel = im.channel.id;
        await slackClient.postMessage(
            imChannel,
            `You have been assigned a new task!\n\n*Task Name:* ${taskName}\n*Description:* ${taskDetails}`,
            [
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: `You have been assigned a new task!\n\n*Task Name:* ${taskName}\n*Description:* ${taskDetails}`
                    }
                },
                {
                    type: "actions",
                    elements: [
                        {
                            type: "button",
                            text: { type: "plain_text", text: "Send Response" },
                            value: `${bot_id}|${channelId}|${assigneeId}|${userId}|${userId}|${conversation_id}`,
                            action_id: "send_task_response"
                        },
                        {
                            type: "button",
                            text: { type: "plain_text", text: "Reject" },
                            value: `${bot_id}|${channelId}|${assigneeId}|${userId}|${userId}|${conversation_id}`,
                            action_id: "reject_task_assignment"
                        }
                    ]
                }
            ]
        );
    }

    // Send message to channel
    await slackClient.postMessage(
        channelId,
        `:bell: *Task Assigned!* <@${assigneeId}> has been assigned a new task.\n*Task Name:* ${taskName}\n*Description:* ${taskDetails}`
    );

    // Log to CommInfra (match existing format)
    await logToCommInfra(
        conversation_id,
        `Task assigned by user ${userId} to user ${assigneeId}. Task Name: ${taskName}. Task Details: ${taskDetails}${reminderDuration ? `. Reminder Duration: ${reminderDuration} minutes` : ''}`,
        "task_assigned",
        { user_id: userId, assignee_id: assigneeId, org_id, conversation_id },
        "HUMAN",
        "TEXT",
        { task_name: taskName, task_details: taskDetails, reminder_duration: reminderDuration },
        {}
    );
}

async function handleTaskResponseSubmission(values, userId, privateMetadata) {
    console.log(`User ${userId} submitted task response`);
    // Extract form values
    const responseText = values.response_text_block?.response_text_input?.value || '';
    const responseLink = values.response_link_block?.response_link_input?.value || '';
    // Parse private metadata
    const parts = privateMetadata.split('|');
    const bot_id = parts[0];
    const channelId = parts[1];
    const task_id = parts[2];
    const assigneeId = parts[3];
    const assignerId = parts[4];
    const conversation_id = parts[5] || null;
    // Send response to assigner and channel
    const slackClient = new SlackClient(botCredentials[bot_id]);
    // Send DM to assigner
    const im = await slackClient.openConversation([assignerId]);
    if (!im.ok || !im.channel) {
        console.error("Failed to open DM channel for assigner:", im);
        return;
    }
    const imChannel = im.channel.id;
    await slackClient.postMessage(
        imChannel,
        `You have received a response to your assigned task:\n\n*Response:* ${responseText}${responseLink ? `\n*Reference Link:* ${responseLink}` : ''}`
    );
    // Send message to channel
    if (channelId) {
        await slackClient.postMessage(
            channelId,
            `Task assignment response from <@${userId}>:\n\n*Response:* ${responseText}${responseLink ? `\n*Reference Link:* ${responseLink}` : ''}`
        );
    }
    // Log to CommInfra (match existing format)
    await logToCommInfra(
        conversation_id,
        `Task response submitted by user ${userId}. Response: ${responseText}${responseLink ? `. Reference Link: ${responseLink}` : ''}`,
        "task_response_submitted",
        { user_id: userId, assigner_id: assignerId, conversation_id },
        "HUMAN",
        "TEXT",
        { response_text: responseText, response_link: responseLink },
        {}
    );
}

async function handleTaskRejectionSubmission(values, userId, privateMetadata) {
    const parts = privateMetadata.split('|');
    const bot_id = parts[0];
    // const org_id = parts[1];
    const assignee_id = parts[2];
    const channel_id = parts[1];
    const assigner_id = parts[4];
    const conversation_id = parts[5];
    const rejectionReason = values.rejection_reason_block?.rejection_reason_input?.value || '';
    
    // Send rejection message to channel
    const slackClient = new SlackClient(botCredentials[bot_id]);
    await slackClient.postMessage(
        channel_id,
        `Task assignment rejected by <@${userId}>.\n\n*Reason for Rejection:* ${rejectionReason}`
    );

    // Log the rejection reason to CommInfra
    await logToCommInfra(
        conversation_id,
        `Task rejected by user ${userId}. Reason for Rejection: ${rejectionReason}`,
        "task_rejected",
        { user_id: userId, channel_id, conversation_id },
        "HUMAN",
        "TEXT",
        { rejection_reason: rejectionReason },
        {}
    );
}

async function main() {
    console.log("Starting Slack MCP Server...");
    const server = new Server({
        name: "Slack MCP Server",
        version: "1.0.0",
    }, {
        capabilities: {
            tools: {},
        },
    });

    // Handler for CallToolRequest
    async function callToolHandler(request) {
        // Extract bot_id from arguments
        const bot_id = request.params.arguments?.bot_id;
        console.log('MCP Tool Request Debug:');
        console.log('Request name:', request.params.name);
        console.log('Bot ID from request:', bot_id);
        console.log('Available bot IDs:', Object.keys(botCredentials));
        console.log('Bot token exists for this ID:', !!botCredentials[bot_id]);
        
        const botToken = botCredentials[bot_id];
        const teamId = botTeams[bot_id];
        if (!botToken) throw new Error(`Unknown bot_id: ${bot_id}`);
        const slackClient = new SlackClient(botToken);
        try {
            if (!request.params.arguments) {
                throw new Error("No arguments provided");
            }
            switch (request.params.name) {
                case "slack_list_channels": {
                    const args = request.params.arguments;
                    const response = await slackClient.getChannels(args.limit, args.cursor);
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_post_message": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.text) {
                        throw new Error("Missing required arguments: channel_id and text");
                    }
                    const response = await slackClient.postMessage(
                        args.channel_id,
                        args.text,
                        args.blocks,
                        args.metadata
                    );
                    
                    // Log to Communication Infrastructure if conversation_id provided
                    if (args.conversation_id) {
                        await logToCommInfra(
                            args.conversation_id,
                            `${args.text}`,
                            "message_sent",
                            { channel_id: args.channel_id, bot_id: args.bot_id },
                            "BOT",
                            "TEXT",
                            {},
                            {}
                        );
                    }
                    
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_reply_to_thread": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.thread_ts || !args.text) {
                        throw new Error("Missing required arguments: channel_id, thread_ts, and text");
                    }
                    const response = await slackClient.postReply(
                        args.channel_id,
                        args.thread_ts,
                        args.text,
                        args.blocks
                    );
                    
                    // Log to Communication Infrastructure if conversation_id provided
                    if (args.conversation_id) {
                        await logToCommInfra(
                            args.conversation_id,
                            `${args.text}`,
                            "thread_reply_sent",
                            { channel_id: args.channel_id, bot_id: args.bot_id, thread_ts: args.thread_ts },
                            "BOT",
                            "TEXT",
                            {},
                            {}
                        );
                    }
                    
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_add_reaction": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.timestamp || !args.reaction) {
                        throw new Error("Missing required arguments: channel_id, timestamp, and reaction");
                    }
                    const response = await slackClient.addReaction(args.channel_id, args.timestamp, args.reaction);
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_get_channel_history": {
                    const args = request.params.arguments;
                    if (!args.channel_id) {
                        throw new Error("Missing required argument: channel_id");
                    }
                    const response = await slackClient.getChannelHistory(args.channel_id, args.limit);
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_get_thread_replies": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.thread_ts) {
                        throw new Error("Missing required arguments: channel_id and thread_ts");
                    }
                    const response = await slackClient.getThreadReplies(args.channel_id, args.thread_ts);
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_get_users": {
                    const args = request.params.arguments;
                    const response = await slackClient.getUsers(args.limit, args.cursor);
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_get_user_profile": {
                    const args = request.params.arguments;
                    if (!args.user_id) {
                        throw new Error("Missing required argument: user_id");
                    }
                    const response = await slackClient.getUserProfile(args.user_id);
                    return { content: [{ type: "text", text: response }] };
                }
                // New tools
                case "slack_open_feedback_modal": {
                    const args = request.params.arguments;
                    const response = await slackClient.openFeedbackModal(
                        args.trigger_id,
                        args.bot_id,
                        args.org_id,
                        args.advertiser_name,
                        args.channel_id,
                        args.conversation_id
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_open_regenerate_report_modal": {
                    const args = request.params.arguments;
                    const response = await slackClient.openRegenerateReportModal(
                        args.trigger_id,
                        args.bot_id,
                        args.org_id,
                        args.advertiser_name,
                        args.channel_id,
                        args.conversation_id
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_open_task_assignment_modal": {
                    const args = request.params.arguments;
                    const response = await slackClient.openTaskAssignmentModal(
                        args.trigger_id,
                        args.bot_id,
                        args.channel_id,
                        args.user_options,
                        args.org_id,
                        args.conversation_id
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_open_task_response_modal": {
                    const args = request.params.arguments;
                    const response = await slackClient.openTaskResponseModal(
                        args.trigger_id,
                        args.bot_id,
                        args.channel_id,
                        args.task_id,
                        args.assignee_id,
                        args.assigner_id,
                        args.conversation_id
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_open_reject_task_modal": {
                    const args = request.params.arguments;
                    const response = await slackClient.openRejectTaskModal(
                        args.trigger_id,
                        args.bot_id,
                        args.org_id,
                        args.assignee_id,
                        args.channel_id,
                        args.assigner_id,
                        args.conversation_id
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_post_ephemeral": {
                    const args = request.params.arguments;
                    const response = await slackClient.postEphemeral(
                        args.channel_id,
                        args.user_id,
                        args.text
                    );
                    
                    // Log to Communication Infrastructure if conversation_id provided
                    if (args.conversation_id) {
                        await logToCommInfra(
                            args.conversation_id,
                            `${args.text}`,
                            "ephemeral_message_sent",
                            { channel_id: args.channel_id, bot_id: args.bot_id, user_id: args.user_id },
                            "BOT",
                            "TEXT",
                            {},
                            {}
                        );
                    }
                    
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_open_conversation": {
                    const args = request.params.arguments;
                    const response = await slackClient.openConversation(args.users);
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_get_channel_members": {
                    const args = request.params.arguments;
                    const response = await slackClient.getChannelMembers(args.channel_id);
                    return { content: [{ type: "text", text: response }] };
                }
                // Event handling tools
                case "slack_handle_button_click": {
                    const args = request.params.arguments;
                    if (!args.action_id || !args.value || !args.user_id || !args.channel_id) {
                        throw new Error("Missing required arguments: action_id, value, user_id, and channel_id");
                    }
                    const response = await slackClient.handleButtonClick(
                        args.action_id,
                        args.value,
                        args.user_id,
                        args.channel_id,
                        args.message_ts,
                        args.trigger_id
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_handle_modal_submission": {
                    const args = request.params.arguments;
                    if (!args.view_id || !args.user_id || !args.submission_data || !args.callback_id) {
                        throw new Error("Missing required arguments: view_id, user_id, submission_data, and callback_id");
                    }
                    const response = await slackClient.handleModalSubmission(
                        args.view_id,
                        args.user_id,
                        args.submission_data,
                        args.callback_id,
                        args.channel_id
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_handle_mention_event": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.user_id || !args.text || !args.timestamp) {
                        throw new Error("Missing required arguments: channel_id, user_id, text, and timestamp");
                    }
                    const response = await slackClient.handleMentionEvent(
                        args.channel_id,
                        args.user_id,
                        args.text,
                        args.timestamp
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_handle_reaction_added": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.user_id || !args.reaction || !args.message_ts) {
                        throw new Error("Missing required arguments: channel_id, user_id, reaction, and message_ts");
                    }
                    const response = await slackClient.handleReactionAdded(
                        args.channel_id,
                        args.user_id,
                        args.reaction,
                        args.message_ts
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_handle_reaction_removed": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.user_id || !args.reaction || !args.message_ts) {
                        throw new Error("Missing required arguments: channel_id, user_id, reaction, and message_ts");
                    }
                    const response = await slackClient.handleReactionRemoved(
                        args.channel_id,
                        args.user_id,
                        args.reaction,
                        args.message_ts
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                case "slack_handle_message_event": {
                    const args = request.params.arguments;
                    if (!args.channel_id || !args.user_id || !args.text || !args.timestamp) {
                        throw new Error("Missing required arguments: channel_id, user_id, text, and timestamp");
                    }
                    const response = await slackClient.handleMessageEvent(
                        args.channel_id,
                        args.user_id,
                        args.text,
                        args.timestamp,
                        args.event_type
                    );
                    return { content: [{ type: "text", text: response }] };
                }
                default:
                    throw new Error(`Unknown tool: ${request.params.name}`);
            }
        } catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: { error: error instanceof Error ? error.message : String(error) },
                    },
                ],
            };
        }
    }

    // Handler for ListToolsRequest
    async function listToolsHandler() {
        return {
            tools: [
                listChannelsTool,
                postMessageTool,
                replyToThreadTool,
                addReactionTool,
                getChannelHistoryTool,
                getThreadRepliesTool,
                getUsersTool,
                getUserProfileTool,
                openFeedbackModalTool,
                openRegenerateReportModalTool,
                openTaskAssignmentModalTool,
                openTaskResponseModalTool,
                openRejectTaskModalTool,
                postEphemeralTool,
                openConversationTool,
                getChannelMembersTool,
                // Event handling tools
                handleButtonClickTool,
                handleModalSubmissionTool,
                handleMentionEventTool,
                handleReactionAddedTool,
                handleReactionRemovedTool,
                handleMessageEventTool,
            ],
        };
    }

    // HTTP server instead of stdio
    const PORT = process.env.PORT || 3000;
    const httpServer = http.createServer(async (req, res) => {
        if (req.method === "POST" && req.url === "/mcp") {
            let body = "";
            req.on("data", chunk => { body += chunk; });
            req.on("end", async () => {
                try {
                    const mcpRequest = JSON.parse(body);
                    let result;
                    if (mcpRequest.type === "CallToolRequest") {
                        result = await callToolHandler(mcpRequest);
                    } else if (mcpRequest.type === "ListToolsRequest") {
                        result = await listToolsHandler();
                    } else {
                        throw new Error("Unknown request type");
                    }
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify(result));
                } catch (err) {
                    res.writeHead(500, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ error: err.message }));
                }
            });
        } else if (req.method === "POST" && req.url === "/slack/interactive-endpoint") {
            // Handle Slack interactive events (button clicks, modal submissions)
            let body = "";
            req.on("data", chunk => { body += chunk; });
            req.on("end", async () => {
                try {
                    // Parse form data
                    const formData = new URLSearchParams(body);
                    const payload = JSON.parse(formData.get('payload'));
                    
                    console.log("Received Slack interactive event:", JSON.stringify(payload, null, 2));
                    
                    // Always respond immediately to avoid Slack timeouts
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({})); // Respond with empty object to close modals
                    
                    // Process the event asynchronously
                    await handleSlackInteractiveEvent(payload);
                    
                } catch (err) {
                    console.error("Error handling Slack interactive event:", err);
                    // Still respond 200 to avoid Slack retries
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ status: "error", message: err.message }));
                }
            });
        } else if (req.method === "GET" && req.url === "/health") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ status: "ok", message: "MCP server is healthy" }));
        } else {
            res.writeHead(404);
            res.end();
        }
    });
    httpServer.listen(3000, () => {
        console.log(`Slack MCP Server running on http://localhost:3000`);
    });
}
main().catch((error) => {
    console.error("Fatal error in main():", error);
    process.exit(1);
});