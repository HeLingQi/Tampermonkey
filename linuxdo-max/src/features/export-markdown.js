import { ICONS, copyText, el, formatChineseDateTime, showToast } from '../core/dom.js';
import { parseTopicUrl } from '../core/lifecycle.js';
import { fetchDiscourseText } from '../core/request.js';
import { ensureTopicToolsBar } from './reading-enhance.js';

function sanitizeFilename(name) {
  return (
    String(name || 'linuxdo-topic')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .trim()
      .slice(0, 60) || 'linuxdo-topic'
  );
}

function getTopicTitle() {
  const h1 = document.querySelector('#topic-title h1 a, #topic-title .fancy-title');
  return h1?.textContent?.trim() || document.title.replace(/\s*-\s*LINUX DO.*$/i, '').trim() || '未命名主题';
}

function cookedToMarkdown(cookedEl) {
  if (!cookedEl) return '';
  const clone = cookedEl.cloneNode(true);
  // 移除按钮/徽章等 UI 辅助节点
  for (const noise of clone.querySelectorAll('.meta, .anchor, .ldmax-ignore-mutation')) {
    noise.remove();
  }
  const lines = [];
  const walk = (node) => {
    if (node.nodeType === 3) return node.nodeValue || '';
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    const inner = () => Array.from(node.childNodes).map(walk).join('');
    if (tag === 'pre') {
      const code = node.querySelector('code');
      const lang = code?.className?.match(/lang(?:uage)?-([a-z0-9_+-]+)/i)?.[1] || '';
      return `\n\`\`\`${lang}\n${(code?.textContent || node.textContent || '').replace(/\n$/, '')}\n\`\`\`\n\n`;
    }
    if (tag === 'code') return `\`${node.textContent || ''}\``;
    if (tag === 'strong' || tag === 'b') return `**${inner()}**`;
    if (tag === 'em' || tag === 'i') return `*${inner()}*`;
    if (tag === 'a') return `[${inner() || node.getAttribute('href')}](${node.getAttribute('href') || ''})`;
    if (tag === 'img') return `![${node.getAttribute('alt') || 'image'}](${node.getAttribute('src') || ''})`;
    if (/^h[1-6]$/.test(tag)) return `\n${'#'.repeat(Number(tag[1]))} ${inner().trim()}\n\n`;
    if (tag === 'blockquote') {
      return `\n${inner()
        .trim()
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n')}\n\n`;
    }
    if (tag === 'li') return `- ${inner().trim()}\n`;
    if (tag === 'ul' || tag === 'ol') return `\n${inner()}\n`;
    if (tag === 'br') return '\n';
    if (tag === 'p') return `${inner().trim()}\n\n`;
    return inner();
  };
  lines.push(walk(clone));
  return lines.join('').replace(/\n{3,}/g, '\n\n').trim();
}

async function fetchOpMarkdown(topicId) {
  try {
    const raw = await fetchDiscourseText(`/raw/${topicId}/1`, { priority: 'high', ignoreCooldown: true });
    if (raw && raw.trim()) return raw.trim();
  } catch {}
  const firstCooked = document.querySelector(
    '.topic-post[data-post-number="1"] .cooked, .topic-post article[data-post-number="1"] .cooked',
  );
  return cookedToMarkdown(firstCooked);
}

function buildLoadedPostsMarkdown(topicId, title) {
  const parts = [
    `# ${title}`,
    '',
    `> 来源：${location.origin}/t/topic/${topicId}`,
    `> 导出时间：${formatChineseDateTime(new Date())}`,
    '',
  ];
  const posts = document.querySelectorAll('.topic-post');
  for (const post of posts) {
    const article = post.querySelector('article');
    const pn = post.getAttribute('data-post-number') || article?.getAttribute('data-post-number') || '?';
    const userEl = post.querySelector('.names a[data-user-card], .names .username a');
    const user = userEl?.getAttribute('data-user-card') || userEl?.textContent?.trim() || 'unknown';
    const timeEl = post.querySelector('.post-date .relative-date');
    const time = timeEl?.getAttribute('title') || timeEl?.textContent?.trim() || '';
    const body = cookedToMarkdown(post.querySelector('.cooked'));
    parts.push(`---`, '', `## #${pn} · @${user}${time ? `（${time}）` : ''}`, '', body, '');
  }
  return parts.join('\n');
}

function downloadMarkdown(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: `${sanitizeFilename(filename)}.md` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openExportModal(topicId) {
  const existing = document.getElementById('ldmax-export-modal');
  if (existing) existing.remove();
  const title = getTopicTitle();
  const close = () => backdrop.remove();

  const headerMd = `# ${title}\n\n> 来源：${location.origin}/t/topic/${topicId}\n\n`;

  const makeAction = (label, handler) =>
    el('button', {
      type: 'button',
      className: 'ldmax-btn',
      textContent: label,
      onClick: async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          await handler();
          close();
        } catch (err) {
          showToast(`导出失败：${err.message || err}`, 'error');
        } finally {
          btn.disabled = false;
        }
      },
    });

  const modal = el('div', { className: 'ldmax-modal ldmax-ignore-mutation' }, [
    el('div', { className: 'ldmax-modal-head' }, [
      el('div', { className: 'ldmax-modal-title', textContent: '导出 Markdown' }),
      el('button', { type: 'button', className: 'ldmax-icon-mini', innerHTML: ICONS.close, onClick: close }),
    ]),
    el('div', { className: 'ldmax-modal-list' }, [
      makeAction('复制主帖 Markdown', async () => {
        const body = await fetchOpMarkdown(topicId);
        await copyText(`${headerMd}${body}`);
        showToast('已复制主帖 Markdown', 'success');
      }),
      makeAction('下载主帖 .md 文件', async () => {
        const body = await fetchOpMarkdown(topicId);
        downloadMarkdown(title, `${headerMd}${body}\n`);
        showToast('已下载主帖 .md', 'success');
      }),
      makeAction('下载当前已加载楼层 .md', async () => {
        const md = buildLoadedPostsMarkdown(topicId, title);
        downloadMarkdown(`${title}-posts`, md);
        showToast('已导出当前已加载楼层', 'success');
      }),
    ]),
  ]);

  const backdrop = el(
    'div',
    {
      id: 'ldmax-export-modal',
      className: 'ldmax-modal-backdrop ldmax-ignore-mutation',
      onClick: (e) => {
        if (e.target === backdrop) close();
      },
    },
    modal,
  );
  document.body.appendChild(backdrop);
}

function mountExportButton() {
  const parsed = parseTopicUrl(location.pathname);
  if (!parsed) return;
  const bar = ensureTopicToolsBar();
  if (!bar || bar.querySelector('.ldmax-export-btn')) return;

  bar.appendChild(
    el('button', {
      type: 'button',
      className: 'ldmax-tool-btn ldmax-export-btn',
      innerHTML: `${ICONS.download}<span>导出 MD</span>`,
      onClick: () => openExportModal(parsed.topicId),
    }),
  );
}

export function initExportMarkdown() {
  mountExportButton();
  return {
    refresh: mountExportButton,
    onRoute: mountExportButton,
    onDom: mountExportButton,
  };
}
