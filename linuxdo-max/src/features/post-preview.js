import { el, formatRelativeTime } from '../core/dom.js';
import { parseTopicUrl } from '../core/lifecycle.js';
import { fetchDiscourseJson } from '../core/request.js';
import { getConfig } from '../core/storage.js';

const HOVER_DELAY_MS = 380;
const CLOSE_DELAY_MS = 180;
const previewCache = new Map();

let hoverTimer = 0;
let closeTimer = 0;
let cardEl = null;
let activeAnchor = null;
let activeTopicId = '';

function removeCard() {
  if (cardEl) {
    cardEl.remove();
    cardEl = null;
  }
  activeAnchor = null;
  activeTopicId = '';
}

function scheduleClose() {
  if (closeTimer) clearTimeout(closeTimer);
  closeTimer = setTimeout(removeCard, CLOSE_DELAY_MS);
}

function cancelClose() {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = 0;
  }
}

function extractSummaryAndThumbs(cookedHtml) {
  if (!cookedHtml) return { text: '（无正文摘要）', thumbs: [] };
  const tpl = document.createElement('template');
  tpl.innerHTML = cookedHtml;
  const root = tpl.content;
  const imgs = [];
  for (const img of root.querySelectorAll('img')) {
    const src = img.getAttribute('src') || '';
    if (!src || /emoji|avatar/i.test(src) || img.classList.contains('emoji')) continue;
    imgs.push(src);
    if (imgs.length >= 2) break;
  }
  const text = (root.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 260);
  return { text: text || '（纯图片或附件内容）', thumbs: imgs };
}

function positionCard(rect) {
  if (!cardEl) return;
  const cw = 390;
  const ch = cardEl.offsetHeight || 240;
  const margin = 12;
  let left = rect.left + Math.min(rect.width, 160);
  if (left + cw + margin > window.innerWidth) {
    left = window.innerWidth - cw - margin;
  }
  left = Math.max(margin, left);

  let top = rect.bottom + 8;
  if (top + ch + margin > window.innerHeight) {
    top = Math.max(margin, rect.top - ch - 8);
  }
  cardEl.style.left = `${Math.round(left)}px`;
  cardEl.style.top = `${Math.round(top)}px`;
}

function renderCard(topicData, href, anchor) {
  if (activeAnchor !== anchor) return;
  const rect = anchor.getBoundingClientRect();
  const firstPost = topicData?.post_stream?.posts?.[0];
  const { text, thumbs } = extractSummaryAndThumbs(firstPost?.cooked || '');

  const metaParts = [];
  if (firstPost?.username) metaParts.push(`@${firstPost.username}`);
  if (topicData?.created_at) metaParts.push(formatRelativeTime(topicData.created_at));
  if (typeof topicData?.posts_count === 'number') {
    metaParts.push(`${Math.max(0, topicData.posts_count - 1)} 回复`);
  }
  if (typeof topicData?.like_count === 'number') {
    metaParts.push(`${topicData.like_count} 赞`);
  }

  const thumbNodes =
    thumbs.length > 0
      ? el(
          'div',
          { className: 'ldmax-preview-thumbs' },
          thumbs.map((src) => el('img', { src, loading: 'lazy', referrerpolicy: 'no-referrer' })),
        )
      : null;

  if (cardEl) cardEl.remove();
  cardEl = el(
    'div',
    {
      className: 'ldmax-preview-card ldmax-ignore-mutation',
      onMouseenter: cancelClose,
      onMouseleave: scheduleClose,
    },
    [
      el('div', { className: 'ldmax-preview-title', textContent: topicData?.title || anchor.textContent?.trim() }),
      el('div', { className: 'ldmax-preview-meta', textContent: metaParts.join(' · ') }),
      el('div', { className: 'ldmax-preview-body', textContent: text }),
      thumbNodes,
      el('div', { className: 'ldmax-preview-foot' }, [
        el('a', {
          className: 'ldmax-preview-open',
          href,
          target: '_blank',
          rel: 'noopener noreferrer',
          textContent: '新标签打开',
        }),
      ]),
    ],
  );

  document.body.appendChild(cardEl);
  positionCard(rect);
  requestAnimationFrame(() => cardEl?.classList.add('is-open'));
}

function loadAndShow(topicId, href, anchor) {
  activeAnchor = anchor;
  activeTopicId = topicId;
  if (previewCache.has(topicId)) {
    renderCard(previewCache.get(topicId), href, anchor);
    return;
  }

  // 绝不请求 /topics/timings，仅拉取只读帖子 JSON
  fetchDiscourseJson(`/t/${topicId}.json`, { priority: 'high' })
    .then((data) => {
      if (!data) return;
      if (previewCache.size >= 40) {
        const firstKey = previewCache.keys().next().value;
        previewCache.delete(firstKey);
      }
      previewCache.set(topicId, data);
      if (activeTopicId === topicId && activeAnchor === anchor) {
        renderCard(data, href, anchor);
      }
    })
    .catch(() => {});
}

export function initPostPreview() {
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
  if (isCoarsePointer) {
    return { refresh() {}, onRoute: removeCard };
  }

  document.addEventListener('pointerover', (e) => {
    if (!getConfig().reading.postPreview) return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('tr.topic-list-item .main-link a.title, tr.topic-list-item a.raw-topic-link');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    const parsed = parseTopicUrl(href);
    if (!parsed) return;

    cancelClose();
    if (hoverTimer) clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      hoverTimer = 0;
      loadAndShow(parsed.topicId, href, link);
    }, HOVER_DELAY_MS);
  });

  document.addEventListener('pointerout', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const link = target.closest('tr.topic-list-item .main-link a.title, tr.topic-list-item a.raw-topic-link');
    if (!link) return;
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = 0;
    }
    scheduleClose();
  });

  return {
    refresh() {
      if (!getConfig().reading.postPreview) removeCard();
    },
    onRoute() {
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = 0;
      }
      removeCard();
    },
  };
}
