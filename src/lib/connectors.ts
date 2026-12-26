export interface AppConnectorTile {
  label: string;
  subtitle: string;
  iconUrl: string;
  invertOnDark?: boolean;
  toolName: string;
  toolDesc: string;
  method: "POST" | "GET" | "PUT";
  url: string;
  params: string;
}

export const APP_CONNECTOR_TILES: AppConnectorTile[] = [
  {
    label: "Slack",
    subtitle: "Channel Alerts",
    iconUrl: "https://api.iconify.design/logos/slack-icon.svg",
    toolName: "send_slack_message",
    toolDesc: "Post a formatted message to a Slack channel via Incoming Webhook.",
    method: "POST",
    url: "https://hooks.slack.com/services/T000/B000/XXXX",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "text": { "type": "string", "description": "Message text to post to Slack" }\n  },\n  "required": ["text"]\n}',
  },
  {
    label: "n8n",
    subtitle: "Trigger Workflow",
    iconUrl: "https://cdn.simpleicons.org/n8n/EA4B71",
    toolName: "trigger_n8n_workflow",
    toolDesc: "Trigger an n8n automation workflow via its Webhook node.",
    method: "POST",
    url: "https://your-n8n.app.n8n.cloud/webhook/flowforge",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "event": { "type": "string", "description": "Event name" },\n    "payload": { "type": "string", "description": "JSON or text payload" }\n  },\n  "required": ["event", "payload"]\n}',
  },
  {
    label: "Discord",
    subtitle: "Bot Webhook",
    iconUrl: "https://cdn.simpleicons.org/discord/5865F2",
    toolName: "send_discord_message",
    toolDesc: "Send a notification message to a Discord channel.",
    method: "POST",
    url: "https://discord.com/api/webhooks/ID/TOKEN",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "content": { "type": "string", "description": "Discord message content" }\n  },\n  "required": ["content"]\n}',
  },
  {
    label: "Telegram",
    subtitle: "Bot Messages",
    iconUrl: "https://cdn.simpleicons.org/telegram/26A5E4",
    toolName: "send_telegram_message",
    toolDesc: "Send a message to a Telegram chat or group using your BotFather token.",
    method: "POST",
    url: "https://api.telegram.org/botYOUR_BOT_TOKEN/sendMessage",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "chat_id": { "type": "string", "description": "Target Telegram chat_id or @channel" },\n    "text": { "type": "string", "description": "Message text to send" }\n  },\n  "required": ["chat_id", "text"]\n}',
  },
  {
    label: "WhatsApp",
    subtitle: "Cloud API",
    iconUrl: "https://cdn.simpleicons.org/whatsapp/25D366",
    toolName: "send_whatsapp_message",
    toolDesc: "Send a WhatsApp message via Meta WhatsApp Business Cloud API (add Bearer token in Headers).",
    method: "POST",
    url: "https://graph.facebook.com/v21.0/YOUR_PHONE_NUMBER_ID/messages",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "messaging_product": { "type": "string", "description": "Always whatsapp" },\n    "to": { "type": "string", "description": "Recipient phone with country code (e.g. 919876543210)" },\n    "type": { "type": "string", "description": "Message type (text)" },\n    "text": { "type": "object", "description": "{ body: string }" }\n  },\n  "required": ["messaging_product", "to", "type", "text"]\n}',
  },
  {
    label: "MS Teams",
    subtitle: "Channel Webhook",
    iconUrl: "https://api.iconify.design/logos/microsoft-teams.svg",
    toolName: "send_teams_message",
    toolDesc: "Post an alert or summary to a Microsoft Teams channel via Incoming Webhook.",
    method: "POST",
    url: "https://outlook.office.com/webhook/YOUR_TEAMS_WEBHOOK_URL",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "text": { "type": "string", "description": "Message text to post to Teams" }\n  },\n  "required": ["text"]\n}',
  },
  {
    label: "GitHub",
    subtitle: "Issues & PRs",
    iconUrl: "https://cdn.simpleicons.org/github/18181B",
    invertOnDark: true,
    toolName: "create_github_issue",
    toolDesc: "Create a new issue in a GitHub repository.",
    method: "POST",
    url: "https://api.github.com/repos/OWNER/REPO/issues",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "title": { "type": "string", "description": "Issue title" },\n    "body": { "type": "string", "description": "Issue markdown body" }\n  },\n  "required": ["title"]\n}',
  },
  {
    label: "Notion",
    subtitle: "Pages & DBs",
    iconUrl: "https://cdn.simpleicons.org/notion/18181B",
    invertOnDark: true,
    toolName: "create_notion_page",
    toolDesc: "Create a page or note inside a Notion database.",
    method: "POST",
    url: "https://api.notion.com/v1/pages",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "title": { "type": "string", "description": "Page title" },\n    "content": { "type": "string", "description": "Summary content" }\n  },\n  "required": ["title"]\n}',
  },
  {
    label: "Linear",
    subtitle: "Track Issues",
    iconUrl: "https://cdn.simpleicons.org/linear/5E6AD2",
    toolName: "create_linear_issue",
    toolDesc: "Create a tracked issue in Linear.",
    method: "POST",
    url: "https://api.linear.app/graphql",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "GraphQL mutation payload" }\n  },\n  "required": ["query"]\n}',
  },
  {
    label: "Gmail",
    subtitle: "Send Email",
    iconUrl: "https://cdn.simpleicons.org/gmail/EA4335",
    toolName: "send_gmail_message",
    toolDesc: "Send an email notification or digest via Gmail API / Relay.",
    method: "POST",
    url: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "to": { "type": "string", "description": "Recipient email" },\n    "subject": { "type": "string", "description": "Email subject" },\n    "body": { "type": "string", "description": "Email body" }\n  },\n  "required": ["to", "subject", "body"]\n}',
  },
  {
    label: "Jira",
    subtitle: "Tickets",
    iconUrl: "https://cdn.simpleicons.org/jira/0052CC",
    toolName: "create_jira_ticket",
    toolDesc: "Create or update a Jira issue via REST API.",
    method: "POST",
    url: "https://your-domain.atlassian.net/rest/api/3/issue",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "summary": { "type": "string", "description": "Ticket summary" },\n    "description": { "type": "string", "description": "Ticket details" }\n  },\n  "required": ["summary"]\n}',
  },
  {
    label: "Stripe",
    subtitle: "Billing Events",
    iconUrl: "https://cdn.simpleicons.org/stripe/635BFF",
    toolName: "trigger_stripe_action",
    toolDesc: "Query or trigger a Stripe customer/payment action.",
    method: "POST",
    url: "https://api.stripe.com/v1/payment_intents",
    params:
      '{\n  "type": "object",\n  "properties": {\n    "amount": { "type": "number", "description": "Amount in cents" },\n    "currency": { "type": "string", "description": "3-letter currency code" }\n  },\n  "required": ["amount", "currency"]\n}',
  },
];

export function findConnectorByToolName(toolName?: string): AppConnectorTile | undefined {
  if (!toolName) return undefined;
  if (
    toolName === "fetch_github_pr_diff" ||
    toolName === "post_github_pr_comment" ||
    toolName === "submit_github_pr_review"
  ) {
    return APP_CONNECTOR_TILES.find((c) => c.label === "GitHub");
  }
  return APP_CONNECTOR_TILES.find((c) => c.toolName === toolName);
}
