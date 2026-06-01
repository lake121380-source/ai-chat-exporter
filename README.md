# AI Chat Exporter v2.0

支持 ChatGPT、Claude、Gemini 对话导出，格式：Markdown / TXT / PDF / JSON / CSV

---

## 安装

1. 解压本 zip 文件
2. Chrome 地址栏输入 `chrome://extensions/`
3. 右上角打开**开发者模式**
4. 点击**加载已解压的扩展程序** → 选择解压后的文件夹
5. 打开 ChatGPT / Claude / Gemini，点工具栏图标导出

---

## 各平台技术原理

| 平台 | 方法 | 说明 |
|------|------|------|
| **ChatGPT** | 拦截页面 fetch → 调用 `/backend-api/conversation/{id}` | 获取完整原始数据，不受虚拟滚动影响 |
| **Claude** | 调用 `claude.ai/api/organizations` + 对话接口 | 同源 cookie 自动携带，无需手动 token |
| **Gemini** | DOM 解析 + 自动滚动加载 | Gemini 无公开 API，自动滚到顶部强制加载全量 |

---

## 注意事项

**ChatGPT**：首次使用需要先在页面发一条消息（让插件捕获 token），之后就会缓存。

**Claude / Gemini**：直接使用即可，无需额外操作。

---

## 文件结构

```
manifest.json       插件配置（注意 world: MAIN 用于 ChatGPT token 拦截）
popup.html/js       弹窗 UI
src/
  intercept.js      在页面 JS 环境中拦截 fetch（仅 ChatGPT）
  content.js        核心：API 调用 + Gemini DOM 解析
  formatters.js     格式转换
  background.js     Service Worker
icons/              插件图标
```
