// slackModals.js
// Defines functions to build Slack modal dialogs for feedback, report regeneration, task assignment, task response, and task rejection workflows.

export function buildFeedbackModal(trigger_id, bot_id, org_id, advertiser_name = "this report", channel_id = "", conversation_id = "") {
    if (!advertiser_name || advertiser_name === "Unknown") advertiser_name = "this report";
    let title_text = advertiser_name.length > 15 ? advertiser_name.slice(0, 12) + "..." : advertiser_name;
    title_text = (title_text + " Feedback").slice(0, 25);
    const private_metadata = `${bot_id}|${channel_id}|${org_id}|${advertiser_name}|${conversation_id}`;
    return {
        trigger_id,
        view: {
            type: "modal",
            callback_id: "feedback_modal",
            title: { type: "plain_text", text: "Report Feedback", emoji: true },
            submit: { type: "plain_text", text: "Submit Feedback", emoji: true },
            close: { type: "plain_text", text: "Cancel", emoji: true },
            blocks: [
                { type: "section", text: { type: "mrkdwn", text: "Please provide feedback on the report. This will help us improve future reports." } },
                { type: "input", block_id: "rejection_reasons", element: { type: "plain_text_input", action_id: "rejection_reasons", multiline: true, placeholder: { type: "plain_text", text: "Please explain why you're rejecting this report...", emoji: true } }, label: { type: "plain_text", text: "Reasons for Rejection", emoji: true } },
                { type: "input", block_id: "ad_improvements", element: { type: "plain_text_input", action_id: "ad_improvements", multiline: true, placeholder: { type: "plain_text", text: "Please suggest improvements for better ad performance...", emoji: true } }, label: { type: "plain_text", text: "Improvements for Better Ads", emoji: true }, optional: true },
                { type: "input", block_id: "task_assignments", element: { type: "plain_text_input", action_id: "task_assignments", multiline: true, placeholder: { type: "plain_text", text: "Please specify any task assignments or action items...", emoji: true } }, label: { type: "plain_text", text: "Task Assignments", emoji: true }, optional: true }
            ],
            private_metadata
        }
    };
}

export function buildRegenerateReportModal(trigger_id, bot_id, org_id, advertiser_name = "this report", channel_id = "", conversation_id = "") {
    if (!advertiser_name || advertiser_name === "Unknown") advertiser_name = "this report";
    let title_text = advertiser_name.length > 15 ? advertiser_name.slice(0, 12) + "..." : advertiser_name;
    title_text = ("Regenerate " + title_text).slice(0, 25);
    const private_metadata = `${bot_id}|${channel_id}|${org_id}|${advertiser_name}|${conversation_id}`;
    return {
        trigger_id,
        view: {
            type: "modal",
            callback_id: "regenerate_report_modal",
            title: { type: "plain_text", text: "Regenerate Report", emoji: true },
            submit: { type: "plain_text", text: "Regenerate", emoji: true },
            close: { type: "plain_text", text: "Cancel", emoji: true },
            blocks: [
                { type: "section", text: { type: "mrkdwn", text: "Enter specific instructions for how you'd like to improve the existing report (e.g., summarize, highlight, reorder)." } },
                { type: "input", block_id: "additional_requirements", element: { type: "plain_text_input", action_id: "additional_requirements", multiline: true, placeholder: { type: "plain_text", text: "Describe your requirements for the regenerated report...", emoji: true } }, label: { type: "plain_text", text: "Additional Requirements", emoji: true } }
            ],
            private_metadata
        }
    };
}

export function buildTaskAssignmentModal(trigger_id, bot_id, channel_id, user_options = [], org_id = "", conversation_id = "") {
    return {
        trigger_id,
        view: {
            type: "modal",
            callback_id: "task_assignment_modal",
            title: { type: "plain_text", text: "Assign Task", emoji: true },
            submit: { type: "plain_text", text: "Assign", emoji: true },
            close: { type: "plain_text", text: "Cancel", emoji: true },
            blocks: [
                { type: "input", block_id: "task_name_block", label: { type: "plain_text", text: "Task Name" }, element: { type: "plain_text_input", action_id: "task_name_input", placeholder: { type: "plain_text", text: "Enter the task name..." } } },
                { type: "input", block_id: "assignee_block", label: { type: "plain_text", text: "Assign to" }, element: { type: "static_select", action_id: "assignee_select", options: user_options } },
                { type: "input", block_id: "task_details_block", label: { type: "plain_text", text: "Task Details" }, element: { type: "plain_text_input", action_id: "task_details_input", multiline: true, placeholder: { type: "plain_text", text: "Describe the task..." } } },
                { type: "input", block_id: "reminder_duration_block", label: { type: "plain_text", text: "Reminder in (minutes)" }, element: { type: "plain_text_input", action_id: "reminder_duration_input", placeholder: { type: "plain_text", text: "e.g., 30 for 30 minutes from now" } }, optional: true }
            ],
            private_metadata: `${bot_id}|${channel_id}|${org_id}|${conversation_id}`
        }
    };
}

export function buildTaskResponseModal(trigger_id, bot_id, channel_id, task_id = "", assignee_id = "", assigner_id = "", conversation_id = "") {
    return {
        trigger_id,
        view: {
            type: "modal",
            callback_id: "task_response_modal",
            title: { type: "plain_text", text: "Send Task Response", emoji: true },
            submit: { type: "plain_text", text: "Submit", emoji: true },
            close: { type: "plain_text", text: "Cancel", emoji: true },
            blocks: [
                { type: "input", block_id: "response_text_block", label: { type: "plain_text", text: "Response Text" }, element: { type: "plain_text_input", action_id: "response_text_input", multiline: true, placeholder: { type: "plain_text", text: "Enter your response..." } } },
                { type: "input", block_id: "response_link_block", label: { type: "plain_text", text: "Reference Link (optional)" }, element: { type: "plain_text_input", action_id: "response_link_input", placeholder: { type: "plain_text", text: "Paste a link if any..." } }, optional: true }
            ],
            private_metadata: `${bot_id}|${channel_id}|${task_id}|${assignee_id}|${assigner_id}|${conversation_id}`
        }
    };
}

export function buildRejectTaskModal(trigger_id, bot_id, org_id, assignee_id, channel_id, assigner_id, conversation_id = "") {
    const private_metadata = `${bot_id}|${org_id}|${assignee_id}|${channel_id}|${assigner_id}|${conversation_id}`;
    return {
        trigger_id,
        view: {
            type: "modal",
            callback_id: "reject_task_modal",
            title: { type: "plain_text", text: "Reject Task", emoji: true },
            submit: { type: "plain_text", text: "Submit", emoji: true },
            close: { type: "plain_text", text: "Cancel", emoji: true },
            blocks: [
                { type: "input", block_id: "rejection_reason_block", element: { type: "plain_text_input", action_id: "rejection_reason_input", multiline: true, placeholder: { type: "plain_text", text: "Please provide the reason for rejecting this task...", emoji: true } }, label: { type: "plain_text", text: "Reason for Rejection", emoji: true } }
            ],
            private_metadata
        }
    };
} 