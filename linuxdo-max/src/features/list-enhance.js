import { ICONS, el } from '../core/dom.js';
import { getConfig } from '../core/storage.js';

/**
 * 格式化列表底部元信息文本（纯函数，供单元测试）。
 */
export function formatListMetaText({ author, time, category, views, replies } = {}) {
  return [author, time, category, views, replies]
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
    .join(' · ');
}

function getRowAuthor(row) {
  const first = row.querySelector('td.posters a:first-child');
  if (!first) return '';
  const card = first.getAttribute('data-user-card');
  if (card) return card.trim();
  const img = first.querySelector('img');
  const title = img?.getAttribute('title') || img?.getAttribute('alt') || '';
  if (title) return title.split(/\s*[-–—]\s*/)[0].trim().replace(/^@/, '');
  const href = first.getAttribute('href') || '';
  const m = href.match(/\/u\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]).trim() : '';
}

function getRowCategory(row) {
  const link = row.querySelector('.link-bottom-line a.badge-category__wrapper, .link-bottom-line a.badge-wrapper');
  const nameEl = row.querySelector('.badge-category__name, .category-name');
  const name = nameEl?.textContent?.trim() || '';
  const href = link?.getAttribute('href') || '';
  return { name, href };
}

function getRowNumber(row, selector) {
  const td = row.querySelector(selector);
  if (!td) return '';
  const numEl = td.querySelector('.number, a');
  return (numEl?.textContent || td.textContent || '').trim();
}

function getRowTime(row) {
  const td = row.querySelector('td.activity, td.age');
  if (!td) return '';
  const rel = td.querySelector('.relative-date');
  return (rel?.textContent || td.textContent || '').trim();
}

function navigateSpa(href, event) {
  try {
    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const urlMod = win.require?.('discourse/lib/url');
    const routeTo = urlMod?.default?.routeTo || urlMod?.routeTo;
    if (typeof routeTo === 'function') {
      event.preventDefault();
      routeTo(href);
    }
  } catch {}
}

function clearRowEnhancements(row) {
  for (const node of row.querySelectorAll('.ldmax-sb-meta, .ldmax-sb-cat-pill, .ldmax-sb-pin')) {
    node.remove();
  }
  delete row.dataset.ldmaxSbKey;
}

function enhanceRow(row) {
  const mainLink = row.querySelector('td.main-link');
  if (!mainLink) return;

  const author = getRowAuthor(row);
  const time = getRowTime(row);
  const cat = getRowCategory(row);
  const views = getRowNumber(row, 'td.views');
  const replies = getRowNumber(row, 'td.posts, td.posts-map');
  const isPinned = Boolean(row.querySelector('.topic-status .d-icon-thumbtack, .pinned'));

  const key = `${author}|${time}|${cat.name}|${views}|${replies}|${isPinned ? 1 : 0}`;
  if (row.dataset.ldmaxSbKey === key) return;
  row.dataset.ldmaxSbKey = key;

  // 1. 置顶黄标
  const topLine = mainLink.querySelector('.link-top-line');
  const oldPin = mainLink.querySelector('.ldmax-sb-pin');
  if (isPinned && topLine && !oldPin) {
    topLine.prepend(el('span', { className: 'ldmax-sb-pin ldmax-ignore-mutation', textContent: '置顶' }));
  } else if (!isPinned && oldPin) {
    oldPin.remove();
  }

  // 2. 底部浅灰单行元信息（👤 作者  时间  📁 分类  👁 浏览  💬 回复）
  let metaEl = mainLink.querySelector('.ldmax-sb-meta');
  if (!metaEl) {
    metaEl = el('div', { className: 'ldmax-sb-meta ldmax-ignore-mutation' });
    mainLink.appendChild(metaEl);
  }
  metaEl.innerHTML = '';

  const pushMeta = (iconHtml, text) => {
    if (!text) return;
    metaEl.appendChild(
      el('span', { className: 'ldmax-sb-meta-item' }, [
        iconHtml ? el('span', { className: 'ldmax-sb-meta-ico', innerHTML: iconHtml }) : null,
        el('span', { textContent: text }),
      ]),
    );
  };

  pushMeta(ICONS.user, author);
  pushMeta('', time);
  pushMeta(ICONS.folder, cat.name);
  pushMeta(ICONS.eye, views);
  pushMeta(ICONS.message, replies);

  // 3. 右侧独立极简版块胶囊（挂载为 tr 内的非 td 节点，不改动 Ember 原生 td）
  let pillEl = row.querySelector('.ldmax-sb-cat-pill');
  if (cat.name) {
    if (!pillEl) {
      pillEl = el('a', {
        className: 'ldmax-sb-cat-pill ldmax-ignore-mutation',
        onClick: (e) => {
          e.stopPropagation();
          if (!cat.href || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          navigateSpa(cat.href, e);
        },
      });
      row.appendChild(pillEl);
    }
    pillEl.textContent = cat.name;
    if (cat.href) pillEl.setAttribute('href', cat.href);
    else pillEl.removeAttribute('href');
  } else if (pillEl) {
    pillEl.remove();
  }
}

function applyListEnhance() {
  const cfg = getConfig().theme;
  const active = cfg.enabled && cfg.listLayout === 'nodeseek';
  const rows = document.querySelectorAll('tr.topic-list-item');
  for (const row of rows) {
    if (active) enhanceRow(row);
    else clearRowEnhancements(row);
  }
}

export function initListEnhance() {
  applyListEnhance();
  return {
    refresh: applyListEnhance,
    onRoute: applyListEnhance,
    onDom: applyListEnhance,
  };
}
