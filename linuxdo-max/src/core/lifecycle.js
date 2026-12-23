const routeListeners = new Set();
const domListeners = new Set();
let started = false;
let observer = null;
let lastUrl = '';
let historyPatched = false;
let debounceTimer = 0;
let rafId = 0;

export function parseTopicUrl(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  let pathname = urlOrPath;
  try {
    if (/^https?:\/\//i.test(urlOrPath)) {
      pathname = new URL(urlOrPath).pathname;
    } else {
      pathname = urlOrPath.split('?')[0].split('#')[0];
    }
  } catch {
    pathname = urlOrPath.split('?')[0].split('#')[0];
  }
  // 优先匹配纯数字 /t/{topicId}/{postNumber?}，避免数字 topicId 被当作 slug
  let m = pathname.match(/^\/t\/(\d+)(?:\/(\d+))?(?:\/)?$/);
  if (m) {
    return {
      topicId: m[1],
      postNumber: m[2] ? Number(m[2]) : null,
    };
  }
  // /t/{slug}/{topicId}/{postNumber?}
  m = pathname.match(/^\/t\/[^/]+\/(\d+)(?:\/(\d+))?(?:\/)?$/);
  if (m) {
    return {
      topicId: m[1],
      postNumber: m[2] ? Number(m[2]) : null,
    };
  }
  return null;
}

export function isTopicPage(pathname = location.pathname) {
  return Boolean(parseTopicUrl(pathname));
}

export function isListPage(pathname = location.pathname) {
  if (isTopicPage(pathname)) return false;
  if (pathname === '/' || pathname === '') return true;
  return /^\/(latest|new|unread|top|hot|categories|c\/|tag\/|tags\/|my\/|posted|bookmarks)/.test(
    pathname,
  );
}

let cachedUsername = '';

/**
 * 解析 Discourse 页面 #data-preloaded 的 data-preloaded JSON 中的 currentUser（纯函数）。
 */
export function extractPreloadedCurrentUser(preloadedRaw) {
  if (!preloadedRaw || typeof preloadedRaw !== 'string') return null;
  try {
    const outer = JSON.parse(preloadedRaw);
    if (!outer || !outer.currentUser) return null;
    const cu = typeof outer.currentUser === 'string' ? JSON.parse(outer.currentUser) : outer.currentUser;
    if (!cu || !cu.username) return null;
    return {
      username: String(cu.username).trim(),
      avatarTemplate: cu.avatar_template ? String(cu.avatar_template) : '',
      trustLevel: Number.isInteger(cu.trust_level) ? cu.trust_level : null,
    };
  } catch {
    return null;
  }
}

export function getPreloadedCurrentUser() {
  try {
    const node = document.getElementById('data-preloaded');
    const raw = node?.getAttribute('data-preloaded') || node?.dataset?.preloaded || '';
    return extractPreloadedCurrentUser(raw);
  } catch {
    return null;
  }
}

export function setDetectedUsername(username) {
  const clean = String(username || '').trim().replace(/^@/, '');
  if (clean) cachedUsername = clean;
}

export function resetCurrentUserCache() {
  cachedUsername = '';
}

export function getCurrentUsername() {
  if (cachedUsername) return cachedUsername;
  try {
    // 1. 优先读 #data-preloaded（零请求、不依赖 unsafeWindow）
    const preloaded = getPreloadedCurrentUser();
    if (preloaded?.username) {
      cachedUsername = preloaded.username;
      return cachedUsername;
    }
    // 2. Discourse 全局对象（需 @grant unsafeWindow）
    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const u =
      win?.Discourse?.User?.current?.() ||
      win?.Discourse?.currentUser ||
      win?.User?.current?.();
    if (u && u.username) {
      cachedUsername = String(u.username).trim();
      return cachedUsername;
    }
    // 3. Discourse 3.x 头像 alt（#toggle-current-user / .current-user）
    const altImg = document.querySelector(
      '.header-dropdown-toggle.current-user img[alt], #current-user img[alt], #toggle-current-user img[alt]',
    );
    const alt = altImg?.getAttribute('alt')?.trim().replace(/^@/, '');
    if (alt) {
      cachedUsername = alt;
      return cachedUsername;
    }
    // 4. 头像 title
    const titleImg = document.querySelector(
      '.header-dropdown-toggle.current-user img[title], .current-user img[title], #current-user img[title]',
    );
    const title = titleImg?.getAttribute('title')?.trim().replace(/^@/, '');
    if (title) {
      cachedUsername = title;
      return cachedUsername;
    }
    // 5. 链接 href
    const link = document.querySelector(
      '.header-dropdown-toggle.current-user a[href*="/u/"], a.current-user[href*="/u/"]',
    );
    if (link) {
      const m = link.getAttribute('href')?.match(/\/u\/([^/?#]+)/);
      if (m) {
        cachedUsername = decodeURIComponent(m[1]).trim();
        return cachedUsername;
      }
    }
  } catch {}
  return '';
}

function notifyRouteChange() {
  const cur = location.href;
  if (cur === lastUrl) return;
  lastUrl = cur;
  for (const cb of routeListeners) {
    try {
      cb(location.pathname, cur);
    } catch {}
  }
}

function flushDomUpdates() {
  rafId = 0;
  for (const cb of domListeners) {
    try {
      cb();
    } catch {}
  }
}

function scheduleDomUpdate() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = 0;
    if (typeof requestAnimationFrame === 'function') {
      if (!rafId) rafId = requestAnimationFrame(flushDomUpdates);
    } else {
      flushDomUpdates();
    }
  }, 80);
}

function patchHistoryOnce() {
  if (historyPatched || typeof history === 'undefined') return;
  historyPatched = true;
  // 幂等守卫：避免重复脚本或热重载二次包装
  if (history.__ldmaxPatched) return;
  history.__ldmaxPatched = true;

  for (const method of ['pushState', 'replaceState']) {
    const orig = history[method];
    if (typeof orig !== 'function') continue;
    history[method] = function patchedHistory(...args) {
      const res = orig.apply(this, args);
      queueMicrotask(notifyRouteChange);
      return res;
    };
  }
  window.addEventListener('popstate', () => notifyRouteChange());
}

export function onRouteChange(cb) {
  routeListeners.add(cb);
  return () => routeListeners.delete(cb);
}

export function onDomUpdate(cb) {
  domListeners.add(cb);
  return () => domListeners.delete(cb);
}

export function startLifecycle() {
  if (started) return;
  started = true;
  lastUrl = location.href;
  patchHistoryOnce();

  const attachObserver = () => {
    if (observer || !document.body) return;
    observer = new MutationObserver((mutations) => {
      // 忽略脚本自身注入节点引起的变更，避免死循环
      for (const m of mutations) {
        const target = m.target;
        if (
          target &&
          target.nodeType === 1 &&
          (target.id === 'ldmax-settings' ||
            target.id === 'ldmax-quick-block' ||
            target.id === 'ldmax-toast-host' ||
            target.closest?.('.ldmax-ignore-mutation'))
        ) {
          continue;
        }
        if (m.type === 'childList' && (m.addedNodes.length || m.removedNodes.length)) {
          scheduleDomUpdate();
          return;
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  };

  if (document.body) {
    attachObserver();
  } else {
    document.addEventListener('DOMContentLoaded', attachObserver, { once: true });
  }
}

export function onReady(cb) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', cb, { once: true });
  } else {
    cb();
  }
}
