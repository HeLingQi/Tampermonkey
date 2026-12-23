import { copyText, el, formatChineseDateTime, showToast } from '../core/dom.js';
import { parseTopicUrl } from '../core/lifecycle.js';
import { fetchDiscourseJson } from '../core/request.js';
import { getConfig } from '../core/storage.js';

let cachedOpByTopic = new Map();
let opFetchInFlight = new Set();

function getPostAuthor(post) {
  const a = post.querySelector('.names a[data-user-card], .names .username a');
  if (a?.getAttribute('data-user-card')) return a.getAttribute('data-user-card');
  return a?.textContent?.trim() || '';
}

function resolveOpUsername(topicId) {
  if (cachedOpByTopic.has(topicId)) return cachedOpByTopic.get(topicId);
  const firstPost = document.querySelector(
    '.topic-post[data-post-number="1"], .topic-post article[data-post-number="1"]',
  );
  if (firstPost) {
    const container = firstPost.closest('.topic-post') || firstPost;
    const author = getPostAuthor(container);
    if (author) {
      cachedOpByTopic.set(topicId, author);
      return author;
    }
  }
  if (!opFetchInFlight.has(topicId)) {
    opFetchInFlight.add(topicId);
    fetchDiscourseJson(`/t/${topicId}.json`, { priority: 'low' })
      .then((data) => {
        const op =
          data?.details?.created_by?.username || data?.post_stream?.posts?.[0]?.username || '';
        if (op) {
          cachedOpByTopic.set(topicId, op);
          applyTopicEnhancements();
        }
      })
      .catch(() => {})
      .finally(() => opFetchInFlight.delete(topicId));
  }
  return '';
}

export function ensureTopicToolsBar() {
  const titleEl = document.querySelector('#topic-title .title-wrapper, #topic-title');
  if (!titleEl) return null;
  let bar = titleEl.querySelector('.ldmax-topic-tools');
  if (!bar) {
    bar = el('div', { className: 'ldmax-topic-tools ldmax-ignore-mutation' });
    titleEl.appendChild(bar);
  }
  return bar;
}

function applyOpFilterButton(topicId, opUser) {
  const bar = ensureTopicToolsBar();
  if (!bar) return;
  const old = bar.querySelector('.ldmax-op-filter-btn');
  if (!getConfig().reading.opFilter || !opUser) {
    if (old) old.remove();
    return;
  }

  const params = new URLSearchParams(location.search);
  const curFilter = params.get('username_filters') || '';
  const isActive = curFilter.toLowerCase() === opUser.toLowerCase();

  const label = isActive ? `已只看楼主 (@${opUser})` : '只看楼主';
  if (old) {
    old.textContent = label;
    old.classList.toggle('is-active', isActive);
    return;
  }

  const btn = el('button', {
    type: 'button',
    className: `ldmax-tool-btn ldmax-op-filter-btn${isActive ? ' is-active' : ''}`,
    textContent: label,
    onClick: () => {
      const nextUrl = new URL(location.href);
      if (isActive) {
        nextUrl.searchParams.delete('username_filters');
      } else {
        nextUrl.searchParams.set('username_filters', opUser);
      }
      // 复用 Discourse 原生 username_filters 参数实现跨页完整筛选
      location.href = `/t/topic/${topicId}${nextUrl.search}`;
    },
  });
  bar.prepend(btn);
}

function applyFloorAndOpBadges(topicId, opUser) {
  const cfg = getConfig().reading;
  const opLower = opUser ? opUser.toLowerCase() : '';
  const posts = document.querySelectorAll('.topic-post');

  for (const post of posts) {
    const article = post.querySelector('article');
    const pn = Number(post.getAttribute('data-post-number') || article?.getAttribute('data-post-number'));
    const meta = post.querySelector('.topic-meta-data');
    const names = meta?.querySelector('.names');

    // 楼层号胶囊
    const oldFloor = meta?.querySelector('.ldmax-pill-floor');
    if (!cfg.floorNumbers || !pn) {
      if (oldFloor) oldFloor.remove();
    } else if (!oldFloor && meta) {
      const postInfo = meta.querySelector('.post-infos');
      const floorPill = el('span', {
        className: 'ldmax-pill ldmax-pill-floor ldmax-ignore-mutation',
        title: `复制 #${pn} 楼链接`,
        textContent: `#${pn}`,
        onClick: (e) => {
          e.stopPropagation();
          const url = `${location.origin}/t/topic/${topicId}/${pn}`;
          copyText(url).then(() => showToast(`已复制 #${pn} 楼链接`, 'success'));
        },
      });
      if (postInfo) {
        postInfo.prepend(floorPill);
      } else {
        meta.appendChild(floorPill);
      }
    }

    // 楼主徽章
    const oldOp = names?.querySelector('.ldmax-pill-op');
    const author = getPostAuthor(post);
    const isOp = Boolean(opLower && author && author.toLowerCase() === opLower);
    if (!cfg.opFilter || !isOp) {
      if (oldOp) oldOp.remove();
    } else if (!oldOp && names) {
      names.appendChild(
        el('span', {
          className: 'ldmax-pill ldmax-pill-op ldmax-ignore-mutation',
          textContent: '楼主',
        }),
      );
    }
  }
}

function applyFullTimeTooltips() {
  if (!getConfig().reading.fullTimeTooltip) return;
  // 列表时间
  const timeNodes = document.querySelectorAll('span.relative-date[data-time], td.activity[title], td.age[title]');
  for (const node of timeNodes) {
    if (node.dataset.ldmaxTimeDone === '1') continue;
    const rawTime = node.getAttribute('data-time');
    if (rawTime) {
      const ts = Number(rawTime);
      const formatted = formatChineseDateTime(Number.isFinite(ts) ? ts : rawTime);
      if (formatted) {
        node.setAttribute('title', formatted);
        node.dataset.ldmaxTimeDone = '1';
      }
    }
  }
}

function applyTopicEnhancements() {
  const parsed = parseTopicUrl(location.pathname);
  if (!parsed) return;
  const opUser = resolveOpUsername(parsed.topicId);
  applyFloorAndOpBadges(parsed.topicId, opUser);
  applyOpFilterButton(parsed.topicId, opUser);
}

export function initReadingEnhance() {
  applyTopicEnhancements();
  applyFullTimeTooltips();

  // 列表主标题在新标签页打开
  document.addEventListener(
    'click',
    (e) => {
      if (!getConfig().reading.openInNewTab) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target;
      if (!(target instanceof Element)) return;
      const link = target.closest('tr.topic-list-item .main-link a.title');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href) return;
      e.preventDefault();
      e.stopPropagation();
      window.open(href, '_blank', 'noopener,noreferrer');
    },
    true,
  );

  return {
    refresh() {
      applyTopicEnhancements();
      applyFullTimeTooltips();
    },
    onRoute() {
      applyTopicEnhancements();
      applyFullTimeTooltips();
    },
    onDom() {
      applyTopicEnhancements();
      applyFullTimeTooltips();
    },
  };
}
