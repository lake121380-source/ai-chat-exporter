<div align="center">

# 🗨️ AI Chat Exporter v2.0

**一键导出 ChatGPT · Claude · Gemini 对话记录**

> 支持 5 种格式：Markdown · TXT · PDF · JSON · CSV

[![Chrome](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=google-chrome&logoColor=white&style=flat-square)](https://github.com/longnull-ck/ai-chat-exporter)
[![Manifest](https://img.shields.io/badge/Manifest-v3-blue.svg?style=flat-square)](manifest.json)
[![License](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

[安装](#-安装) · [支持的平台](#-支持的平台) · [导出格式](#-导出格式) · [技术原理](#-技术原理) · [文件结构](#-文件结构)

</div>

> One-click export for ChatGPT, Claude, and Gemini conversations. Markdown, TXT, PDF, JSON, CSV — all supported.

---

## 📦 安装

### Chrome

1. 打开 `chrome://extensions/`
2. 右上角开启**开发者模式**
3. 点击**加载已解压的扩展程序**
4. 选择本文件夹，完成

### Edge

1. 打开 `edge://extensions/`
2. 左侧开启**开发人员模式**
3. 点击**加载解压缩的扩展**
4. 选择本文件夹，完成

---

## 🌐 支持的平台

| 平台 | 原理 | 状态 |
|------|------|:--:|
| **ChatGPT** | 拦截页面 fetch → 调用 `/backend-api/conversation/{id}` | ✅ |
| **Claude** | 调用 `claude.ai/api/organizations` + 对话接口 | ✅ |
| **Gemini** | DOM 解析 + 自动滚动加载全量数据 | ✅ |

---

## 📄 导出格式

| 格式 | 说明 |
|------|------|
| **Markdown** | 带角色标签的对话，适合存档和笔记 |
| **TXT** | 纯文本，最大兼容性 |
| **PDF** | 直接打印为 PDF |
| **JSON** | 结构化数据，适合程序处理 |
| **CSV** | 表格格式，适合数据分析 |

---

## 🛠️ 技术原理

### ChatGPT — API 拦截

插件通过 `manifest.json` 中 `world: "MAIN"` 配置，将 `intercept.js` 注入到页面的 JavaScript 环境中，拦截 `fetch` 请求。首次捕获 `/backend-api/conversation/{id}` 的响应后，直接解析完整的对话 JSON 数据，不受页面虚拟滚动影响。

### Claude — API 调用

通过 `content.js` 在同源环境下直接调用 `claude.ai/api/organizations` 获取组织列表，再调用对话接口获取完整消息。同源 Cookie 自动携带，无需手动配置 Token。

### Gemini — DOM 解析

Google Gemini 无公开对话 API。插件通过 DOM 解析页面元素，自动滚动到对话顶部强制触发全量加载，然后提取所有消息内容。

---

## 📁 文件结构

```
├── manifest.json         # Chrome Extension Manifest V3
├── popup.html            # 弹窗 UI（选择平台 + 格式）
├── popup.js              # 弹窗逻辑
├── src/
│   ├── intercept.js      # ChatGPT fetch 拦截（注入到页面环境）
│   ├── content.js        # 核心：API 调用 + Gemini DOM 解析
│   ├── formatters.js     # 格式转换（MD/TXT/PDF/JSON/CSV）
│   └── background.js     # Service Worker（下载处理）
└── icons/                # 插件图标（16/48/128px）
```

---

## 📝 注意事项

- **ChatGPT**：首次使用需要在页面发一条消息（让插件捕获 token），之后会缓存
- **Claude / Gemini**：直接使用即可，无需额外操作
- 导出 PDF 时浏览器会弹出打印对话框，请选择"另存为 PDF"

---

## 📑 许可证

[MIT](LICENSE)
