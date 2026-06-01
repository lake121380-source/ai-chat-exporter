// ============================================================
// formatters.js — 格式转换
// opts: { inclTs, inclMeta }  二者默认均为 true
// ============================================================

const Formatters = {

  toMarkdown(data, opts = {}) {
    const inclTs = opts.inclTs !== false;
    const inclMeta = opts.inclMeta !== false;
    const lines = [];

    if (inclMeta) {
      lines.push(`# ${data.title}`);
      lines.push('');
      lines.push(`> **Platform:** ${data.platform}  `);
      lines.push(`> **Exported:** ${new Date(data.exportedAt).toLocaleString()}  `);
      lines.push(`> **URL:** ${data.url}`);
      lines.push('');
      lines.push('---');
      lines.push('');
    }

    data.messages.forEach(msg => {
      const isUser = msg.role === 'user';
      const label = isUser ? '## You' : `## ${data.platform}`;
      const ts = (inclTs && msg.timestamp)
        ? `  \n*${new Date(msg.timestamp).toLocaleString()}*`
        : '';
      lines.push(label + ts);
      lines.push('');
      lines.push(msg.content);

      if (msg.attachments && msg.attachments.length > 0) {
        lines.push('');
        msg.attachments.forEach(a => {
          const size = a.size ? ` (${(a.size / 1024).toFixed(1)} KB)` : '';
          lines.push(`**${a.name}**${size}${a.type ? ' ' + a.type : ''}`);
        });
      }

      lines.push('');
      lines.push('---');
      lines.push('');
    });

    return lines.join('\n');
  },

  toTXT(data, opts = {}) {
    const inclTs = opts.inclTs !== false;
    const inclMeta = opts.inclMeta !== false;
    const lines = [];

    if (inclMeta) {
      lines.push(data.title);
      lines.push(`Platform: ${data.platform}`);
      lines.push(`Exported: ${new Date(data.exportedAt).toLocaleString()}`);
      lines.push('='.repeat(60));
      lines.push('');
    }

    data.messages.forEach(msg => {
      const label = msg.role === 'user' ? '[YOU]' : `[${data.platform.toUpperCase()}]`;
      const ts = (inclTs && msg.timestamp)
        ? ` (${new Date(msg.timestamp).toLocaleString()})`
        : '';
      lines.push(`${label}${ts}`);
      lines.push(msg.content);
      lines.push('-'.repeat(40));
      lines.push('');
    });

    return lines.join('\n');
  },

  toJSON(data, opts = {}) {
    if (opts.inclMeta === false) {
      return JSON.stringify({
        title: data.title,
        platform: data.platform,
        exportedAt: data.exportedAt,
        messages: data.messages,
      }, null, 2);
    }
    return JSON.stringify(data, null, 2);
  },

  toCSV(data, opts = {}) {
    const inclTs = opts.inclTs !== false;
    const esc = s => {
      let str = String(s || '');
      // CSV injection guard: prefix cells starting with = + - @
      if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
      return '"' + str.replace(/"/g, '""') + '"';
    };

    const header = inclTs
      ? ['#', 'Role', 'Timestamp', 'Content', 'Platform']
      : ['#', 'Role', 'Content', 'Platform'];
    const rows = [header];

    data.messages.forEach((msg, i) => {
      const row = [i + 1, esc(msg.role)];
      if (inclTs) row.push(esc(msg.timestamp ? new Date(msg.timestamp).toLocaleString() : ''));
      row.push(esc(msg.content), esc(data.platform));
      rows.push(row);
    });

    return rows.map(r => r.join(',')).join('\n');
  },

  toHTML(data, opts = {}) {
    const inclTs = opts.inclTs !== false;
    const inclMeta = opts.inclMeta !== false;
    const esc = s => String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');

    const metaBlock = inclMeta
      ? '<h1>' + esc(data.title) + '</h1>\n<div class="meta">' + esc(data.platform) + ' ' + String.fromCharCode(183) + ' ' + new Date(data.exportedAt).toLocaleString() + '</div>'
      : '';

    const msgs = data.messages.map(msg => {
      const isUser = msg.role === 'user';
      const bg = isUser ? '#f0f4ff' : '#f6f6f6';
      const border = isUser ? '#5b8dee' : '#10a37f';
      const label = isUser ? 'You' : esc(data.platform);
      const ts = (inclTs && msg.timestamp)
        ? '<div style="font-size:11px;color:#999;margin-bottom:6px">' + new Date(msg.timestamp).toLocaleString() + '</div>'
        : '';
      return '\n<div style="margin:16px 0;padding:14px 18px;background:' + bg + ';border-left:4px solid ' + border + ';border-radius:6px">\n  <div style="font-weight:700;font-size:12px;color:#666;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.5px">' + label + '</div>\n  ' + ts + '\n  <div style="font-size:15px;line-height:1.7;color:#222;white-space:pre-wrap">' + esc(msg.content) + '</div>\n</div>';
    }).join('');

    return '<!DOCTYPE html>\n<html lang="zh">\n<head>\n<meta charset="UTF-8">\n<title>' + esc(data.title) + '</title>\n<style>\nbody{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;\nmax-width:800px;margin:40px auto;padding:0 24px;color:#111}\nh1{font-size:22px;margin-bottom:4px}\n.meta{font-size:13px;color:#888;margin-bottom:24px}\n@media print{body{margin:0}}\n</style>\n</head>\n<body>\n' + metaBlock + '\n' + msgs + '\n</body>\n</html>';
  },
};