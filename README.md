<div align="center">

# 💬 AI Chat Exporter

**The only AI chat exporter that talks directly to the API — not the DOM.**

Export complete ChatGPT, Claude, and Gemini conversations with zero message loss.

[![Chrome Web Store](https://img.shields.io/badge/Chrome-Web%20Store-4285F4?logo=googlechrome&logoColor=white)](https://github.com/longnull-ck/ai-chat-exporter)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/longnull-ck/ai-chat-exporter/pulls)

</div>

---

## Why another exporter?

Most AI chat exporters scrape the DOM — meaning they only see what's currently rendered on screen. Scroll fast, have a long conversation, or close the tab and reopen it? Messages get silently dropped.

AI Chat Exporter goes directly to the source:

| Platform | How we get your data | Result |
|----------|---------------------|--------|
| **ChatGPT** | Intercepts the page's own auth token → calls `/backend-api/conversation/{id}` with auto-pagination | Every message, every page, even 500+ turn conversations |
| **Claude** | Calls `claude.ai/api` directly using your existing session cookie | Full fidelity: text, images, code blocks, tool calls, thinking blocks |
| **Gemini** | Auto-scrolls to force lazy-load, then parses the fully-rendered DOM | Best-effort for a platform with no public API |

---

## Features

- **5 export formats** — Markdown, TXT, PDF, JSON, CSV
- **Long conversation support** — ChatGPT pagination (up to 50 pages), Gemini full scroll-load
- **Rich content** — code blocks, images (base64 embedded), tool calls, Claude's extended thinking
- **Clean filenames** — uses actual conversation title from API, preserves CJK characters
- **Privacy first** — 100% local processing, nothing sent to any server
- **Toggle options** — timestamps, metadata, tool call details (off by default)

---

## Install

### From Chrome Web Store *(coming soon)*
Star this repo to get notified when it's live.

### Manual install (developer mode)

1. Download the latest release zip → unzip it
2. Open Chrome → `chrome://extensions/`
3. Enable "Developer mode" (top right)
4. Click "Load unpacked" → select the unzipped folder
5. Open ChatGPT / Claude / Gemini → click the extension icon

---

## How it works

### ChatGPT — Token interception + API pagination

`intercept.js` runs in the MAIN world (same JS context as the page), wrapping `window.fetch` to capture the `Authorization: Bearer` token the page already uses. Once captured, we call the backend API directly — no DOM scraping, no virtual scroll issues.

For long conversations, we loop with the `cursor` parameter until the server says there's nothing left:

```
GET /backend-api/conversation/{id}
GET /backend-api/conversation/{id}?cursor={next_cursor}
GET /backend-api/conversation/{id}?cursor={next_cursor}
... (up to 50 pages)
```

### Claude — Direct same-origin API

Claude's web app is a single-origin SPA — the browser already has a valid session. We call:

```
GET claude.ai/api/organizations
GET claude.ai/api/organizations/{org_id}/chat_conversations/{conv_id}
    ?rendering_mode=messages&tree=True&render_all_tools=True
```

No token gymnastics needed. We handle all Claude content block types:

| Block type | Exported as |
|-----------|-------------|
| `text` | Plain text |
| `image` (base64) | Embedded `![image](data:...)` |
| `tool_use` | `🔧 Tool: name` + JSON params *(toggle)*|
| `tool_result` | `📋 Tool Result` *(toggle)* |
| `thinking` | `> 💭 Thinking` blockquote |
| `document` | `📎 filename.pdf` |

### Gemini — Scroll-triggered lazy load

Gemini has no public API. We scroll the page upward in steps, polling `user-query` and `model-response` elements every 350ms. We stop when both the element count and scroll position have been stable for 6 consecutive checks (~2 seconds), or after a 60-second timeout.

---

## Export formats

| Format | Best for |
|--------|---------|
| **Markdown** | Obsidian, Notion, any MD editor — images embedded, code fenced |
| **TXT** | Plain reading, grep, scripts |
| **PDF** | Sharing, archiving — rendered via browser print dialog |
| **JSON** | Developers, structured processing, full metadata |
| **CSV** | Spreadsheet analysis, bulk processing |

---

## Compared to alternatives

| Feature | AI Chat Exporter | DOM-based exporters |
|---------|-----------------|-------------------|
| Long conversations (500+ msgs) | ✅ Complete via API pagination | ⚠️ Often truncated |
| Claude rich content (images, tools) | ✅ Full block parsing | ❌ Text only |
| Filename from actual title | ✅ API title field | ⚠️ Page `<title>` tag (often wrong) |
| Requires page interaction first | ⚠️ ChatGPT needs one page load | ✅ Works immediately |
| Gemini support | ⚠️ DOM (no API available) | ⚠️ DOM |

---

## Privacy

- All processing happens in your browser
- No data is sent to any external server
- The extension only requests permissions for `chatgpt.com`, `claude.ai`, and `gemini.google.com`
- Source code is fully open — read it yourself

---

## Contributing

Issues and PRs welcome. If a platform update breaks parsing, please open an issue with the console output from `[AI Exporter]` log lines.

---

## License

MIT © [longnull-ck](https://github.com/longnull-ck)
