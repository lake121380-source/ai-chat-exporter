// ============================================================
// popup.js
// ============================================================

let fmt = 'markdown';
let platform = null;
let inclTs = true;
let inclMeta = true;
let inclTools = false;
let convPreview = null;

const $ = id => document.getElementById(id);

// status
function showStatus(type, icon, text) {
  const el = $('status');
  el.className = 'status show ' + type;
  $('stIcon').textContent = icon;
  $('stText').textContent = text;
}
function hideStatus() { $('status').className = 'status'; }

// format buttons
document.querySelectorAll('.fmt-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.fmt-btn').forEach(b => b.classList.remove('sel'));
    btn.classList.add('sel');
    fmt = btn.dataset.fmt;
    hideStatus();
  });
});

// toggles
$('togTs').addEventListener('click', () => {
  inclTs = !inclTs;
  $('togTs').classList.toggle('on', inclTs);
});
$('togMeta').addEventListener('click', () => {
  inclMeta = !inclMeta;
  $('togMeta').classList.toggle('on', inclMeta);
});
$('togTools').addEventListener('click', () => {
  inclTools = !inclTools;
  $('togTools').classList.toggle('on', inclTools);
});

// detect platform — no redundant executeScript; content.js is auto-injected
async function detectPlatform() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    const resp = await chrome.tabs.sendMessage(tab.id, { action: 'PING' }).catch(() => null);

    if (resp?.platform) {
      platform = resp.platform;
      const names = { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini' };
      $('dot').classList.remove('off');
      $('platformName').innerHTML = 'Detected: <span>' + names[platform] + '</span>';
      $('expBtn').disabled = false;
      hideStatus();
    } else {
      $('platformName').innerHTML = '<span style="color:#ff7070">Not on a supported page</span>';
      showStatus('err', '!!', 'Open ChatGPT, Claude, or Gemini first.');
    }
  } catch (e) {
    $('platformName').innerHTML = '<span style="color:#ff7070">Not on a supported page</span>';
    showStatus('err', '!!', 'Open ChatGPT, Claude, or Gemini first.');
  }
}

// filename — always add timestamp to avoid overwrites
function makeFilename(title) {
  const clean = title
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .trim()
    .slice(0, 80);
  return (clean || 'conversation') + '_' + Date.now();
}

// download via chrome.downloads API — survives popup close
function dlDataUrl(content, name, mime) {
  const blob = new Blob([content], { type: mime });
  const reader = new FileReader();
  reader.onload = function () {
    chrome.downloads.download({ url: reader.result, filename: name });
  };
  reader.readAsDataURL(blob);
}

),
    title: data.title,
  });
}

// copy to clipboard
async function copyToClipboard(data) {
  let text;
  const opts = { inclTs, inclMeta };
  switch (fmt) {
    case 'markdown': text = Formatters.toMarkdown(data, opts); break;
    case 'txt':      text = Formatters.toTXT(data, opts); break;
    case 'json':     text = Formatters.toJSON(data, opts); break;
    case 'csv':      text = Formatters.toCSV(data, opts); break;
    default:         text = Formatters.toMarkdown(data, opts);
  }
  await navigator.clipboard.writeText(text);
}

// export
$('expBtn').addEventListener('click', async () => {
  if (!platform) return;

  $('expBtn').disabled = true;
  const spinner = document.createElement('div');
  spinner.className = 'spin';
  $('expBtn').insertBefore(spinner, $('expIcon'));
  $('expIcon').textContent = '';
  $('expText').textContent = 'Exporting...';

  const loadingMsgs = {
    gemini:  'Scrolling to load full history... (long chats may take ~30s)',
    chatgpt: 'Fetching all pages from ChatGPT API...',
    claude:  'Fetching from Claude API...',
  };
  showStatus('load', '', loadingMsgs[platform] || 'Exporting...');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const resp = await chrome.tabs.sendMessage(tab.id, { action: 'GET_CONVERSATION', inclTools });

    if (!resp?.success) throw new Error(resp?.error || 'Export failed.');

    const data = resp.data;
    if (!data.messages?.length) throw new Error('No messages found.');

    convPreview = data;

    const base = makeFilename(data.title);
    const opts = { inclTs, inclMeta };

    switch (fmt) {
      case 'markdown': dlDataUrl(Formatters.toMarkdown(data, opts), base + '.md', 'text/markdown'); break;
      case 'txt':      dlDataUrl(Formatters.toTXT(data, opts),      base + '.txt', 'text/plain'); break;
      case 'json':     dlDataUrl(Formatters.toJSON(data, opts),     base + '.json', 'application/json'); break;
      case 'csv':      dlDataUrl(Formatters.toCSV(data, opts),      base + '.csv', 'text/csv'); break;
    }

    showStatus('ok', '', 'Exported ' + data.messages.length + ' messages as ' + fmt.toUpperCase());

  } catch (err) {
    showStatus('err', '!!', err.message || 'Export failed.');
  } finally {
    spinner.remove();
    $('expIcon').textContent = '';
    $('expText').textContent = 'Export Conversation';
    $('expBtn').disabled = false;
  }
});

// copy button
$('copyBtn').addEventListener('click', async () => {
  if (!convPreview) {
    showStatus('err', '!!', 'Export first, then copy.');
    return;
  }
  try {
    await copyToClipboard(convPreview);
    showStatus('ok', '', 'Copied to clipboard!');
  } catch (err) {
    showStatus('err', '!!', 'Copy failed.');
  }
});

detectPlatform();