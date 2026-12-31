export interface ConnectorHeaderPreset {
  key: string;
  value: string;
}

export interface ConnectorActionPreset {
  label: string;
  toolName: string;
  toolDesc: string;
  method: "POST" | "GET" | "PUT";
  url: string;
  defaultHeaders?: ConnectorHeaderPreset[];
  params: string;
}

export interface AppConnectorTile {
  label: string;
  subtitle: string;
  iconUrl: string;
  invertOnDark?: boolean;
  /** Default/primary action (kept for backward compatibility). */
  toolName: string;
  toolDesc: string;
  method: "POST" | "GET" | "PUT";
  url: string;
  params: string;
  /** Curated read/write actions users can pick from under this connector. */
  actions: ConnectorActionPreset[];
}

function makeConnectorTile(
  meta: Pick<AppConnectorTile, "label" | "subtitle" | "iconUrl" | "invertOnDark">,
  actions: ConnectorActionPreset[]
): AppConnectorTile {
  const primary = actions[0];
  return {
    ...meta,
    toolName: primary.toolName,
    toolDesc: primary.toolDesc,
    method: primary.method,
    url: primary.url,
    params: primary.params,
    actions,
  };
}

export const APP_CONNECTOR_TILES: AppConnectorTile[] = [
  makeConnectorTile(
    {
      label: "Slack",
      subtitle: "Channel Alerts",
      iconUrl: "https://api.iconify.design/logos/slack-icon.svg",
    },
    [
      {
        label: "Send Message (Webhook)",
        toolName: "send_slack_message",
        toolDesc: "Post a formatted message to a Slack channel via Incoming Webhook.",
        method: "POST",
        url: "https://hooks.slack.com/services/T000/B000/XXXX",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "text": { "type": "string", "description": "Message text to post to Slack" }\n  },\n  "required": ["text"]\n}',
      },
      {
        label: "Post Message (Bot API)",
        toolName: "slack_post_channel_message",
        toolDesc: "Post a message to any channel by ID using a Slack Bot token.",
        method: "POST",
        url: "https://slack.com/api/chat.postMessage",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "channel": { "type": "string", "description": "Channel ID (e.g. C0123456789)" },\n    "text": { "type": "string", "description": "Message text" }\n  },\n  "required": ["channel", "text"]\n}',
      },
      {
        label: "List Channels",
        toolName: "slack_list_channels",
        toolDesc: "List public channels in your Slack workspace.",
        method: "GET",
        url: "https://slack.com/api/conversations.list",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "limit": { "type": "number", "description": "Max channels to return" }\n  }\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "n8n",
      subtitle: "Trigger Workflow",
      iconUrl: "https://cdn.simpleicons.org/n8n/EA4B71",
    },
    [
      {
        label: "Trigger Webhook",
        toolName: "trigger_n8n_workflow",
        toolDesc: "Trigger an n8n automation workflow via its Webhook node.",
        method: "POST",
        url: "https://your-n8n.app.n8n.cloud/webhook/flowforge",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "event": { "type": "string", "description": "Event name" },\n    "payload": { "type": "string", "description": "JSON or text payload" }\n  },\n  "required": ["event", "payload"]\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "Discord",
      subtitle: "Bot Webhook",
      iconUrl: "https://cdn.simpleicons.org/discord/5865F2",
    },
    [
      {
        label: "Send Message (Webhook)",
        toolName: "send_discord_message",
        toolDesc: "Send a notification message to a Discord channel.",
        method: "POST",
        url: "https://discord.com/api/webhooks/ID/TOKEN?wait=true",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "content": { "type": "string", "description": "Discord message content" }\n  },\n  "required": ["content"]\n}',
      },
      {
        label: "Get Channel Info",
        toolName: "discord_get_channel",
        toolDesc: "Read channel metadata using a Discord Bot token.",
        method: "GET",
        url: "https://discord.com/api/v10/channels/CHANNEL_ID",
        params: '{\n  "type": "object",\n  "properties": {}\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "Telegram",
      subtitle: "Bot Messages",
      iconUrl: "https://cdn.simpleicons.org/telegram/26A5E4",
    },
    [
      {
        label: "Send Message",
        toolName: "send_telegram_message",
        toolDesc: "Send a message to a Telegram chat or group using your BotFather token.",
        method: "POST",
        url: "https://api.telegram.org/botYOUR_BOT_TOKEN/sendMessage",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "chat_id": { "type": "string", "description": "Target Telegram chat_id or @channel" },\n    "text": { "type": "string", "description": "Message text to send" }\n  },\n  "required": ["chat_id", "text"]\n}',
      },
      {
        label: "Get Updates",
        toolName: "telegram_get_updates",
        toolDesc: "Fetch recent messages and chat IDs received by your Telegram bot.",
        method: "GET",
        url: "https://api.telegram.org/botYOUR_BOT_TOKEN/getUpdates",
        params: '{\n  "type": "object",\n  "properties": {}\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "WhatsApp",
      subtitle: "Cloud API",
      iconUrl: "https://cdn.simpleicons.org/whatsapp/25D366",
    },
    [
      {
        label: "Send Text Message",
        toolName: "send_whatsapp_message",
        toolDesc:
          "Send a WhatsApp message via Meta WhatsApp Business Cloud API (add Bearer token).",
        method: "POST",
        url: "https://graph.facebook.com/v21.0/YOUR_PHONE_NUMBER_ID/messages",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "messaging_product": { "type": "string", "description": "Always whatsapp" },\n    "to": { "type": "string", "description": "Recipient phone with country code (e.g. 919876543210)" },\n    "type": { "type": "string", "description": "Message type (text)" },\n    "text": { "type": "object", "description": "{ body: string }" }\n  },\n  "required": ["messaging_product", "to", "type", "text"]\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "MS Teams",
      subtitle: "Channel Webhook",
      iconUrl: "https://api.iconify.design/logos/microsoft-teams.svg",
    },
    [
      {
        label: "Send Message (Webhook)",
        toolName: "send_teams_message",
        toolDesc: "Post an alert or summary to a Microsoft Teams channel via Incoming Webhook.",
        method: "POST",
        url: "https://outlook.office.com/webhook/YOUR_TEAMS_WEBHOOK_URL",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "text": { "type": "string", "description": "Message text to post to Teams" }\n  },\n  "required": ["text"]\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "GitHub",
      subtitle: "Issues & PRs",
      iconUrl: "https://cdn.simpleicons.org/github/18181B",
      invertOnDark: true,
    },
    [
      {
        label: "Create Issue",
        toolName: "create_github_issue",
        toolDesc: "Create a new issue in a GitHub repository.",
        method: "POST",
        url: "https://api.github.com/repos/OWNER/REPO/issues",
        defaultHeaders: [{ key: "Accept", value: "application/vnd.github+json" }],
        params:
          '{\n  "type": "object",\n  "properties": {\n    "title": { "type": "string", "description": "Issue title" },\n    "body": { "type": "string", "description": "Issue markdown body" }\n  },\n  "required": ["title"]\n}',
      },
      {
        label: "List Issues",
        toolName: "list_github_issues",
        toolDesc: "List open issues and pull requests in a GitHub repository.",
        method: "GET",
        url: "https://api.github.com/repos/OWNER/REPO/issues",
        defaultHeaders: [{ key: "Accept", value: "application/vnd.github+json" }],
        params: '{\n  "type": "object",\n  "properties": {}\n}',
      },
      {
        label: "Fetch PR Diff",
        toolName: "fetch_github_pr_diff",
        toolDesc: "Fetch the unified diff for a GitHub Pull Request.",
        method: "GET",
        url: "https://api.github.com/repos/OWNER/REPO/pulls/PR_NUMBER",
        defaultHeaders: [{ key: "Accept", value: "application/vnd.github.v3.diff" }],
        params:
          '{\n  "type": "object",\n  "properties": {\n    "repo": { "type": "string", "description": "owner/repo" },\n    "pr_number": { "type": "string", "description": "Pull request number" }\n  },\n  "required": ["repo", "pr_number"]\n}',
      },
      {
        label: "Submit PR Review",
        toolName: "submit_github_pr_review",
        toolDesc: "Submit a code review with optional inline comments on a GitHub PR.",
        method: "POST",
        url: "https://api.github.com/repos/OWNER/REPO/pulls/PR_NUMBER/reviews",
        defaultHeaders: [{ key: "Accept", value: "application/vnd.github+json" }],
        params:
          '{\n  "type": "object",\n  "properties": {\n    "event": { "type": "string", "description": "COMMENT, APPROVE, or REQUEST_CHANGES" },\n    "body": { "type": "string", "description": "Overall markdown review summary" },\n    "comments": { "type": "array", "description": "Inline comments [{ path, line, side, body }]" }\n  },\n  "required": ["event", "body"]\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "Notion",
      subtitle: "Pages & DBs",
      iconUrl: "https://cdn.simpleicons.org/notion/18181B",
      invertOnDark: true,
    },
    [
      {
        label: "Create Page",
        toolName: "create_notion_page",
        toolDesc: "Create a page inside a Notion database or parent page.",
        method: "POST",
        url: "https://api.notion.com/v1/pages",
        defaultHeaders: [{ key: "Notion-Version", value: "2022-06-28" }],
        params:
          '{\n  "type": "object",\n  "properties": {\n    "parent": { "type": "object", "description": "{ database_id: string } or { page_id: string }" },\n    "properties": { "type": "object", "description": "Notion page properties (e.g. title)" }\n  },\n  "required": ["parent", "properties"]\n}',
      },
      {
        label: "Get Page",
        toolName: "get_notion_page",
        toolDesc: "Read properties and metadata for a Notion page by ID.",
        method: "GET",
        url: "https://api.notion.com/v1/pages/PAGE_ID",
        defaultHeaders: [{ key: "Notion-Version", value: "2022-06-28" }],
        params: '{\n  "type": "object",\n  "properties": {}\n}',
      },
      {
        label: "Query Database",
        toolName: "query_notion_database",
        toolDesc: "Query rows from a Notion database with optional filter/sort.",
        method: "POST",
        url: "https://api.notion.com/v1/databases/DATABASE_ID/query",
        defaultHeaders: [{ key: "Notion-Version", value: "2022-06-28" }],
        params:
          '{\n  "type": "object",\n  "properties": {\n    "filter": { "type": "object", "description": "Optional Notion filter object" },\n    "page_size": { "type": "number", "description": "Max rows to return" }\n  }\n}',
      },
      {
        label: "Search Workspace",
        toolName: "search_notion",
        toolDesc: "Search pages and databases connected to your Notion integration.",
        method: "POST",
        url: "https://api.notion.com/v1/search",
        defaultHeaders: [{ key: "Notion-Version", value: "2022-06-28" }],
        params:
          '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "Search text" }\n  }\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "Linear",
      subtitle: "Track Issues",
      iconUrl: "https://cdn.simpleicons.org/linear/5E6AD2",
    },
    [
      {
        label: "Create Issue (GraphQL)",
        toolName: "create_linear_issue",
        toolDesc: "Create a tracked issue in Linear via GraphQL mutation.",
        method: "POST",
        url: "https://api.linear.app/graphql",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "GraphQL mutation payload" }\n  },\n  "required": ["query"]\n}',
      },
      {
        label: "List Issues (GraphQL)",
        toolName: "list_linear_issues",
        toolDesc: "Query recent issues from Linear via GraphQL.",
        method: "POST",
        url: "https://api.linear.app/graphql",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "query": { "type": "string", "description": "GraphQL query string" }\n  },\n  "required": ["query"]\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "Gmail",
      subtitle: "Send Email",
      iconUrl: "https://cdn.simpleicons.org/gmail/EA4335",
    },
    [
      {
        label: "Send Email",
        toolName: "send_gmail_message",
        toolDesc: "Send an email notification or digest via Gmail API.",
        method: "POST",
        url: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "raw": { "type": "string", "description": "Base64url-encoded RFC 2822 email message" }\n  },\n  "required": ["raw"]\n}',
      },
      {
        label: "List Messages",
        toolName: "list_gmail_messages",
        toolDesc: "List recent message IDs in the authenticated Gmail inbox.",
        method: "GET",
        url: "https://gmail.googleapis.com/gmail/v1/users/me/messages",
        params: '{\n  "type": "object",\n  "properties": {}\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "Jira",
      subtitle: "Tickets",
      iconUrl: "https://cdn.simpleicons.org/jira/0052CC",
    },
    [
      {
        label: "Create Ticket",
        toolName: "create_jira_ticket",
        toolDesc: "Create a Jira issue via REST API (use Basic base64 email:token).",
        method: "POST",
        url: "https://your-domain.atlassian.net/rest/api/3/issue",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "fields": { "type": "object", "description": "{ project: { key }, summary, issuetype: { name } }" }\n  },\n  "required": ["fields"]\n}',
      },
      {
        label: "Get Ticket",
        toolName: "get_jira_ticket",
        toolDesc: "Read details of a Jira issue by key (e.g. PROJ-123).",
        method: "GET",
        url: "https://your-domain.atlassian.net/rest/api/3/issue/ISSUE_KEY",
        params: '{\n  "type": "object",\n  "properties": {}\n}',
      },
      {
        label: "Search Tickets (JQL)",
        toolName: "search_jira_tickets",
        toolDesc: "Search Jira issues using a JQL query.",
        method: "POST",
        url: "https://your-domain.atlassian.net/rest/api/3/search",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "jql": { "type": "string", "description": "JQL filter string" },\n    "maxResults": { "type": "number", "description": "Max issues to return" }\n  },\n  "required": ["jql"]\n}',
      },
    ]
  ),
  makeConnectorTile(
    {
      label: "Stripe",
      subtitle: "Billing Events",
      iconUrl: "https://cdn.simpleicons.org/stripe/635BFF",
    },
    [
      {
        label: "List Customers",
        toolName: "list_stripe_customers",
        toolDesc: "List customers in Stripe (Test or Live mode).",
        method: "GET",
        url: "https://api.stripe.com/v1/customers",
        params: '{\n  "type": "object",\n  "properties": {}\n}',
      },
      {
        label: "Create Payment Intent",
        toolName: "trigger_stripe_action",
        toolDesc: "Create a Stripe payment intent (note: Stripe expects form-encoded bodies).",
        method: "POST",
        url: "https://api.stripe.com/v1/payment_intents",
        params:
          '{\n  "type": "object",\n  "properties": {\n    "amount": { "type": "number", "description": "Amount in cents" },\n    "currency": { "type": "string", "description": "3-letter currency code" }\n  },\n  "required": ["amount", "currency"]\n}',
      },
    ]
  ),
];

export function findConnectorByToolName(toolName?: string): AppConnectorTile | undefined {
  if (!toolName) return undefined;
  return APP_CONNECTOR_TILES.find(
    (c) => c.toolName === toolName || c.actions.some((a) => a.toolName === toolName)
  );
}
