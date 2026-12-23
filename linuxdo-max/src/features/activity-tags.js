import { el } from '../core/dom.js';
import { fetchDiscourseJson } from '../core/request.js';
import { getCache, getConfig, setCache } from '../core/storage.js';

const USER_CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
const observedEls = new WeakSet();
const pendingUsers = new Set();
let io = null;

export function computeActivityBadge(userStats, nowMs = Date.now()) {
  if (!userStats || !userStats.created_at) return null;
  const createdMs = Date.parse(userStats.created_at);
  if (Number.isNaN(createdMs)) return null;

  const days = Math.max(0, (nowMs - createdMs) / 86_400_000);
  const topics = Number(userStats.topic_count) || 0;
  const posts = Number(userStats.post_count) || 0;
  const total = topics + posts;

  if (days < 30) {
    return {
      key: 'new',
      label: '新号',
      className: 'ldmax-badge-new',
      title: `注册 ${Math.max(1, Math.floor(days))} 天 · 主题 ${topics} · 回复 ${posts}`,
    };
  }

  const perDay = total / days;
  if (perDay < 0.1) {
    return {
      key: 'quiet',
      label: '潜水',
      className: 'ldmax-badge-quiet',
      title: `注册 ${Math.floor(days)} 天 · 日均 ${perDay.toFixed(2)} 条（主题 ${topics} / 回复 ${posts}）`,
    };
  }
  if (perDay >= 25) {
    return {
      key: 'grinder',
      label: '肝帝',
      className: 'ldmax-badge-grinder',
      title: `注册 ${Math.floor(days)} 天 · 日均 ${perDay.toFixed(1)} 条（主题 ${topics} / 回复 ${posts}）`,
    };
  }
  if (perDay >= 10) {
    return {
      key: 'chatty',
      label: '话痨',
      className: 'ldmax-badge-chatty',
      title: `注册 ${Math.floor(days)} 天 · 日均 ${perDay.toFixed(1)} 条（主题 ${topics} / 回复 ${posts}）`,
    };
  }
  return null;
}

function renderBadgesOnPost(post, username, stats) {
  const cfg = getConfig().people;
  const namesEl = post.querySelector('.topic-meta-data .names');
  if (!namesEl) return;

  for (const old of namesEl.querySelectorAll('.ldmax-user-badge')) {
    old.remove();
  }
  if (!stats || (!cfg.activityTagsEnabled && !cfg.showTrustLevel)) return;

  if (cfg.showTrustLevel && Number.isInteger(stats.trust_level)) {
    namesEl.appendChild(
      el('span', {
        className: 'ldmax-pill ldmax-badge-tl ldmax-user-badge ldmax-ignore-mutation',
        title: `@${username} 信任等级 TL${stats.trust_level}`,
        textContent: `TL${stats.trust_level}`,
      }),
    );
  }

  if (cfg.activityTagsEnabled) {
    const badge = computeActivityBadge(stats);
    if (badge) {
      namesEl.appendChild(
        el('span', {
          className: `ldmax-pill ldmax-user-badge ${badge.className} ldmax-ignore-mutation`,
          title: badge.title,
          textContent: badge.label,
        }),
      );
    }
  }
}

function extractPostUsername(post) {
  const a = post.querySelector('.names a[data-user-card], .names .username a');
  if (a?.getAttribute('data-user-card')) return a.getAttribute('data-user-card');
  return a?.textContent?.trim() || '';
}

function applyCachedForUser(username, stats) {
  const lower = username.toLowerCase();
  const posts = document.querySelectorAll('.topic-post');
  for (const post of posts) {
    if (extractPostUsername(post).toLowerCase() === lower) {
      renderBadgesOnPost(post, username, stats);
    }
  }
}

function loadUserStats(username) {
  const lower = username.toLowerCase();
  const cacheKey = `user:${lower}`;
  const cached = getCache(cacheKey);
  if (cached) {
    applyCachedForUser(username, cached);
    return;
  }
  if (pendingUsers.has(lower)) return;
  pendingUsers.add(lower);

  fetchDiscourseJson(`/u/${encodeURIComponent(username)}.json`, {
    priority: 'low',
  })
    .then((data) => {
      const u = data?.user;
      if (!u) return;
      const stats = {
        created_at: u.created_at,
        trust_level: u.trust_level,
        topic_count: u.topic_count ?? 0,
        post_count: u.post_count ?? 0,
      };
      // 仅缓存轻量字段，控制存储占用
      setCache(cacheKey, stats, USER_CACHE_TTL);
      applyCachedForUser(username, stats);
    })
    .catch(() => {})
    .finally(() => {
      pendingUsers.delete(lower);
    });
}

function ensureObserver() {
  if (io || typeof IntersectionObserver === 'undefined') return;
  io = new IntersectionObserver(
    (entries) => {
      const cfg = getConfig().people;
      if (!cfg.activityTagsEnabled && !cfg.showTrustLevel) return;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const post = entry.target;
        io.unobserve(post);
        const username = extractPostUsername(post);
        if (username) loadUserStats(username);
      }
    },
    { rootMargin: '120px 0px' },
  );
}

function scanPosts() {
  const cfg = getConfig().people;
  const posts = document.querySelectorAll('.topic-post');
  if (!cfg.activityTagsEnabled && !cfg.showTrustLevel) {
    for (const old of document.querySelectorAll('.ldmax-user-badge')) {
      old.remove();
    }
    return;
  }

  ensureObserver();
  for (const post of posts) {
    const username = extractPostUsername(post);
    if (!username) continue;
    const cached = getCache(`user:${username.toLowerCase()}`);
    if (cached) {
      renderBadgesOnPost(post, username, cached);
      continue;
    }
    if (io && !observedEls.has(post)) {
      observedEls.add(post);
      io.observe(post);
    }
  }
}

export function initActivityTags() {
  scanPosts();
  return {
    refresh: scanPosts,
    onRoute: scanPosts,
    onDom: scanPosts,
  };
}
