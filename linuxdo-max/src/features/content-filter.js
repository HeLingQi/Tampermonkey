import { el } from '../core/dom.js';
import { getConfig } from '../core/storage.js';

export function parseKeywordRule(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (s.startsWith('/') && s.length > 2) {
    const lastSlash = s.lastIndexOf('/');
    if (lastSlash > 0) {
      const pattern = s.slice(1, lastSlash);
      const flagsRaw = s.slice(lastSlash + 1);
      // 移除 g/y 防止多次 .test() 状态偏移
      const flags = flagsRaw.replace(/[gy]/g, '') || 'i';
      try {
        return {
          raw: s,
          type: 'regex',
          regex: new RegExp(pattern, flags),
        };
      } catch {
        return { raw: s, type: 'invalid', regex: null };
      }
    }
  }
  return {
    raw: s,
    type: 'text',
    needle: s.toLowerCase(),
  };
}

export function matchContentFilter(text, username, config) {
  const people = config?.people;
  if (!people || !people.filterEnabled) {
    return { matched: false, reason: '' };
  }

  const cleanUser = String(username || '').trim().toLowerCase();
  if (cleanUser && Array.isArray(people.blockedUsers) && people.blockedUsers.length > 0) {
    for (const u of people.blockedUsers) {
      if (String(u).trim().toLowerCase() === cleanUser) {
        return { matched: true, reason: `已屏蔽用户 @${u}` };
      }
    }
  }

  const haystack = String(text || '');
  if (haystack && Array.isArray(people.keywords) && people.keywords.length > 0) {
    const lower = haystack.toLowerCase();
    for (const raw of people.keywords) {
      const rule = parseKeywordRule(raw);
      if (!rule || rule.type === 'invalid') continue;
      if (rule.type === 'regex' && rule.regex.test(haystack)) {
        return { matched: true, reason: `匹配规则 ${rule.raw}` };
      }
      if (rule.type === 'text' && lower.includes(rule.needle)) {
        return { matched: true, reason: `匹配关键词「${rule.raw}」` };
      }
    }
  }

  return { matched: false, reason: '' };
}

function getRowAuthor(row) {
  const op = row.querySelector('.posters a:first-child[data-user-card], .posters a:first-child');
  if (op?.getAttribute('data-user-card')) return op.getAttribute('data-user-card');
  const href = op?.getAttribute('href') || '';
  const m = href.match(/\/u\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

function getPostAuthor(post) {
  const a = post.querySelector('.names a[data-user-card], .names .username a');
  if (a?.getAttribute('data-user-card')) return a.getAttribute('data-user-card');
  return a?.textContent?.trim() || '';
}

function clearFilterState(node) {
  node.classList.remove('ldmax-filtered-hide', 'ldmax-filtered-collapse');
  const stub = node.querySelector('.ldmax-filter-stub');
  if (stub) stub.remove();
}

function applyFilterState(node, mode, reason, stubContainer) {
  if (node.dataset.ldmaxRevealed === '1') {
    clearFilterState(node);
    return;
  }
  node.classList.remove('ldmax-filtered-hide', 'ldmax-filtered-collapse');
  if (mode === 'hide') {
    node.classList.add('ldmax-filtered-hide');
    const stub = node.querySelector('.ldmax-filter-stub');
    if (stub) stub.remove();
    return;
  }
  node.classList.add('ldmax-filtered-collapse');
  let stub = node.querySelector('.ldmax-filter-stub');
  if (!stub && stubContainer) {
    stub = el('button', {
      type: 'button',
      className: 'ldmax-filter-stub ldmax-ignore-mutation',
      textContent: `${reason} · 点击展开`,
      onClick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        node.dataset.ldmaxRevealed = '1';
        clearFilterState(node);
      },
    });
    stubContainer.appendChild(stub);
  } else if (stub) {
    stub.textContent = `${reason} · 点击展开`;
  }
}

function applyFilterToPage() {
  const cfg = getConfig();
  const mode = cfg.people.filterMode || 'hide';

  // 帖子列表
  const rows = document.querySelectorAll('tr.topic-list-item');
  for (const row of rows) {
    const titleEl = row.querySelector('.main-link a.title, a.raw-topic-link');
    const titleText = titleEl?.textContent || '';
    const author = getRowAuthor(row);
    const res = matchContentFilter(titleText, author, cfg);
    if (res.matched) {
      applyFilterState(row, mode, res.reason, row.querySelector('.main-link'));
    } else {
      delete row.dataset.ldmaxRevealed;
      clearFilterState(row);
    }
  }

  // 帖子回复
  const posts = document.querySelectorAll('.topic-post');
  for (const post of posts) {
    if (!cfg.people.filterReplies) {
      delete post.dataset.ldmaxRevealed;
      clearFilterState(post);
      continue;
    }
    const pn = Number(
      post.getAttribute('data-post-number') ||
        post.querySelector('article')?.getAttribute('data-post-number'),
    );
    // 不隐藏主帖内容，仅过滤回复楼层
    if (pn === 1) {
      clearFilterState(post);
      continue;
    }
    const author = getPostAuthor(post);
    const contentText = post.querySelector('.cooked')?.textContent || '';
    const res = matchContentFilter(contentText, author, cfg);
    if (res.matched) {
      applyFilterState(post, mode, res.reason, post.querySelector('.topic-meta-data'));
    } else {
      delete post.dataset.ldmaxRevealed;
      clearFilterState(post);
    }
  }
}

export function initContentFilter() {
  applyFilterToPage();
  return {
    refresh: applyFilterToPage,
    onRoute: applyFilterToPage,
    onDom: applyFilterToPage,
  };
}
