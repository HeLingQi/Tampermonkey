import { el } from '../core/dom.js';
import { getCurrentUsername, parseTopicUrl } from '../core/lifecycle.js';
import { fetchDiscourseJson } from '../core/request.js';
import { getConfig, getMyReplies, saveMyReplies } from '../core/storage.js';

const REPLIES_CACHE_TTL = 15 * 60 * 1000;
let activeUsername = '';
let replyMap = {};
let syncPromise = null;

function loadLocal() {
  activeUsername = getCurrentUsername();
  replyMap = activeUsername ? getMyReplies(activeUsername) : {};
}

function syncRepliesFromServer(force = false) {
  if (!getConfig().reading.myReplies) return Promise.resolve();
  const username = getCurrentUsername();
  if (!username) return Promise.resolve();
  activeUsername = username;
  if (syncPromise && !force) return syncPromise;

  const cacheKey = `my_replies:${username.toLowerCase()}`;
  syncPromise = fetchDiscourseJson(
    `/user_actions.json?username=${encodeURIComponent(username)}&filter=5&limit=50`,
    { cacheKey: force ? undefined : cacheKey, ttlMs: REPLIES_CACHE_TTL, priority: 'low' },
  )
    .then((data) => {
      const actions = data?.user_actions;
      if (!Array.isArray(actions)) return;
      const merged = { ...getMyReplies(username) };
      for (const act of actions) {
        if (!act || !act.topic_id) continue;
        const tid = String(act.topic_id);
        const pn = Number(act.post_number) || 1;
        const ts = act.created_at ? Date.parse(act.created_at) : Date.now();
        const prev = merged[tid];
        if (!prev || ts >= (prev.ts || 0)) {
          merged[tid] = { postNumber: pn, ts };
        }
      }
      replyMap = merged;
      saveMyReplies(username, merged);
      renderBadges();
    })
    .catch(() => {})
    .finally(() => {
      syncPromise = null;
    });

  return syncPromise;
}

function recordLocalRepliesOnTopicPage() {
  if (!getConfig().reading.myReplies) return;
  const username = getCurrentUsername();
  if (!username) return;
  const parsed = parseTopicUrl(location.pathname);
  if (!parsed) return;

  const lower = username.toLowerCase();
  const posts = document.querySelectorAll('.topic-post');
  let changed = false;
  for (const post of posts) {
    const article = post.querySelector('article');
    const pn = Number(post.getAttribute('data-post-number') || article?.getAttribute('data-post-number'));
    if (!pn || pn < 2) continue;
    const authorEl = post.querySelector('.names a[data-user-card], .names .username a');
    const author = authorEl?.getAttribute('data-user-card') || authorEl?.textContent?.trim() || '';
    if (author.toLowerCase() === lower) {
      const prev = replyMap[parsed.topicId];
      if (!prev || pn > prev.postNumber) {
        replyMap[parsed.topicId] = { postNumber: pn, ts: Date.now() };
        changed = true;
      }
    }
  }
  if (changed) {
    activeUsername = username;
    saveMyReplies(username, replyMap);
  }
}

function renderBadges() {
  const enabled = getConfig().reading.myReplies;
  const rows = document.querySelectorAll('tr.topic-list-item');
  for (const row of rows) {
    const old = row.querySelector('.ldmax-pill-reply');
    if (!enabled) {
      if (old) old.remove();
      continue;
    }
    const link = row.querySelector('.main-link a.title[href], a.raw-topic-link[href]');
    if (!link) continue;
    const href = link.getAttribute('href') || '';
    const parsed = parseTopicUrl(href);
    const tid = row.getAttribute('data-topic-id') || parsed?.topicId;
    const rec = tid ? replyMap[String(tid)] : null;
    if (!rec) {
      if (old) old.remove();
      continue;
    }
    const floorHref = `/t/topic/${tid}/${rec.postNumber || 1}`;
    const label = `已回复 #${rec.postNumber || 1}`;
    if (old) {
      if (old.textContent !== label) old.textContent = label;
      continue;
    }
    const badge = el('a', {
      className: 'ldmax-pill ldmax-pill-reply ldmax-ignore-mutation',
      href: floorHref,
      title: '跳转到我回复的楼层',
      textContent: label,
      onClick: (e) => e.stopPropagation(),
    });
    const titleWrap = link.parentElement;
    if (titleWrap) titleWrap.appendChild(badge);
  }
}

export function initMyReplies() {
  loadLocal();
  syncRepliesFromServer();
  recordLocalRepliesOnTopicPage();
  renderBadges();

  return {
    refresh() {
      loadLocal();
      if (getConfig().reading.myReplies) {
        syncRepliesFromServer();
      }
      renderBadges();
    },
    onRoute() {
      if (!activeUsername) loadLocal();
      recordLocalRepliesOnTopicPage();
      renderBadges();
    },
    onDom() {
      if (!activeUsername && getCurrentUsername()) {
        loadLocal();
        syncRepliesFromServer();
      }
      recordLocalRepliesOnTopicPage();
      renderBadges();
    },
  };
}
