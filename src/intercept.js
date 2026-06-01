// ============================================================
// intercept.js — 运行在 MAIN world（页面环境）
// 目的：拦截 ChatGPT 页面发出的 fetch 请求，提取 Authorization token
// 注意：此文件不能访问 chrome.* API，只能通过 postMessage 传递数据
// ============================================================

(function () {
  if (window.__aiExporterIntercepted) return;
  window.__aiExporterIntercepted = true;

  const _fetch = window.fetch;

  window.fetch = async function (...args) {
    const response = await _fetch.apply(this, args);

    try {
      const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || '';
      const init = args[1] || {};
      const headers = init.headers || {};

      // 从请求头中提取 Authorization token
      let token = null;
      if (headers instanceof Headers) {
        token = headers.get('Authorization');
      } else if (typeof headers === 'object') {
        token = headers['Authorization'] || headers['authorization'];
      }

      if (token && token.startsWith('Bearer ') &&
          (url.includes('chat.openai.com') || url.includes('chatgpt.com'))) {
        // 通过 postMessage 传给 content script
        window.postMessage({
          type: '__AI_EXPORTER_TOKEN__',
          token: token.replace('Bearer ', ''),
        }, '*');
      }
    } catch (_) {}

    return response;
  };
})();
