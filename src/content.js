// ============================================================
// content.js — 主内容脚本（ISOLATED world）
// ChatGPT：接收 intercept.js 的 token，调用 backend-api
// Claude：直接用 cookie 调用 claude.ai/api
// Gemini：DOM 解析 + 自动滚动加载全量
// ============================================================

(function () {
  if (window.__aiExporterContent) return;
  window.__aiExporterContent = true;

  // ── 缓存 ChatGPT token ──────────────────────────────────
  let _chatgptToken = null;

  window.addEventListener('message', (e) => {
    if (e.data?.type === '__AI_EXPORTER_TOKEN__' && e.data.token) {
      _chatgptToken = e.data.token;
    }
  });

  // ── 平台检测 ────────────────────────────────────────────
  function detectPlatform() {
    const h = location.hostname;
    if (h.includes('chatgpt.com') || h.includes('chat.openai.com')) return 'chatgpt';
    if (h.includes('claude.ai')) return 'claude';
    if (h.includes('gemini.google.com')) return 'gemini';
    return null;
  }

  // ── 从 URL 提取 conversation ID ─────────────────────────
  function getConversationId() {
    // ChatGPT: https://chatgpt.com/c/{id}
    // Claude:  https://claude.ai/chat/{id}
    const m = location.pathname.match(/\/c\/([a-f0-9-]{36})|\/chat\/([a-f0-9-]{36})/);
    return m ? (m[1] || m[2]) : null;
  }

  // ================================================================
  // ChatGPT — 调用 /backend-api/conversation/{id}
  // ================================================================
  async function fetchChatGPT() {
    const convId = getConversationId();
    if (!convId) throw new Error('未找到对话 ID，请确保当前页面是某个具体的对话。');

    // 若还没拿到 token，尝试触发一次页面请求
    if (!_chatgptToken) {
      // 触发方式：请求 session 接口，intercept.js 会捕获 token
      try {
        await fetch('https://chatgpt.com/api/auth/session');
      } catch (_) {}
      // 等待最多 3 秒
      await new Promise(resolve => {
        let t = 0;
        const iv = setInterval(() => {
          t += 200;
          if (_chatgptToken || t >= 3000) { clearInterval(iv); resolve(); }
        }, 200);
      });
    }

    if (!_chatgptToken) {
      throw new Error('无法获取认证 token，请先在 ChatGPT 页面发一条消息后再试。');
    }

    // 分页拉取：ChatGPT 超长对话需要多次请求
    // 每次传 cursor（上一页最早消息的 ID），直到拿完所有消息
    let allMapping = {};
    let currentNode = null;
    let title = 'ChatGPT Conversation';
    let cursor = undefined;
    let pageCount = 0;
    const MAX_PAGES = 50; // 防止死循环，最多 50 页

    while (pageCount < MAX_PAGES) {
      const url = cursor
        ? `https://chatgpt.com/backend-api/conversation/${convId}?cursor=${encodeURIComponent(cursor)}`
        : `https://chatgpt.com/backend-api/conversation/${convId}`;

      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${_chatgptToken}` }
      });
      if (!res.ok) throw new Error(`ChatGPT API 返回错误：${res.status}`);
      const json = await res.json();

      // 合并 mapping
      Object.assign(allMapping, json.mapping || {});
      if (!currentNode) currentNode = json.current_node;
      if (!title && json.title) title = json.title;
      if (json.title) title = json.title;

      pageCount++;

      // 没有更多分页了
      if (!json.cursor || Object.keys(json.mapping || {}).length === 0) break;
      cursor = json.cursor;
    }

    return parseChatGPTJson({ mapping: allMapping, current_node: currentNode, title });
  }

  // ChatGPT API 返回的 mapping 是树形结构，需要按顺序遍历
  function parseChatGPTJson(json) {
    const mapping = json.mapping || {};
    const messages = [];

    // 找到 current_node，从叶节点向上追溯链路
    let nodeId = json.current_node;
    const chain = [];
    let depth = 0;
    const MAX_CHAIN_DEPTH = 10000;
    while (nodeId && mapping[nodeId] && depth < MAX_CHAIN_DEPTH) {
      chain.unshift(nodeId);
      nodeId = mapping[nodeId].parent;
      depth++;
    }

    for (const id of chain) {
      const node = mapping[id];
      const msg = node?.message;
      if (!msg) continue;

      const role = msg.author?.role;
      if (!role || role === 'system') continue;

      // 提取文本内容
      let content = '';
      const parts = msg.content?.parts || [];
      for (const part of parts) {
        if (typeof part === 'string') content += part;
        else if (part?.content_type === 'text') content += part.text || '';
      }

      content = content.trim();
      if (!content) continue;

      messages.push({
        role: role === 'user' ? 'user' : 'assistant',
        content,
        timestamp: msg.create_time ? new Date(msg.create_time * 1000).toISOString() : null,
      });
    }

    return {
      title: json.title || 'ChatGPT Conversation',
      platform: 'ChatGPT',
      url: location.href,
      exportedAt: new Date().toISOString(),
      messages,
    };
  }

  // ================================================================
  // Claude — 调用 claude.ai/api
  // cookie 是同源的，fetch 会自动携带，无需手动传 token
  // ================================================================
  async function fetchClaude(inclTools = false) {
    const convId = getConversationId();
    if (!convId) throw new Error('未找到对话 ID，请确保当前页面是某个具体的对话。');

    // 1. 获取 org ID
    const orgsRes = await fetch('https://claude.ai/api/organizations', {
      credentials: 'include',
    });
    if (!orgsRes.ok) throw new Error(`Claude API 错误：${orgsRes.status}，请确保已登录。`);
    const orgs = await orgsRes.json();

    // 找有 chat 权限的 org
    const org = orgs.find(o => o.capabilities?.includes('chat')) || orgs[0];
    if (!org) throw new Error('未找到 Claude 组织信息。');

    // 2. 获取对话详情
    const convRes = await fetch(
      `https://claude.ai/api/organizations/${org.uuid}/chat_conversations/${convId}?rendering_mode=messages&tree=True&render_all_tools=True`,
      { credentials: 'include' }
    );
    if (!convRes.ok) throw new Error(`获取对话失败：${convRes.status}`);
    const conv = await convRes.json();

    return parseClaudeJson(conv, inclTools);
  }

  // ── 单个 content block 转 Markdown 片段 ──────────────────
  function blockToMarkdown(block, inclTools) {
    if (!block) return '';

    // 纯字符串
    if (typeof block === 'string') return block;

    const type = block.type || '';

    // 普通文本
    if (type === 'text') {
      return block.text || '';
    }

    // 思考块（extended thinking）
    if (type === 'thinking') {
      const t = block.thinking || block.text || '';
      return t ? `\n> 💭 **Thinking**\n> ${t.replace(/\n/g, '\n> ')}\n` : '';
    }

    // 图片 — base64 或 URL
    if (type === 'image') {
      const src = block.source || {};
      if (src.type === 'base64' && src.data) {
        const mime = src.media_type || 'image/png';
        return `\n![image](data:${mime};base64,${src.data})\n`;
      }
      if (src.type === 'url' && src.url) {
        return `\n![image](${src.url})\n`;
      }
      if (src.type === 'file' && src.file_id) {
        return `\n📎 *[Image: file_id=${src.file_id}]*\n`;
      }
      return '\n📎 *[Image]*\n';
    }

    // 文档/附件（PDF、文件等）
    if (type === 'document') {
      const src = block.source || {};
      const name = block.title || src.filename || src.file_id || 'document';
      if (src.type === 'text' && src.data) {
        // 内联文本内容
        return `\n**📄 Document: ${name}**\n\`\`\`\n${src.data}\n\`\`\`\n`;
      }
      if (src.type === 'base64' && src.data) {
        const mime = src.media_type || 'application/pdf';
        return `\n📎 *[Document: ${name} — ${mime}]*\n`;
      }
      return `\n📎 *[Document: ${name}]*\n`;
    }

    // 工具调用（tool_use）— 受 inclTools 开关控制
    if (type === 'tool_use') {
      if (!inclTools) return '';
      const toolName = block.name || 'tool';
      const input = block.input ? JSON.stringify(block.input, null, 2) : '';
      return input
        ? `\n🔧 **Tool: ${toolName}**\n\`\`\`json\n${input}\n\`\`\`\n`
        : `\n🔧 **Tool: ${toolName}**\n`;
    }

    // 工具返回结果（tool_result）— 受 inclTools 开关控制
    if (type === 'tool_result') {
      if (!inclTools) return '';
      const parts = [];
      if (Array.isArray(block.content)) {
        for (const sub of block.content) {
          parts.push(blockToMarkdown(sub, inclTools));
        }
      } else if (typeof block.content === 'string') {
        parts.push(block.content);
      }
      const body = parts.join('\n').trim();
      return body ? `\n📋 **Tool Result**\n\`\`\`\n${body}\n\`\`\`\n` : '';
    }

    // 代码块（某些客户端会单独返回 code 类型）
    if (type === 'code') {
      const lang = block.language || '';
      const code = block.code || block.text || '';
      return code ? `\n\`\`\`${lang}\n${code}\n\`\`\`\n` : '';
    }

    // 未知类型 — 尽力提取文字
    const fallback = block.text || block.value || block.data || '';
    if (typeof fallback === 'string' && fallback.trim()) return fallback;

    return '';
  }

  function parseClaudeJson(conv, inclTools) {
    const messages = [];
    const chat_messages = conv.chat_messages || conv.messages || [];

    for (const msg of chat_messages) {
      const role = (msg.sender === 'human') ? 'user' : 'assistant';
      let content = '';

      // 优先处理 content 数组（rendering_mode=messages 时）
      if (Array.isArray(msg.content) && msg.content.length > 0) {
        const parts = msg.content.map(b => blockToMarkdown(b, inclTools)).filter(Boolean);
        content = parts.join('\n');
      }

      // fallback：text 字段
      if (!content && typeof msg.text === 'string') {
        content = msg.text;
      }

      // fallback：content 是字符串
      if (!content && typeof msg.content === 'string') {
        content = msg.content;
      }

      content = content.trim();
      if (!content) continue;

      messages.push({
        role,
        content,
        timestamp: msg.created_at || msg.updated_at || null,
        // 附件信息单独保存，方便格式化层使用
        attachments: (msg.attachments || []).map(a => ({
          name: a.file_name || a.name || 'file',
          type: a.file_type || a.mime_type || '',
          size: a.file_size || a.size || 0,
        })),
      });
    }

    const title = conv.name || conv.title || 'Claude Conversation';

    return {
      title: title.replace(/\s*-\s*Claude\s*$/i, '').trim() || 'Claude Conversation',
      platform: 'Claude',
      url: location.href,
      exportedAt: new Date().toISOString(),
      messages,
    };
  }

  // ================================================================
  // Gemini — DOM 解析 + 自动滚动（无可用 API）
  // ================================================================
  function scrollGeminiAndLoad() {
    return new Promise((resolve) => {
      // 找滚动容器，优先用 infinite-scroller
      const scroller =
        document.querySelector('infinite-scroller') ||
        document.querySelector('chat-history') ||
        document.querySelector('chat-window') ||
        document.documentElement;

      let lastCount = 0;
      let lastScrollTop = -1;
      let stable = 0;
      const STABLE_NEEDED = 6;   // 连续 6 次（2.1秒）无变化才认为加载完
      const INTERVAL = 350;
      const SCROLL_STEP = 4000;
      const MAX_MS = 60000;      // 最长等 60 秒（超长对话）
      let elapsed = 0;

      // 先跳到顶部触发历史消息加载
      scroller.scrollTop = 0;
      window.scrollTo(0, 0);

      const iv = setInterval(() => {
        elapsed += INTERVAL;
        const cur = document.querySelectorAll('user-query, model-response, [data-message-id], [role="listitem"]').length;
        const scrollTop = scroller.scrollTop;

        // 消息数量和滚动位置都没变 → 稳定计数+1
        if (cur === lastCount && scrollTop === lastScrollTop) {
          stable++;
        } else {
          stable = 0;
          lastCount = cur;
          lastScrollTop = scrollTop;
        }

        // 稳定足够久，或者已滚到最顶部 → 完成
        if (stable >= STABLE_NEEDED || (scrollTop === 0 && elapsed > 2000)) {
          clearInterval(iv);
          // 恢复到底部
          scroller.scrollTop = scroller.scrollHeight;
          window.scrollTo(0, document.body.scrollHeight);
          resolve(cur);
          return;
        }

        // 超时保底
        if (elapsed >= MAX_MS) {
          clearInterval(iv);
          scroller.scrollTop = scroller.scrollHeight;
          resolve(cur);
          return;
        }

        // 继续向上滚动
        scroller.scrollTop = Math.max(0, scroller.scrollTop - SCROLL_STEP);
        window.scrollBy(0, -SCROLL_STEP);
      }, INTERVAL);
    });
  }

  function parseGeminiDOM() {
    const messages = [];
    document.querySelectorAll('user-query, model-response, [data-message-id], [role="listitem"]').forEach(el => {
      const isUser = el.tagName.toLowerCase() === 'user-query';
      const content =
        el.querySelector('[class*="query-text"]') ||
        el.querySelector('[class*="response-content"]') ||
        el.querySelector('message-content') ||
        el.querySelector('p') || el;
      const text = content.innerText.trim();
      if (text) messages.push({ role: isUser ? 'user' : 'assistant', content: text });
    });

    const titleEl =
      document.querySelector('.conversation-title') ||
      document.querySelector('[jsname] h1') ||
      document.querySelector('title');
    let title = titleEl ? titleEl.innerText.trim() : 'Gemini Conversation';
    title = title.replace(/\s*[-–]\s*Gemini\s*$/i, '').trim() || 'Gemini Conversation';

    return {
      title,
      platform: 'Gemini',
      url: location.href,
      exportedAt: new Date().toISOString(),
      messages,
    };
  }

  // ================================================================
  // 消息监听入口
  // ================================================================
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {

    if (msg.action === 'PING') {
      sendResponse({ success: true, platform: detectPlatform() });
      return true;
    }

    if (msg.action === 'GET_CONVERSATION') {
      const platform = detectPlatform();

      if (platform === 'chatgpt') {
        fetchChatGPT()
          .then(data => sendResponse({ success: true, data }))
          .catch(err => sendResponse({ success: false, error: err.message }));
        return true;
      }

      if (platform === 'claude') {
        fetchClaude(msg.inclTools || false)
          .then(data => sendResponse({ success: true, data }))
          .catch(err => sendResponse({ success: false, error: err.message }));
        return true;
      }

      if (platform === 'gemini') {
        scrollGeminiAndLoad().then(() => {
          try {
            const data = parseGeminiDOM();
            sendResponse({
              success: data.messages.length > 0,
              data,
              error: data.messages.length === 0 ? '未找到消息，请确认对话已加载。' : null,
            });
          } catch (e) {
            sendResponse({ success: false, error: e.message });
          }
        });
        return true;
      }

      sendResponse({ success: false, error: '不支持当前页面。' });
    }

    return true;
  });
})();
