// ==UserScript==
// @name         Linux.do Max
// @namespace    https://linux.do/linuxdo-max
// @version      2.2.2
// @description  Linux.do 一体化增强：整合 sb.sb/NodeSeek 极简双栏视觉主题、顶栏版块导航、Connect/Credit/CDK/排名账号卡、今日热门与最近浏览、看过变灰、悬停预览、折叠长回复、楼层号与只看楼主、屏蔽与备注、活跃度标签、自动滚屏阅读、Markdown 导出及 ReadBoost 已读加速。
// @author       linuxdo-max
// @license      GPL-3.0-only
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTQiIGZpbGw9IiMxODE4MWIiLz48Y2lyY2xlIGN4PSIzMiIgY3k9IjMyIiByPSIxOCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZkMDJmIiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNMjMgMzNoMThNMjMgMjZoMTJNMjMgNDBoMTAiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSIzLjYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==
// @updateURL    https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.meta.js
// @downloadURL  https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.user.js
// @match        https://linux.do/*
// @match        https://credit.linux.do/*
// @match        https://cdk.linux.do/*
// @connect      connect.linux.do
// @connect      credit.linux.do
// @connect      cdk.linux.do
// @connect      linux.do
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @run-at       document-start
// @noframes
// @compatible   chrome Latest
// @compatible   firefox Latest
// @compatible   edge Latest
// ==/UserScript==

(() => {
  // src/core/lifecycle.js
  var routeListeners = new Set;
  var domListeners = new Set;
  var started = false;
  var observer = null;
  var lastUrl = "";
  var historyPatched = false;
  var debounceTimer = 0;
  var rafId = 0;
  function parseTopicUrl(urlOrPath) {
    if (!urlOrPath || typeof urlOrPath !== "string")
      return null;
    let pathname = urlOrPath;
    try {
      if (/^https?:\/\//i.test(urlOrPath)) {
        pathname = new URL(urlOrPath).pathname;
      } else {
        pathname = urlOrPath.split("?")[0].split("#")[0];
      }
    } catch {
      pathname = urlOrPath.split("?")[0].split("#")[0];
    }
    let m = pathname.match(/^\/t\/(\d+)(?:\/(\d+))?(?:\/)?$/);
    if (m) {
      return {
        topicId: m[1],
        postNumber: m[2] ? Number(m[2]) : null
      };
    }
    m = pathname.match(/^\/t\/[^/]+\/(\d+)(?:\/(\d+))?(?:\/)?$/);
    if (m) {
      return {
        topicId: m[1],
        postNumber: m[2] ? Number(m[2]) : null
      };
    }
    return null;
  }
  function isTopicPage(pathname = location.pathname) {
    return Boolean(parseTopicUrl(pathname));
  }
  function isListPage(pathname = location.pathname) {
    if (isTopicPage(pathname))
      return false;
    if (pathname === "/" || pathname === "")
      return true;
    return /^\/(latest|new|unread|top|hot|categories|c\/|tag\/|tags\/|my\/|posted|bookmarks)/.test(pathname);
  }
  var cachedUsername = "";
  function extractPreloadedCurrentUser(preloadedRaw) {
    if (!preloadedRaw || typeof preloadedRaw !== "string")
      return null;
    try {
      const outer = JSON.parse(preloadedRaw);
      if (!outer || !outer.currentUser)
        return null;
      const cu = typeof outer.currentUser === "string" ? JSON.parse(outer.currentUser) : outer.currentUser;
      if (!cu || !cu.username)
        return null;
      return {
        username: String(cu.username).trim(),
        avatarTemplate: cu.avatar_template ? String(cu.avatar_template) : "",
        trustLevel: Number.isInteger(cu.trust_level) ? cu.trust_level : null
      };
    } catch {
      return null;
    }
  }
  function getPreloadedCurrentUser() {
    try {
      const node = document.getElementById("data-preloaded");
      const raw = node?.getAttribute("data-preloaded") || node?.dataset?.preloaded || "";
      return extractPreloadedCurrentUser(raw);
    } catch {
      return null;
    }
  }
  function setDetectedUsername(username) {
    const clean = String(username || "").trim().replace(/^@/, "");
    if (clean)
      cachedUsername = clean;
  }
  function getCurrentUsername() {
    if (cachedUsername)
      return cachedUsername;
    try {
      const preloaded = getPreloadedCurrentUser();
      if (preloaded?.username) {
        cachedUsername = preloaded.username;
        return cachedUsername;
      }
      const win = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const u = win?.Discourse?.User?.current?.() || win?.Discourse?.currentUser || win?.User?.current?.();
      if (u && u.username) {
        cachedUsername = String(u.username).trim();
        return cachedUsername;
      }
      const altImg = document.querySelector(".header-dropdown-toggle.current-user img[alt], #current-user img[alt], #toggle-current-user img[alt]");
      const alt = altImg?.getAttribute("alt")?.trim().replace(/^@/, "");
      if (alt) {
        cachedUsername = alt;
        return cachedUsername;
      }
      const titleImg = document.querySelector(".header-dropdown-toggle.current-user img[title], .current-user img[title], #current-user img[title]");
      const title = titleImg?.getAttribute("title")?.trim().replace(/^@/, "");
      if (title) {
        cachedUsername = title;
        return cachedUsername;
      }
      const link = document.querySelector('.header-dropdown-toggle.current-user a[href*="/u/"], a.current-user[href*="/u/"]');
      if (link) {
        const m = link.getAttribute("href")?.match(/\/u\/([^/?#]+)/);
        if (m) {
          cachedUsername = decodeURIComponent(m[1]).trim();
          return cachedUsername;
        }
      }
    } catch {}
    return "";
  }
  function notifyRouteChange() {
    const cur = location.href;
    if (cur === lastUrl)
      return;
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
    if (debounceTimer)
      clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = 0;
      if (typeof requestAnimationFrame === "function") {
        if (!rafId)
          rafId = requestAnimationFrame(flushDomUpdates);
      } else {
        flushDomUpdates();
      }
    }, 80);
  }
  function patchHistoryOnce() {
    if (historyPatched || typeof history === "undefined")
      return;
    historyPatched = true;
    if (history.__ldmaxPatched)
      return;
    history.__ldmaxPatched = true;
    for (const method of ["pushState", "replaceState"]) {
      const orig = history[method];
      if (typeof orig !== "function")
        continue;
      history[method] = function patchedHistory(...args) {
        const res = orig.apply(this, args);
        queueMicrotask(notifyRouteChange);
        return res;
      };
    }
    window.addEventListener("popstate", () => notifyRouteChange());
  }
  function onRouteChange(cb) {
    routeListeners.add(cb);
    return () => routeListeners.delete(cb);
  }
  function onDomUpdate(cb) {
    domListeners.add(cb);
    return () => domListeners.delete(cb);
  }
  function startLifecycle() {
    if (started)
      return;
    started = true;
    lastUrl = location.href;
    patchHistoryOnce();
    const attachObserver = () => {
      if (observer || !document.body)
        return;
      observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          const target = m.target;
          if (target && target.nodeType === 1 && (target.id === "ldmax-settings" || target.id === "ldmax-quick-block" || target.id === "ldmax-toast-host" || target.closest?.(".ldmax-ignore-mutation"))) {
            continue;
          }
          if (m.type === "childList" && (m.addedNodes.length || m.removedNodes.length)) {
            scheduleDomUpdate();
            return;
          }
        }
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    };
    if (document.body) {
      attachObserver();
    } else {
      document.addEventListener("DOMContentLoaded", attachObserver, { once: true });
    }
  }
  function onReady(cb) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", cb, { once: true });
    } else {
      cb();
    }
  }

  // src/core/storage.js
  var KEYS = {
    CONFIG: "ldmax:config",
    READ_POSTS: "ldmax:read_posts",
    RECENT_VISITS: "ldmax:recent_visits",
    USER_NOTES: "ldmax:user_notes",
    MY_REPLIES_PREFIX: "ldmax:my_replies:",
    CACHE_PREFIX: "ldmax:cache:",
    CACHE_INDEX: "ldmax:cache_index",
    LIKES_LOG: "ldmax:likes_log"
  };
  var READ_POSTS_LIMIT = 5000;
  var RECENT_VISITS_LIMIT = 10;
  var DEFAULT_CONFIG = {
    theme: {
      enabled: true,
      colorMode: "site",
      fontSize: "site",
      font: "sbsb",
      rounded: true,
      listLayout: "nodeseek",
      gridBg: false,
      hideWelcomeBanner: true,
      grayscale: false,
      topbarNav: true
    },
    sidebar: {
      hotEnabled: true,
      hotCount: 10,
      recentEnabled: true,
      compactNav: false,
      leftCategoryRail: false,
      accountCardEnabled: true,
      quickLinksEnabled: true,
      showCredit: true,
      showCdk: true,
      showConnect: true,
      showRanking: true
    },
    reading: {
      readPosts: true,
      myReplies: true,
      postPreview: true,
      collapseReplies: true,
      collapseHeight: 520,
      floorNumbers: true,
      opFilter: true,
      fullTimeTooltip: true,
      openInNewTab: false,
      autoScrollSpeed: 40
    },
    readBoost: {
      agreed: false,
      baseDelay: 2500,
      randomDelayRange: 800,
      minReqSize: 8,
      maxReqSize: 20,
      minReadTime: 800,
      maxReadTime: 3000,
      autoStart: false,
      startFromCurrent: false
    },
    people: {
      filterEnabled: true,
      filterMode: "hide",
      filterReplies: true,
      keywords: [],
      blockedUsers: [],
      userNotesEnabled: true,
      activityTagsEnabled: true,
      showTrustLevel: true
    },
    tools: {
      requestPace: "gentle"
    }
  };
  var memStore = new Map;
  function hasGM() {
    return typeof GM_getValue === "function" && typeof GM_setValue === "function";
  }
  function gmGet(key, fallback = undefined) {
    try {
      if (hasGM()) {
        const val = GM_getValue(key, fallback);
        return val === undefined ? fallback : val;
      }
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(key);
        if (raw === null)
          return fallback;
        return JSON.parse(raw);
      }
    } catch {}
    return memStore.has(key) ? memStore.get(key) : fallback;
  }
  function gmSet(key, value) {
    try {
      if (hasGM()) {
        GM_setValue(key, value);
        return;
      }
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(key, JSON.stringify(value));
        return;
      }
    } catch {}
    memStore.set(key, value);
  }
  function gmDelete(key) {
    try {
      if (typeof GM_deleteValue === "function") {
        GM_deleteValue(key);
        return;
      }
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(key);
        return;
      }
    } catch {}
    memStore.delete(key);
  }
  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }
  function deepMerge(base, patch) {
    const out = Array.isArray(base) ? [...base] : { ...base };
    if (!isPlainObject(patch))
      return out;
    for (const key of Object.keys(patch)) {
      const pv = patch[key];
      const bv = out[key];
      if (isPlainObject(bv) && isPlainObject(pv)) {
        out[key] = deepMerge(bv, pv);
      } else if (Array.isArray(pv)) {
        out[key] = pv.map((x) => typeof x === "string" ? x : x);
      } else if (pv !== undefined) {
        out[key] = pv;
      }
    }
    return out;
  }
  var cachedConfig = null;
  var configListeners = new Set;
  function normalizeConfig(raw) {
    const merged = deepMerge(DEFAULT_CONFIG, isPlainObject(raw) ? raw : {});
    if (!["site", "light", "dark", "system"].includes(merged.theme.colorMode)) {
      merged.theme.colorMode = "site";
    }
    if (!["site", "large", "xlarge"].includes(merged.theme.fontSize)) {
      merged.theme.fontSize = "site";
    }
    if (!["sbsb", "inter", "system"].includes(merged.theme.font)) {
      merged.theme.font = "sbsb";
    }
    if (!["nodeseek", "native"].includes(merged.theme.listLayout)) {
      merged.theme.listLayout = "nodeseek";
    }
    if (!["hide", "collapse"].includes(merged.people.filterMode)) {
      merged.people.filterMode = "hide";
    }
    if (!["standard", "gentle", "slow"].includes(merged.tools.requestPace)) {
      merged.tools.requestPace = "gentle";
    }
    merged.people.keywords = Array.isArray(merged.people.keywords) ? [...new Set(merged.people.keywords.map((s) => String(s).trim()).filter(Boolean))] : [];
    merged.people.blockedUsers = Array.isArray(merged.people.blockedUsers) ? [...new Set(merged.people.blockedUsers.map((s) => String(s).trim()).filter(Boolean))] : [];
    const hotCount = Number(merged.sidebar.hotCount);
    merged.sidebar.hotCount = [5, 10, 15, 20].includes(hotCount) ? hotCount : 10;
    const collapseH = Number(merged.reading.collapseHeight);
    merged.reading.collapseHeight = Number.isFinite(collapseH) ? Math.max(240, Math.min(2000, Math.round(collapseH))) : 520;
    const scrollSpeed = Number(merged.reading.autoScrollSpeed);
    merged.reading.autoScrollSpeed = Number.isFinite(scrollSpeed) ? Math.max(10, Math.min(240, Math.round(scrollSpeed))) : 40;
    const rb = merged.readBoost;
    const clampInt = (val, min, max, fallback) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
    };
    rb.agreed = Boolean(rb.agreed);
    rb.autoStart = Boolean(rb.autoStart);
    rb.startFromCurrent = Boolean(rb.startFromCurrent);
    rb.baseDelay = clampInt(rb.baseDelay, 500, 30000, 2500);
    rb.randomDelayRange = clampInt(rb.randomDelayRange, 0, 15000, 800);
    rb.minReqSize = clampInt(rb.minReqSize, 1, 50, 8);
    rb.maxReqSize = clampInt(rb.maxReqSize, rb.minReqSize, 80, Math.max(rb.minReqSize, 20));
    rb.minReadTime = clampInt(rb.minReadTime, 200, 30000, 800);
    rb.maxReadTime = clampInt(rb.maxReadTime, rb.minReadTime, 60000, Math.max(rb.minReadTime, 3000));
    return merged;
  }
  function getConfig() {
    if (!cachedConfig) {
      cachedConfig = normalizeConfig(gmGet(KEYS.CONFIG, {}));
    }
    return cachedConfig;
  }
  function updateConfig(patch) {
    const prev = getConfig();
    const next = normalizeConfig(deepMerge(prev, patch));
    cachedConfig = next;
    gmSet(KEYS.CONFIG, next);
    for (const fn of configListeners) {
      try {
        fn(next, prev);
      } catch {}
    }
    return next;
  }
  function resetConfig() {
    const prev = getConfig();
    const next = normalizeConfig(DEFAULT_CONFIG);
    cachedConfig = next;
    gmSet(KEYS.CONFIG, next);
    for (const fn of configListeners) {
      try {
        fn(next, prev);
      } catch {}
    }
    return next;
  }
  function subscribeConfig(fn) {
    configListeners.add(fn);
    return () => configListeners.delete(fn);
  }
  function addReadPostToList(list, topicId, limit = READ_POSTS_LIMIT) {
    const id = String(topicId);
    if (!id)
      return list;
    const next = Array.isArray(list) ? list.filter((x) => String(x) !== id) : [];
    next.push(id);
    if (next.length > limit) {
      return next.slice(next.length - limit);
    }
    return next;
  }
  function getReadPosts() {
    const arr = gmGet(KEYS.READ_POSTS, []);
    return Array.isArray(arr) ? arr.map(String) : [];
  }
  function markPostRead(topicId) {
    const id = String(topicId);
    if (!id)
      return getReadPosts();
    const current = getReadPosts();
    if (current.length > 0 && current[current.length - 1] === id)
      return current;
    const next = addReadPostToList(current, id, READ_POSTS_LIMIT);
    gmSet(KEYS.READ_POSTS, next);
    return next;
  }
  function clearReadPosts() {
    gmSet(KEYS.READ_POSTS, []);
  }
  function getRecentVisits() {
    const arr = gmGet(KEYS.RECENT_VISITS, []);
    return Array.isArray(arr) ? arr : [];
  }
  function pushRecentVisit(entry) {
    if (!entry || !entry.id || !entry.url)
      return getRecentVisits();
    const id = String(entry.id);
    const current = getRecentVisits().filter((x) => x && String(x.id) !== id);
    current.unshift({
      id,
      title: String(entry.title || `帖子 #${id}`).trim(),
      url: String(entry.url),
      ts: entry.ts || Date.now()
    });
    const next = current.slice(0, RECENT_VISITS_LIMIT);
    gmSet(KEYS.RECENT_VISITS, next);
    return next;
  }
  function clearRecentVisits() {
    gmSet(KEYS.RECENT_VISITS, []);
  }
  function getUserNotes() {
    const obj = gmGet(KEYS.USER_NOTES, {});
    return isPlainObject(obj) ? { ...obj } : {};
  }
  function getUserNote(username) {
    if (!username)
      return "";
    const notes = getUserNotes();
    return notes[String(username).toLowerCase()] || "";
  }
  function setUserNote(username, note) {
    if (!username)
      return getUserNotes();
    const key = String(username).toLowerCase();
    const notes = getUserNotes();
    const trimmed = String(note || "").trim();
    if (trimmed) {
      notes[key] = trimmed;
    } else {
      delete notes[key];
    }
    gmSet(KEYS.USER_NOTES, notes);
    return notes;
  }
  function getMyReplies(username) {
    if (!username)
      return {};
    const obj = gmGet(`${KEYS.MY_REPLIES_PREFIX}${String(username).toLowerCase()}`, {});
    return isPlainObject(obj) ? { ...obj } : {};
  }
  function saveMyReplies(username, map) {
    if (!username || !isPlainObject(map))
      return;
    gmSet(`${KEYS.MY_REPLIES_PREFIX}${String(username).toLowerCase()}`, map);
  }
  function getCache(key) {
    const entry = gmGet(`${KEYS.CACHE_PREFIX}${key}`, null);
    if (!entry || typeof entry !== "object")
      return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt)
      return null;
    return entry.value;
  }
  function setCache(key, value, ttlMs) {
    const fullKey = `${KEYS.CACHE_PREFIX}${key}`;
    gmSet(fullKey, {
      value,
      expiresAt: ttlMs ? Date.now() + ttlMs : 0
    });
    const idx = gmGet(KEYS.CACHE_INDEX, []);
    const list = Array.isArray(idx) ? idx : [];
    if (!list.includes(key)) {
      list.push(key);
      gmSet(KEYS.CACHE_INDEX, list);
    }
  }
  function clearAllCaches() {
    const idx = gmGet(KEYS.CACHE_INDEX, []);
    if (Array.isArray(idx)) {
      for (const key of idx) {
        gmDelete(`${KEYS.CACHE_PREFIX}${key}`);
      }
    }
    gmSet(KEYS.CACHE_INDEX, []);
  }
  function exportAllData() {
    return JSON.stringify({
      app: "linuxdo-max",
      version: "1.0.0",
      exportedAt: new Date().toISOString(),
      config: getConfig(),
      readPosts: getReadPosts(),
      recentVisits: getRecentVisits(),
      userNotes: getUserNotes()
    }, null, 2);
  }
  function importAllData(jsonStr) {
    if (typeof jsonStr !== "string" || !jsonStr.trim()) {
      return { ok: false, error: "导入内容为空" };
    }
    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (err) {
      return { ok: false, error: `JSON 解析失败：${err.message}` };
    }
    if (!isPlainObject(parsed)) {
      return { ok: false, error: "数据格式不正确，需要 JSON 对象" };
    }
    if (isPlainObject(parsed.config)) {
      const prev = getConfig();
      const next = normalizeConfig(parsed.config);
      cachedConfig = next;
      gmSet(KEYS.CONFIG, next);
      for (const fn of configListeners) {
        try {
          fn(next, prev);
        } catch {}
      }
    }
    if (Array.isArray(parsed.readPosts)) {
      const cleaned = parsed.readPosts.map(String).filter(Boolean).slice(-READ_POSTS_LIMIT);
      gmSet(KEYS.READ_POSTS, cleaned);
    }
    if (Array.isArray(parsed.recentVisits)) {
      const cleaned = parsed.recentVisits.filter((x) => x && x.id && x.url).slice(0, RECENT_VISITS_LIMIT);
      gmSet(KEYS.RECENT_VISITS, cleaned);
    }
    if (isPlainObject(parsed.userNotes)) {
      const cleaned = {};
      for (const [k, v] of Object.entries(parsed.userNotes)) {
        const note = String(v || "").trim();
        if (k && note)
          cleaned[k.toLowerCase()] = note;
      }
      gmSet(KEYS.USER_NOTES, cleaned);
    }
    return { ok: true };
  }

  // src/core/dom.js
  var ICONS = {
    settings: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l6 0"/></svg>',
    flame: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    panelRight: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>',
    download: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    note: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    award: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M8.5 12.5 7 21l5-2.5L17 21l-1.5-8.5"/></svg>',
    coins: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="12" r="6"/><path d="M15.5 6.8a6 6 0 0 1 0 10.4"/></svg>',
    gift: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/><path d="M12 8c-1.5-3-5-3-5-1s3.5 1 5 1zm0 0c1.5-3 5-3 5-1s-3.5 1-5 1z"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    rocket: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    filter: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
    user: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>',
    message: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    folder: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    fileText: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    users: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    checkSquare: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
  };
  function el(tag, props = null, children = null) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null || v === false)
          continue;
        if (k === "className" || k === "class") {
          node.className = v;
        } else if (k === "textContent") {
          node.textContent = v;
        } else if (k === "innerHTML") {
          node.innerHTML = v;
        } else if (k === "dataset" && typeof v === "object") {
          for (const [dk, dv] of Object.entries(v)) {
            if (dv !== undefined && dv !== null)
              node.dataset[dk] = String(dv);
          }
        } else if (k === "style" && typeof v === "object") {
          Object.assign(node.style, v);
        } else if (k.startsWith("on") && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, "");
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children !== null && children !== undefined) {
      const list = Array.isArray(children) ? children : [children];
      for (const child of list) {
        if (child === null || child === undefined || child === false)
          continue;
        node.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
      }
    }
    return node;
  }
  function formatChineseDateTime(input) {
    if (input === null || input === undefined || input === "")
      return "";
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime()))
      return "";
    const p = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
  }
  function formatRelativeTime(input) {
    const date = input instanceof Date ? input : new Date(input);
    const ts = date.getTime();
    if (Number.isNaN(ts))
      return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60)
      return "刚刚";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60)
      return `${diffMin} 分钟前`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24)
      return `${diffHour} 小时前`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30)
      return `${diffDay} 天前`;
    const diffMonth = Math.floor(diffDay / 30);
    if (diffMonth < 12)
      return `${diffMonth} 个月前`;
    return `${Math.floor(diffDay / 365)} 年前`;
  }
  function injectStyle(id, cssText) {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.textContent !== cssText)
        existing.textContent = cssText;
      return existing;
    }
    const style = document.createElement("style");
    style.id = id;
    style.textContent = cssText;
    const parent = document.head || document.documentElement;
    parent.appendChild(style);
    return style;
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } finally {
      ta.remove();
    }
  }
  var toastHost = null;
  function showToast(message, type = "info", duration = 2400) {
    if (!toastHost || !toastHost.isConnected) {
      toastHost = el("div", { id: "ldmax-toast-host", className: "ldmax-toast-host ldmax-ignore-mutation" });
      (document.body || document.documentElement).appendChild(toastHost);
    }
    const item = el("div", {
      className: `ldmax-toast ldmax-toast-${type}`,
      textContent: message
    });
    toastHost.appendChild(item);
    requestAnimationFrame(() => item.classList.add("is-open"));
    setTimeout(() => {
      item.classList.remove("is-open");
      setTimeout(() => item.remove(), 220);
    }, duration);
  }

  // src/core/request.js
  var PACE_PRESETS = {
    standard: { concurrency: 2, minIntervalMs: 350, label: "标准" },
    gentle: { concurrency: 1, minIntervalMs: 800, label: "稳妥" },
    slow: { concurrency: 1, minIntervalMs: 1500, label: "最慢" }
  };
  var COOLDOWN_STEPS_MS = [30000, 60000, 120000];
  function parseRetryAfter(headerValue) {
    if (!headerValue)
      return 0;
    const seconds = Number(headerValue);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.round(seconds * 1000);
    }
    const dateMs = Date.parse(headerValue);
    if (Number.isFinite(dateMs)) {
      return Math.max(0, dateMs - Date.now());
    }
    return 0;
  }
  function createRequestScheduler({
    getPace = () => getConfig().tools.requestPace,
    fetchImpl = (...args) => fetch(...args),
    now = () => Date.now(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  } = {}) {
    const queue = [];
    let active = 0;
    let lastStartAt = 0;
    let cooldownUntil = 0;
    let cooldownStrike = 0;
    let pumping = false;
    function currentPreset() {
      const key = getPace();
      return PACE_PRESETS[key] || PACE_PRESETS.gentle;
    }
    function triggerCooldown(retryAfterHeader) {
      const parsed = parseRetryAfter(retryAfterHeader);
      const fallback = COOLDOWN_STEPS_MS[Math.min(cooldownStrike, COOLDOWN_STEPS_MS.length - 1)];
      cooldownStrike = Math.min(cooldownStrike + 1, COOLDOWN_STEPS_MS.length - 1);
      const waitMs = parsed > 0 ? Math.max(parsed, 5000) : fallback;
      cooldownUntil = Math.max(cooldownUntil, now() + waitMs);
    }
    function resetCooldownStrike() {
      if (now() >= cooldownUntil) {
        cooldownStrike = 0;
      }
    }
    async function pump() {
      if (pumping)
        return;
      pumping = true;
      try {
        while (queue.length > 0) {
          const preset = currentPreset();
          if (active >= preset.concurrency)
            break;
          const item = queue.shift();
          if (now() < cooldownUntil && !item.ignoreCooldown) {
            item.reject(new Error("COOLDOWN"));
            continue;
          }
          const gap = preset.minIntervalMs - (now() - lastStartAt);
          if (gap > 0) {
            await sleep(gap);
          }
          if (now() < cooldownUntil && !item.ignoreCooldown) {
            item.reject(new Error("COOLDOWN"));
            continue;
          }
          active += 1;
          lastStartAt = now();
          Promise.resolve().then(() => item.task()).then(item.resolve, item.reject).finally(() => {
            active -= 1;
            pump();
          });
        }
      } finally {
        pumping = false;
      }
    }
    function enqueue(task, { priority = "normal", ignoreCooldown = false } = {}) {
      if (now() < cooldownUntil && !ignoreCooldown) {
        return Promise.reject(new Error("COOLDOWN"));
      }
      return new Promise((resolve, reject) => {
        const entry = { task, resolve, reject, ignoreCooldown };
        if (priority === "high") {
          queue.unshift(entry);
        } else {
          queue.push(entry);
        }
        pump();
      });
    }
    async function requestJson(path, { cacheKey, ttlMs = 0, priority = "normal", ignoreCooldown = false, signal } = {}) {
      if (cacheKey) {
        const cached = getCache(cacheKey);
        if (cached !== null && cached !== undefined)
          return cached;
      }
      return enqueue(async () => {
        const res = await fetchImpl(path, {
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
            "X-Requested-With": "XMLHttpRequest"
          },
          signal
        });
        const cfMitigated = res.headers?.get?.("cf-mitigated");
        if (res.status === 429 || res.status === 503 || cfMitigated === "challenge") {
          triggerCooldown(res.headers?.get?.("retry-after"));
          throw new Error(`RATE_LIMITED_${res.status}`);
        }
        if (!res.ok) {
          throw new Error(`HTTP_${res.status}`);
        }
        resetCooldownStrike();
        const data = await res.json();
        if (cacheKey && ttlMs > 0) {
          setCache(cacheKey, data, ttlMs);
        }
        return data;
      }, { priority, ignoreCooldown });
    }
    async function requestText(path, { priority = "high", ignoreCooldown = true } = {}) {
      return enqueue(async () => {
        const res = await fetchImpl(path, {
          credentials: "same-origin",
          headers: {
            "X-Requested-With": "XMLHttpRequest"
          }
        });
        if (res.status === 429 || res.status === 503) {
          triggerCooldown(res.headers?.get?.("retry-after"));
          throw new Error(`RATE_LIMITED_${res.status}`);
        }
        if (!res.ok)
          throw new Error(`HTTP_${res.status}`);
        resetCooldownStrike();
        return res.text();
      }, { priority, ignoreCooldown });
    }
    return {
      enqueue,
      requestJson,
      requestText,
      getCooldownUntil: () => cooldownUntil,
      getQueueLength: () => queue.length,
      getActiveCount: () => active,
      clearCooldown: () => {
        cooldownUntil = 0;
        cooldownStrike = 0;
      }
    };
  }
  var scheduler = createRequestScheduler();
  function fetchDiscourseJson(path, opts) {
    return scheduler.requestJson(path, opts);
  }
  function fetchDiscourseText(path, opts) {
    return scheduler.requestText(path, opts);
  }
  function looksLikeCfChallenge(status, headersText, bodyText) {
    if (/cf-mitigated:\s*challenge/i.test(headersText || ""))
      return true;
    if (typeof bodyText === "string" && /<title>\s*Just a moment\.\.\.\s*<\/title>|_cf_chl_opt/i.test(bodyText)) {
      return true;
    }
    return status === 503 && /cloudflare/i.test(bodyText || "");
  }
  function gmFetch(url, { headers = {}, timeout = 15000, responseType = "text", method = "GET", gmXhrImpl } = {}) {
    const xhrFn = gmXhrImpl || (typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null);
    if (!xhrFn) {
      return Promise.resolve({
        ok: false,
        status: 0,
        authRequired: true,
        error: "GM_xmlhttpRequest unavailable",
        data: null,
        text: ""
      });
    }
    return new Promise((resolve) => {
      try {
        xhrFn({
          method,
          url,
          anonymous: false,
          timeout,
          headers,
          onload(res) {
            const status = res?.status ?? 0;
            const text = typeof res?.responseText === "string" ? res.responseText : "";
            const rawHeaders = typeof res?.responseHeaders === "string" ? res.responseHeaders : "";
            if (status === 401 || status === 403 || looksLikeCfChallenge(status, rawHeaders, text)) {
              resolve({ ok: false, status, authRequired: true, error: "AUTH_OR_CHALLENGE", data: null, text: "" });
              return;
            }
            if (status < 200 || status >= 300) {
              resolve({ ok: false, status, authRequired: false, error: `HTTP_${status}`, data: null, text });
              return;
            }
            if (responseType === "json") {
              try {
                const data = JSON.parse(text);
                resolve({ ok: true, status, authRequired: false, data, text });
              } catch (err) {
                resolve({ ok: false, status, authRequired: false, error: `JSON_PARSE: ${err.message}`, data: null, text });
              }
              return;
            }
            resolve({ ok: true, status, authRequired: false, data: text, text });
          },
          onerror() {
            resolve({ ok: false, status: 0, authRequired: false, error: "NETWORK_ERROR", data: null, text: "" });
          },
          ontimeout() {
            resolve({ ok: false, status: 0, authRequired: false, error: "TIMEOUT", data: null, text: "" });
          }
        });
      } catch (err) {
        resolve({ ok: false, status: 0, authRequired: false, error: err?.message || "XHR_ERROR", data: null, text: "" });
      }
    });
  }

  // src/features/subsite-sync.js
  var SUBSITE_CACHE_TTL = 2 * 60 * 60 * 1000;
  function normalizeCreditPayload(raw) {
    const d = raw?.data ?? raw;
    if (!d || typeof d !== "object")
      return null;
    if (d.available_balance === undefined && d.community_balance === undefined && d.remain_quota === undefined) {
      return null;
    }
    return {
      balance: d.available_balance ?? "0",
      communityBalance: d.community_balance ?? "0",
      remainQuota: d.remain_quota ?? "0",
      totalReceive: d.total_receive ?? "0",
      totalPayment: d.total_payment ?? "0",
      authRequired: false
    };
  }
  function normalizeCdkPayload(raw) {
    const d = raw?.data ?? raw;
    if (!d || typeof d !== "object")
      return null;
    if (d.score === undefined && d.points === undefined)
      return null;
    return {
      score: d.score ?? d.points ?? 0,
      trustLevel: Number.isInteger(d.trust_level ?? d.trustLevel) ? d.trust_level ?? d.trustLevel : null,
      authRequired: false
    };
  }
  async function syncCurrentSubsite(hostname) {
    try {
      if (hostname === "credit.linux.do") {
        const res = await fetch("/api/v1/oauth/user-info", {
          credentials: "include",
          headers: { Accept: "application/json" }
        });
        if (!res.ok)
          return false;
        const json = await res.json();
        const payload = normalizeCreditPayload(json);
        if (!payload)
          return false;
        setCache("acct_credit", payload, SUBSITE_CACHE_TTL);
        return true;
      }
      if (hostname === "cdk.linux.do") {
        const res = await fetch("/api/v1/oauth/user-info", {
          credentials: "include",
          headers: { Accept: "application/json" }
        });
        if (!res.ok)
          return false;
        const json = await res.json();
        const payload = normalizeCdkPayload(json);
        if (!payload)
          return false;
        setCache("acct_cdk", payload, SUBSITE_CACHE_TTL);
        return true;
      }
    } catch {}
    return false;
  }
  function runSubsiteSync(hostname = location.hostname) {
    const run = async () => {
      const ok = await syncCurrentSubsite(hostname);
      if (!ok) {
        setTimeout(() => {
          syncCurrentSubsite(hostname);
        }, 3000);
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", run, { once: true });
    } else {
      run();
    }
  }

  // src/features/account-hub.js
  var LIKE_LIMITS = { 0: 50, 1: 50, 2: 75, 3: 100, 4: 150 };
  var DAY_MS = 86400000;
  var USER_TTL = 15 * 60 * 1000;
  var CONNECT_TTL = 20 * 60 * 1000;
  var CREDIT_TTL = SUBSITE_CACHE_TTL;
  var CDK_TTL = SUBSITE_CACHE_TTL;
  var RANK_TTL = 20 * 60 * 1000;
  var state = {
    username: "",
    avatarUrl: "",
    trustLevel: null,
    topicCount: 0,
    postCount: 0,
    connect: null,
    credit: null,
    creditDaily: null,
    cdk: null,
    rank: null,
    loading: false
  };
  var listeners = new Set;
  function emitChange() {
    for (const fn of listeners) {
      try {
        fn(state);
      } catch {}
    }
  }
  function onAccountUpdate(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }
  function stripTags(html) {
    return String(html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+/g, " ").trim();
  }
  function parseConnectProgressHtml(html) {
    const src = String(html || "");
    if (!src.trim())
      return null;
    const titleMatch = src.match(/<h[1-3][^>]*>([^<]*(?:信任级别|Trust Level|TL\s*\d)[^<]*)<\/h[1-3]>/i);
    const levelText = titleMatch ? stripTags(titleMatch[1]) : "升级进度";
    const requirements = [];
    for (const m of src.matchAll(/<div[^>]*class="[^"]*\btl3-ring\b[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?=<div[^>]*class="[^"]*\btl3-(?:ring|bar|quota|veto)|<\/div>)/gi)) {
      const chunk = m[1];
      const label = stripTags(chunk.match(/class="[^"]*tl3-ring-label[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
      const current = stripTags(chunk.match(/class="[^"]*tl3-ring-current[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
      const targetRaw = stripTags(chunk.match(/class="[^"]*tl3-ring-target[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
      const required = targetRaw.replace(/^[\s/]+/, "").trim();
      const isMet = /class="[^"]*tl3-ring-circle[^"]*\bmet\b[^"]*"/i.test(chunk);
      if (label && current) {
        requirements.push({ name: label, current, required, isMet });
      }
    }
    for (const m of src.matchAll(/<div[^>]*class="[^"]*\btl3-bar-item\b[^"]*"[^>]*>([\s\S]*?)(?=<div[^>]*class="[^"]*\btl3-(?:bar-item|quota-card|veto-item)|<\/section>|<\/div>\s*<\/div>)/gi)) {
      const chunk = m[1];
      const label = stripTags(chunk.match(/class="[^"]*tl3-bar-label[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
      const numsMatch = chunk.match(/class="([^"]*tl3-bar-nums[^"]*)"[^>]*>([\s\S]*?)<\//i);
      if (label && numsMatch) {
        const numsText = stripTags(numsMatch[2]);
        const parts = numsText.split("/").map((s) => s.trim());
        requirements.push({
          name: label,
          current: parts[0] || numsText,
          required: parts[1] || "",
          isMet: /\bmet\b/.test(numsMatch[1])
        });
      }
    }
    for (const m of src.matchAll(/<div[^>]*class="([^"]*\btl3-quota-card\b[^"]*)"[^>]*>([\s\S]*?)<\/div>/gi)) {
      const cls = m[1];
      const chunk = m[2];
      const label = stripTags(chunk.match(/class="[^"]*tl3-quota-label[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
      const numsText = stripTags(chunk.match(/class="[^"]*tl3-quota-nums[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
      if (label && numsText) {
        const parts = numsText.split("/").map((s) => s.trim());
        requirements.push({
          name: label,
          current: parts[0] || numsText,
          required: parts[1] || "",
          isMet: /\bmet\b/.test(cls)
        });
      }
    }
    if (requirements.length === 0) {
      for (const tr of src.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const rowHtml = tr[1];
        const cells = [...rowHtml.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/gi)];
        if (cells.length >= 3) {
          const name = stripTags(cells[0][2]);
          const current = stripTags(cells[1][2]);
          const required = stripTags(cells[2][2]);
          const isMet = /text-green|status-met|\bmet\b|✓|✅|达标/i.test(rowHtml) && !/text-red|status-unmet|未达标|✗|❌/i.test(rowHtml);
          if (name && current) {
            requirements.push({ name, current, required, isMet });
          }
        }
      }
    }
    if (requirements.length === 0)
      return null;
    const metCount = requirements.filter((r) => r.isMet).length;
    return {
      levelText,
      metCount,
      totalCount: requirements.length,
      requirements
    };
  }
  function computeLikeQuota(timestamps, trustLevel = 1, nowMs = Date.now()) {
    const cutoff = nowMs - DAY_MS;
    const valid = (Array.isArray(timestamps) ? timestamps : []).filter((ts) => typeof ts === "number" && ts >= cutoff && ts <= nowMs + 60000);
    const tl = Number.isInteger(trustLevel) ? Math.max(0, Math.min(4, trustLevel)) : 1;
    const limit = LIKE_LIMITS[tl] ?? 50;
    return {
      used: valid.length,
      limit,
      remaining: Math.max(0, limit - valid.length)
    };
  }
  function getLikesTimestamps() {
    const list = gmGet(KEYS.LIKES_LOG, []);
    return Array.isArray(list) ? list : [];
  }
  function recordLikeTimestamp() {
    const now = Date.now();
    const pruned = getLikesTimestamps().filter((ts) => typeof ts === "number" && now - ts < DAY_MS);
    pruned.push(now);
    gmSet(KEYS.LIKES_LOG, pruned.slice(-300));
    emitChange();
  }
  function loadCachedState() {
    const preloaded = getPreloadedCurrentUser();
    if (preloaded?.username) {
      state.username = preloaded.username;
      if (preloaded.avatarTemplate && !state.avatarUrl) {
        state.avatarUrl = formatAvatarUrl(preloaded.avatarTemplate, 96);
      }
      if (Number.isInteger(preloaded.trustLevel) && state.trustLevel === null) {
        state.trustLevel = preloaded.trustLevel;
      }
    }
    const user = getCurrentUsername();
    if (user)
      state.username = user;
    const uCache = user ? getCache(`acct_user:${user.toLowerCase()}`) : null;
    if (uCache) {
      state.avatarUrl = uCache.avatarUrl || "";
      state.trustLevel = uCache.trustLevel;
      state.topicCount = uCache.topicCount || 0;
      state.postCount = uCache.postCount || 0;
    }
    const cCache = getCache("acct_connect");
    if (cCache)
      state.connect = cCache;
    const crCache = getCache("acct_credit");
    if (crCache)
      state.credit = crCache;
    const cdkCache = getCache("acct_cdk");
    if (cdkCache)
      state.cdk = cdkCache;
    const rCache = getCache("acct_rank");
    if (rCache)
      state.rank = rCache;
  }
  function formatAvatarUrl(template, size = 96) {
    if (!template)
      return "";
    const url = template.replace("{size}", String(size));
    return /^https?:\/\//i.test(url) ? url : `https://linux.do${url.startsWith("/") ? "" : "/"}${url}`;
  }
  async function refreshAccountData(force = false) {
    const cfg = getConfig().sidebar;
    if (!cfg.accountCardEnabled)
      return;
    if (state.loading && !force)
      return;
    state.loading = true;
    let username = getCurrentUsername();
    if (!username) {
      try {
        const sess = await fetchDiscourseJson("/session/current.json", { priority: "high" });
        const cu = sess?.current_user;
        if (cu?.username) {
          username = String(cu.username).trim();
          setDetectedUsername(username);
          if (cu.avatar_template)
            state.avatarUrl = formatAvatarUrl(cu.avatar_template, 96);
          if (Number.isInteger(cu.trust_level))
            state.trustLevel = cu.trust_level;
        }
      } catch {}
    }
    state.username = username;
    if (!username) {
      state.loading = false;
      emitChange();
      return;
    }
    emitChange();
    const tasks = [];
    const uKey = `acct_user:${username.toLowerCase()}`;
    if (force || !getCache(uKey)) {
      tasks.push(fetchDiscourseJson(`/u/${encodeURIComponent(username)}.json`, { priority: "normal" }).then((data) => {
        const u = data?.user;
        if (!u)
          return;
        const payload = {
          avatarUrl: formatAvatarUrl(u.avatar_template, 96),
          trustLevel: Number.isInteger(u.trust_level) ? u.trust_level : null,
          topicCount: u.topic_count ?? 0,
          postCount: u.post_count ?? 0
        };
        state.avatarUrl = payload.avatarUrl;
        state.trustLevel = payload.trustLevel;
        state.topicCount = payload.topicCount;
        state.postCount = payload.postCount;
        setCache(uKey, payload, USER_TTL);
      }).catch(() => {}));
    }
    if (cfg.showConnect && (force || !getCache("acct_connect"))) {
      tasks.push(gmFetch("https://connect.linux.do/", {
        headers: { Accept: "text/html" },
        responseType: "text"
      }).then((res) => {
        if (res.authRequired) {
          state.connect = { authRequired: true };
          return;
        }
        if (res.ok) {
          const parsed = parseConnectProgressHtml(res.text);
          if (parsed) {
            state.connect = { ...parsed, authRequired: false };
            setCache("acct_connect", state.connect, CONNECT_TTL);
          }
        }
      }));
    }
    if (cfg.showCredit && (force || !getCache("acct_credit"))) {
      tasks.push(gmFetch("https://credit.linux.do/api/v1/oauth/user-info", {
        headers: {
          Accept: "application/json",
          Origin: "https://credit.linux.do",
          Referer: "https://credit.linux.do/home"
        },
        responseType: "json"
      }).then((res) => {
        if (res.authRequired) {
          state.credit = { authRequired: true };
          return;
        }
        const payload = res.ok ? normalizeCreditPayload(res.data) : null;
        if (payload) {
          state.credit = payload;
          setCache("acct_credit", payload, CREDIT_TTL);
        }
      }));
    }
    if (cfg.showCdk && (force || !getCache("acct_cdk"))) {
      tasks.push(gmFetch("https://cdk.linux.do/api/v1/oauth/user-info", {
        headers: {
          Accept: "application/json",
          Origin: "https://cdk.linux.do",
          Referer: "https://cdk.linux.do/dashboard"
        },
        responseType: "json"
      }).then((res) => {
        if (res.authRequired) {
          state.cdk = { authRequired: true };
          return;
        }
        const payload = res.ok ? normalizeCdkPayload(res.data) : null;
        if (payload) {
          state.cdk = payload;
          setCache("acct_cdk", payload, CDK_TTL);
        }
      }));
    }
    if (cfg.showRanking && (force || !getCache("acct_rank"))) {
      tasks.push(Promise.allSettled([
        fetchDiscourseJson("/leaderboard/1?period=all", { priority: "low" }),
        fetchDiscourseJson("/leaderboard/1?period=daily", { priority: "low" })
      ]).then(([allRes, dailyRes]) => {
        const allP = allRes.status === "fulfilled" ? allRes.value?.personal : null;
        const dailyP = dailyRes.status === "fulfilled" ? dailyRes.value?.personal : null;
        if (allP || dailyP) {
          state.rank = {
            allPos: allP?.position || allP?.user?.position || "-",
            allScore: allP?.user?.total_score || 0,
            dailyPos: dailyP?.position || dailyP?.user?.position || "-",
            dailyScore: dailyP?.user?.total_score || 0
          };
          setCache("acct_rank", state.rank, RANK_TTL);
        }
      }));
    }
    await Promise.allSettled(tasks);
    state.loading = false;
    emitChange();
  }
  function openConnectDetailModal() {
    const existing = document.getElementById("ldmax-connect-modal");
    if (existing)
      existing.remove();
    const c = state.connect;
    const close = () => backdrop.remove();
    const body = c && Array.isArray(c.requirements) && c.requirements.length > 0 ? el("div", { className: "ldmax-modal-list" }, c.requirements.map((r) => el("div", { className: "ldmax-req-row" }, [
      el("span", { textContent: r.name }),
      el("span", {
        className: `ldmax-req-badge ${r.isMet ? "is-met" : "is-unmet"}`,
        textContent: r.required ? `${r.current} / ${r.required}` : r.current
      })
    ]))) : el("p", {
      className: "ldmax-dock-empty",
      textContent: c?.authRequired ? "请先点击下方按钮前往 connect.linux.do 完成登录后再刷新。" : "暂无升级进度数据，请点击刷新或直接前往 Connect 查看。"
    });
    const backdrop = el("div", {
      id: "ldmax-connect-modal",
      className: "ldmax-modal-backdrop ldmax-ignore-mutation",
      onClick: (e) => {
        if (e.target === backdrop)
          close();
      }
    }, el("div", { className: "ldmax-modal ldmax-ignore-mutation" }, [
      el("div", { className: "ldmax-modal-head" }, [
        el("div", { className: "ldmax-modal-title", textContent: c?.levelText || "Connect 升级进度" }),
        el("button", { type: "button", className: "ldmax-icon-mini", innerHTML: ICONS.close, onClick: close })
      ]),
      body,
      el("div", { className: "ldmax-modal-actions" }, [
        el("a", {
          className: "ldmax-btn",
          href: "https://connect.linux.do/",
          target: "_blank",
          rel: "noopener noreferrer",
          textContent: "打开 Connect"
        }),
        el("button", {
          type: "button",
          className: "ldmax-btn ldmax-btn-primary",
          textContent: "刷新数据",
          onClick: async () => {
            await refreshAccountData(true);
            close();
            openConnectDetailModal();
          }
        })
      ])
    ]));
    document.body.appendChild(backdrop);
  }
  async function openCreditDetailModal() {
    const existing = document.getElementById("ldmax-credit-modal");
    if (existing)
      existing.remove();
    const cr = state.credit;
    const close = () => backdrop.remove();
    const dailyWrap = el("div", { className: "ldmax-modal-list", style: { marginTop: "10px" } }, [
      el("div", { className: "ldmax-dock-empty", textContent: cr?.authRequired ? "请先登录 credit.linux.do" : "正在拉取近 7 日明细…" })
    ]);
    const summary = cr && !cr.authRequired ? el("div", { className: "ldmax-modal-list" }, [
      el("div", { className: "ldmax-req-row" }, [
        el("span", { textContent: "可用 Credit" }),
        el("strong", { textContent: String(cr.balance) })
      ]),
      el("div", { className: "ldmax-req-row" }, [
        el("span", { textContent: "社区余额" }),
        el("strong", { textContent: String(cr.communityBalance) })
      ]),
      el("div", { className: "ldmax-req-row" }, [
        el("span", { textContent: "今日剩余额度" }),
        el("strong", { textContent: String(cr.remainQuota) })
      ]),
      el("div", { className: "ldmax-req-row" }, [
        el("span", { textContent: "累计收入 / 支出" }),
        el("span", { textContent: `${cr.totalReceive} / ${cr.totalPayment}` })
      ])
    ]) : null;
    const backdrop = el("div", {
      id: "ldmax-credit-modal",
      className: "ldmax-modal-backdrop ldmax-ignore-mutation",
      onClick: (e) => {
        if (e.target === backdrop)
          close();
      }
    }, el("div", { className: "ldmax-modal ldmax-ignore-mutation" }, [
      el("div", { className: "ldmax-modal-head" }, [
        el("div", { className: "ldmax-modal-title", textContent: "Credit 积分详情" }),
        el("button", { type: "button", className: "ldmax-icon-mini", innerHTML: ICONS.close, onClick: close })
      ]),
      summary,
      dailyWrap,
      el("div", { className: "ldmax-modal-actions" }, [
        el("a", {
          className: "ldmax-btn",
          href: "https://credit.linux.do/home",
          target: "_blank",
          rel: "noopener noreferrer",
          textContent: "打开 Credit"
        }),
        el("button", { type: "button", className: "ldmax-btn ldmax-btn-primary", textContent: "关闭", onClick: close })
      ])
    ]));
    document.body.appendChild(backdrop);
    if (cr && !cr.authRequired) {
      const res = await gmFetch("https://credit.linux.do/api/v1/dashboard/stats/daily?days=7", {
        headers: { Accept: "application/json", Referer: "https://credit.linux.do/home" },
        responseType: "json"
      });
      dailyWrap.innerHTML = "";
      const rows = Array.isArray(res.data?.data) ? res.data.data : [];
      if (rows.length === 0) {
        dailyWrap.appendChild(el("div", { className: "ldmax-dock-empty", textContent: "暂无近 7 日统计记录" }));
      } else {
        for (const row of rows.slice(-7).reverse()) {
          const label = row.date || row.day || "-";
          const inc = row.income ?? row.receive ?? 0;
          const exp = row.expense ?? row.payment ?? 0;
          dailyWrap.appendChild(el("div", { className: "ldmax-req-row" }, [
            el("span", { textContent: String(label) }),
            el("span", { textContent: `+${inc} / -${exp}` })
          ]));
        }
      }
    }
  }
  function getAccountSnapshot() {
    const likes = computeLikeQuota(getLikesTimestamps(), state.trustLevel ?? 1);
    return { ...state, likes };
  }
  function initAccountHub() {
    loadCachedState();
    document.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof Element))
        return;
      const likeBtn = target.closest('button.toggle-like, button.discourse-reactions-reaction-button, button[data-reaction="heart"]');
      if (likeBtn && !likeBtn.classList.contains("has-like")) {
        recordLikeTimestamp();
      }
    }, true);
    const syncOnReturn = () => {
      if (document.visibilityState && document.visibilityState !== "visible")
        return;
      if (!getConfig().sidebar.accountCardEnabled)
        return;
      const prevCreditOk = Boolean(state.credit && !state.credit.authRequired);
      const prevCdkOk = Boolean(state.cdk && !state.cdk.authRequired);
      const cachedCredit = getCache("acct_credit");
      const cachedCdk = getCache("acct_cdk");
      let changed = false;
      if (cachedCredit && !cachedCredit.authRequired) {
        state.credit = cachedCredit;
        changed = true;
      }
      if (cachedCdk && !cachedCdk.authRequired) {
        state.cdk = cachedCdk;
        changed = true;
      }
      if (changed)
        emitChange();
      if (!prevCreditOk && !cachedCredit || !prevCdkOk && !cachedCdk || state.credit?.authRequired || state.cdk?.authRequired) {
        refreshAccountData(false);
      }
    };
    document.addEventListener("visibilitychange", syncOnReturn);
    window.addEventListener("focus", syncOnReturn);
    if (getConfig().sidebar.accountCardEnabled) {
      setTimeout(() => refreshAccountData(false), 600);
    }
    return {
      refresh() {
        if (getConfig().sidebar.accountCardEnabled) {
          refreshAccountData(false);
        }
      },
      onRoute() {
        const user = getCurrentUsername();
        if (user && !state.username) {
          state.username = user;
          refreshAccountData(false);
        }
      },
      onDom() {
        if (!state.username && document.querySelector(".current-user, #toggle-current-user")) {
          const user = getCurrentUsername();
          if (user) {
            state.username = user;
            refreshAccountData(false);
          }
        }
      }
    };
  }

  // src/features/activity-tags.js
  var USER_CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
  var observedEls = new WeakSet;
  var pendingUsers = new Set;
  var io = null;
  function computeActivityBadge(userStats, nowMs = Date.now()) {
    if (!userStats || !userStats.created_at)
      return null;
    const createdMs = Date.parse(userStats.created_at);
    if (Number.isNaN(createdMs))
      return null;
    const days = Math.max(0, (nowMs - createdMs) / 86400000);
    const topics = Number(userStats.topic_count) || 0;
    const posts = Number(userStats.post_count) || 0;
    const total = topics + posts;
    if (days < 30) {
      return {
        key: "new",
        label: "新号",
        className: "ldmax-badge-new",
        title: `注册 ${Math.max(1, Math.floor(days))} 天 · 主题 ${topics} · 回复 ${posts}`
      };
    }
    const perDay = total / days;
    if (perDay < 0.1) {
      return {
        key: "quiet",
        label: "潜水",
        className: "ldmax-badge-quiet",
        title: `注册 ${Math.floor(days)} 天 · 日均 ${perDay.toFixed(2)} 条（主题 ${topics} / 回复 ${posts}）`
      };
    }
    if (perDay >= 25) {
      return {
        key: "grinder",
        label: "肝帝",
        className: "ldmax-badge-grinder",
        title: `注册 ${Math.floor(days)} 天 · 日均 ${perDay.toFixed(1)} 条（主题 ${topics} / 回复 ${posts}）`
      };
    }
    if (perDay >= 10) {
      return {
        key: "chatty",
        label: "话痨",
        className: "ldmax-badge-chatty",
        title: `注册 ${Math.floor(days)} 天 · 日均 ${perDay.toFixed(1)} 条（主题 ${topics} / 回复 ${posts}）`
      };
    }
    return null;
  }
  function renderBadgesOnPost(post, username, stats) {
    const cfg = getConfig().people;
    const namesEl = post.querySelector(".topic-meta-data .names");
    if (!namesEl)
      return;
    for (const old of namesEl.querySelectorAll(".ldmax-user-badge")) {
      old.remove();
    }
    if (!stats || !cfg.activityTagsEnabled && !cfg.showTrustLevel)
      return;
    if (cfg.showTrustLevel && Number.isInteger(stats.trust_level)) {
      namesEl.appendChild(el("span", {
        className: "ldmax-pill ldmax-badge-tl ldmax-user-badge ldmax-ignore-mutation",
        title: `@${username} 信任等级 TL${stats.trust_level}`,
        textContent: `TL${stats.trust_level}`
      }));
    }
    if (cfg.activityTagsEnabled) {
      const badge = computeActivityBadge(stats);
      if (badge) {
        namesEl.appendChild(el("span", {
          className: `ldmax-pill ldmax-user-badge ${badge.className} ldmax-ignore-mutation`,
          title: badge.title,
          textContent: badge.label
        }));
      }
    }
  }
  function extractPostUsername(post) {
    const a = post.querySelector(".names a[data-user-card], .names .username a");
    if (a?.getAttribute("data-user-card"))
      return a.getAttribute("data-user-card");
    return a?.textContent?.trim() || "";
  }
  function applyCachedForUser(username, stats) {
    const lower = username.toLowerCase();
    const posts = document.querySelectorAll(".topic-post");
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
    if (pendingUsers.has(lower))
      return;
    pendingUsers.add(lower);
    fetchDiscourseJson(`/u/${encodeURIComponent(username)}.json`, {
      priority: "low"
    }).then((data) => {
      const u = data?.user;
      if (!u)
        return;
      const stats = {
        created_at: u.created_at,
        trust_level: u.trust_level,
        topic_count: u.topic_count ?? 0,
        post_count: u.post_count ?? 0
      };
      setCache(cacheKey, stats, USER_CACHE_TTL);
      applyCachedForUser(username, stats);
    }).catch(() => {}).finally(() => {
      pendingUsers.delete(lower);
    });
  }
  function ensureObserver() {
    if (io || typeof IntersectionObserver === "undefined")
      return;
    io = new IntersectionObserver((entries) => {
      const cfg = getConfig().people;
      if (!cfg.activityTagsEnabled && !cfg.showTrustLevel)
        return;
      for (const entry of entries) {
        if (!entry.isIntersecting)
          continue;
        const post = entry.target;
        io.unobserve(post);
        const username = extractPostUsername(post);
        if (username)
          loadUserStats(username);
      }
    }, { rootMargin: "120px 0px" });
  }
  function scanPosts() {
    const cfg = getConfig().people;
    const posts = document.querySelectorAll(".topic-post");
    if (!cfg.activityTagsEnabled && !cfg.showTrustLevel) {
      for (const old of document.querySelectorAll(".ldmax-user-badge")) {
        old.remove();
      }
      return;
    }
    ensureObserver();
    for (const post of posts) {
      const username = extractPostUsername(post);
      if (!username)
        continue;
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
  function initActivityTags() {
    scanPosts();
    return {
      refresh: scanPosts,
      onRoute: scanPosts,
      onDom: scanPosts
    };
  }

  // src/features/reading-enhance.js
  var cachedOpByTopic = new Map;
  var opFetchInFlight = new Set;
  function getPostAuthor(post) {
    const a = post.querySelector(".names a[data-user-card], .names .username a");
    if (a?.getAttribute("data-user-card"))
      return a.getAttribute("data-user-card");
    return a?.textContent?.trim() || "";
  }
  function resolveOpUsername(topicId) {
    if (cachedOpByTopic.has(topicId))
      return cachedOpByTopic.get(topicId);
    const firstPost = document.querySelector('.topic-post[data-post-number="1"], .topic-post article[data-post-number="1"]');
    if (firstPost) {
      const container = firstPost.closest(".topic-post") || firstPost;
      const author = getPostAuthor(container);
      if (author) {
        cachedOpByTopic.set(topicId, author);
        return author;
      }
    }
    if (!opFetchInFlight.has(topicId)) {
      opFetchInFlight.add(topicId);
      fetchDiscourseJson(`/t/${topicId}.json`, { priority: "low" }).then((data) => {
        const op = data?.details?.created_by?.username || data?.post_stream?.posts?.[0]?.username || "";
        if (op) {
          cachedOpByTopic.set(topicId, op);
          applyTopicEnhancements();
        }
      }).catch(() => {}).finally(() => opFetchInFlight.delete(topicId));
    }
    return "";
  }
  function ensureTopicToolsBar() {
    const titleEl = document.querySelector("#topic-title .title-wrapper, #topic-title");
    if (!titleEl)
      return null;
    let bar = titleEl.querySelector(".ldmax-topic-tools");
    if (!bar) {
      bar = el("div", { className: "ldmax-topic-tools ldmax-ignore-mutation" });
      titleEl.appendChild(bar);
    }
    return bar;
  }
  function applyOpFilterButton(topicId, opUser) {
    const bar = ensureTopicToolsBar();
    if (!bar)
      return;
    const old = bar.querySelector(".ldmax-op-filter-btn");
    if (!getConfig().reading.opFilter || !opUser) {
      if (old)
        old.remove();
      return;
    }
    const params = new URLSearchParams(location.search);
    const curFilter = params.get("username_filters") || "";
    const isActive = curFilter.toLowerCase() === opUser.toLowerCase();
    const label = isActive ? `已只看楼主 (@${opUser})` : "只看楼主";
    if (old) {
      old.textContent = label;
      old.classList.toggle("is-active", isActive);
      return;
    }
    const btn = el("button", {
      type: "button",
      className: `ldmax-tool-btn ldmax-op-filter-btn${isActive ? " is-active" : ""}`,
      textContent: label,
      onClick: () => {
        const nextUrl = new URL(location.href);
        if (isActive) {
          nextUrl.searchParams.delete("username_filters");
        } else {
          nextUrl.searchParams.set("username_filters", opUser);
        }
        location.href = `/t/topic/${topicId}${nextUrl.search}`;
      }
    });
    bar.prepend(btn);
  }
  function applyFloorAndOpBadges(topicId, opUser) {
    const cfg = getConfig().reading;
    const opLower = opUser ? opUser.toLowerCase() : "";
    const posts = document.querySelectorAll(".topic-post");
    for (const post of posts) {
      const article = post.querySelector("article");
      const pn = Number(post.getAttribute("data-post-number") || article?.getAttribute("data-post-number"));
      const meta = post.querySelector(".topic-meta-data");
      const names = meta?.querySelector(".names");
      const oldFloor = meta?.querySelector(".ldmax-pill-floor");
      if (!cfg.floorNumbers || !pn) {
        if (oldFloor)
          oldFloor.remove();
      } else if (!oldFloor && meta) {
        const postInfo = meta.querySelector(".post-infos");
        const floorPill = el("span", {
          className: "ldmax-pill ldmax-pill-floor ldmax-ignore-mutation",
          title: `复制 #${pn} 楼链接`,
          textContent: `#${pn}`,
          onClick: (e) => {
            e.stopPropagation();
            const url = `${location.origin}/t/topic/${topicId}/${pn}`;
            copyText(url).then(() => showToast(`已复制 #${pn} 楼链接`, "success"));
          }
        });
        if (postInfo) {
          postInfo.prepend(floorPill);
        } else {
          meta.appendChild(floorPill);
        }
      }
      const oldOp = names?.querySelector(".ldmax-pill-op");
      const author = getPostAuthor(post);
      const isOp = Boolean(opLower && author && author.toLowerCase() === opLower);
      if (!cfg.opFilter || !isOp) {
        if (oldOp)
          oldOp.remove();
      } else if (!oldOp && names) {
        names.appendChild(el("span", {
          className: "ldmax-pill ldmax-pill-op ldmax-ignore-mutation",
          textContent: "楼主"
        }));
      }
    }
  }
  function applyFullTimeTooltips() {
    if (!getConfig().reading.fullTimeTooltip)
      return;
    const timeNodes = document.querySelectorAll("span.relative-date[data-time], td.activity[title], td.age[title]");
    for (const node of timeNodes) {
      if (node.dataset.ldmaxTimeDone === "1")
        continue;
      const rawTime = node.getAttribute("data-time");
      if (rawTime) {
        const ts = Number(rawTime);
        const formatted = formatChineseDateTime(Number.isFinite(ts) ? ts : rawTime);
        if (formatted) {
          node.setAttribute("title", formatted);
          node.dataset.ldmaxTimeDone = "1";
        }
      }
    }
  }
  function applyTopicEnhancements() {
    const parsed = parseTopicUrl(location.pathname);
    if (!parsed)
      return;
    const opUser = resolveOpUsername(parsed.topicId);
    applyFloorAndOpBadges(parsed.topicId, opUser);
    applyOpFilterButton(parsed.topicId, opUser);
  }
  function initReadingEnhance() {
    applyTopicEnhancements();
    applyFullTimeTooltips();
    document.addEventListener("click", (e) => {
      if (!getConfig().reading.openInNewTab)
        return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target;
      if (!(target instanceof Element))
        return;
      const link = target.closest("tr.topic-list-item .main-link a.title");
      if (!link)
        return;
      const href = link.getAttribute("href");
      if (!href)
        return;
      e.preventDefault();
      e.stopPropagation();
      window.open(href, "_blank", "noopener,noreferrer");
    }, true);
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
      }
    };
  }

  // src/features/auto-scroll.js
  var rafId2 = 0;
  var running = false;
  var lastFrame = 0;
  var indicatorEl = null;
  function removeIndicator() {
    if (indicatorEl) {
      indicatorEl.remove();
      indicatorEl = null;
    }
  }
  function updateTopicButton() {
    const btn = document.querySelector(".ldmax-autoscroll-btn");
    if (!btn)
      return;
    btn.classList.toggle("is-running", running);
    btn.innerHTML = running ? `${ICONS.stop}<span>停止滚屏</span>` : `${ICONS.play}<span>自动滚屏</span>`;
  }
  function stopAutoScroll(reason = "") {
    if (!running)
      return;
    running = false;
    if (rafId2) {
      cancelAnimationFrame(rafId2);
      rafId2 = 0;
    }
    removeIndicator();
    updateTopicButton();
    if (reason)
      showToast(reason, "info");
  }
  function step(ts) {
    if (!running)
      return;
    if (!lastFrame)
      lastFrame = ts;
    const dt = Math.min(0.1, (ts - lastFrame) / 1000);
    lastFrame = ts;
    const speed = getConfig().reading.autoScrollSpeed || 40;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (window.scrollY >= maxScroll - 2) {
      stopAutoScroll("已滚动至页面底部");
      return;
    }
    window.scrollBy(0, speed * dt);
    rafId2 = requestAnimationFrame(step);
  }
  function startAutoScroll() {
    if (!isTopicPage()) {
      showToast("请在帖子详情页使用自动滚屏阅读", "info");
      return;
    }
    if (running)
      return;
    running = true;
    lastFrame = 0;
    updateTopicButton();
    indicatorEl = el("button", {
      type: "button",
      className: "ldmax-autoscroll-pill ldmax-ignore-mutation",
      innerHTML: `${ICONS.stop}<span>自动滚屏中 · 点击停止</span>`,
      onClick: () => stopAutoScroll("已停止自动滚屏")
    });
    document.body.appendChild(indicatorEl);
    rafId2 = requestAnimationFrame(step);
  }
  function toggleAutoScroll() {
    if (running)
      stopAutoScroll("已停止自动滚屏");
    else
      startAutoScroll();
  }
  function mountTopicButton() {
    if (!isTopicPage())
      return;
    const bar = ensureTopicToolsBar();
    if (!bar || bar.querySelector(".ldmax-autoscroll-btn"))
      return;
    bar.appendChild(el("button", {
      type: "button",
      className: `ldmax-tool-btn ldmax-autoscroll-btn${running ? " is-running" : ""}`,
      innerHTML: running ? `${ICONS.stop}<span>停止滚屏</span>` : `${ICONS.play}<span>自动滚屏</span>`,
      onClick: toggleAutoScroll
    }));
  }
  function initAutoScroll() {
    mountTopicButton();
    window.addEventListener("wheel", (e) => {
      if (running && e.deltaY < -20) {
        stopAutoScroll("已检测到手动上滚，暂停自动阅读");
      }
    }, { passive: true });
    return {
      refresh: mountTopicButton,
      onRoute() {
        stopAutoScroll();
        mountTopicButton();
      },
      onDom: mountTopicButton
    };
  }

  // src/features/collapse-replies.js
  function applyCollapse() {
    const cfg = getConfig().reading;
    const enabled = cfg.collapseReplies;
    const maxHeight = cfg.collapseHeight || 520;
    const posts = document.querySelectorAll(".topic-post");
    for (const post of posts) {
      const article = post.querySelector("article");
      const pn = Number(post.getAttribute("data-post-number") || article?.getAttribute("data-post-number"));
      const cooked = post.querySelector(".cooked");
      const oldBar = post.querySelector(".ldmax-collapse-bar");
      if (!cooked || pn === 1 || !enabled) {
        if (cooked) {
          cooked.classList.remove("ldmax-collapsed");
          cooked.style.maxHeight = "";
        }
        if (oldBar)
          oldBar.remove();
        continue;
      }
      if (cooked.dataset.ldmaxExpanded === "1") {
        cooked.classList.remove("ldmax-collapsed");
        cooked.style.maxHeight = "";
        if (oldBar) {
          const btn = oldBar.querySelector("button");
          if (btn)
            btn.textContent = "收起回复";
        }
        continue;
      }
      const naturalHeight = cooked.scrollHeight;
      if (naturalHeight <= maxHeight + 80) {
        cooked.classList.remove("ldmax-collapsed");
        cooked.style.maxHeight = "";
        if (oldBar)
          oldBar.remove();
        continue;
      }
      cooked.classList.add("ldmax-collapsed");
      cooked.style.maxHeight = `${maxHeight}px`;
      if (!oldBar) {
        const btn = el("button", {
          type: "button",
          className: "ldmax-collapse-toggle",
          textContent: "展开全文",
          onClick: () => {
            const isExpanded = cooked.dataset.ldmaxExpanded === "1";
            if (isExpanded) {
              delete cooked.dataset.ldmaxExpanded;
              cooked.classList.add("ldmax-collapsed");
              cooked.style.maxHeight = `${maxHeight}px`;
              btn.textContent = "展开全文";
            } else {
              cooked.dataset.ldmaxExpanded = "1";
              cooked.classList.remove("ldmax-collapsed");
              cooked.style.maxHeight = "";
              btn.textContent = "收起回复";
            }
          }
        });
        const bar = el("div", { className: "ldmax-collapse-bar ldmax-ignore-mutation" }, btn);
        cooked.insertAdjacentElement("afterend", bar);
      }
    }
  }
  function initCollapseReplies() {
    applyCollapse();
    return {
      refresh: applyCollapse,
      onRoute: applyCollapse,
      onDom: applyCollapse
    };
  }

  // src/features/content-filter.js
  function parseKeywordRule(raw) {
    const s = String(raw || "").trim();
    if (!s)
      return null;
    if (s.startsWith("/") && s.length > 2) {
      const lastSlash = s.lastIndexOf("/");
      if (lastSlash > 0) {
        const pattern = s.slice(1, lastSlash);
        const flagsRaw = s.slice(lastSlash + 1);
        const flags = flagsRaw.replace(/[gy]/g, "") || "i";
        try {
          return {
            raw: s,
            type: "regex",
            regex: new RegExp(pattern, flags)
          };
        } catch {
          return { raw: s, type: "invalid", regex: null };
        }
      }
    }
    return {
      raw: s,
      type: "text",
      needle: s.toLowerCase()
    };
  }
  function matchContentFilter(text, username, config) {
    const people = config?.people;
    if (!people || !people.filterEnabled) {
      return { matched: false, reason: "" };
    }
    const cleanUser = String(username || "").trim().toLowerCase();
    if (cleanUser && Array.isArray(people.blockedUsers) && people.blockedUsers.length > 0) {
      for (const u of people.blockedUsers) {
        if (String(u).trim().toLowerCase() === cleanUser) {
          return { matched: true, reason: `已屏蔽用户 @${u}` };
        }
      }
    }
    const haystack = String(text || "");
    if (haystack && Array.isArray(people.keywords) && people.keywords.length > 0) {
      const lower = haystack.toLowerCase();
      for (const raw of people.keywords) {
        const rule = parseKeywordRule(raw);
        if (!rule || rule.type === "invalid")
          continue;
        if (rule.type === "regex" && rule.regex.test(haystack)) {
          return { matched: true, reason: `匹配规则 ${rule.raw}` };
        }
        if (rule.type === "text" && lower.includes(rule.needle)) {
          return { matched: true, reason: `匹配关键词「${rule.raw}」` };
        }
      }
    }
    return { matched: false, reason: "" };
  }
  function getRowAuthor(row) {
    const op = row.querySelector(".posters a:first-child[data-user-card], .posters a:first-child");
    if (op?.getAttribute("data-user-card"))
      return op.getAttribute("data-user-card");
    const href = op?.getAttribute("href") || "";
    const m = href.match(/\/u\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function getPostAuthor2(post) {
    const a = post.querySelector(".names a[data-user-card], .names .username a");
    if (a?.getAttribute("data-user-card"))
      return a.getAttribute("data-user-card");
    return a?.textContent?.trim() || "";
  }
  function clearFilterState(node) {
    node.classList.remove("ldmax-filtered-hide", "ldmax-filtered-collapse");
    const stub = node.querySelector(".ldmax-filter-stub");
    if (stub)
      stub.remove();
  }
  function applyFilterState(node, mode, reason, stubContainer) {
    if (node.dataset.ldmaxRevealed === "1") {
      clearFilterState(node);
      return;
    }
    node.classList.remove("ldmax-filtered-hide", "ldmax-filtered-collapse");
    if (mode === "hide") {
      node.classList.add("ldmax-filtered-hide");
      const stub = node.querySelector(".ldmax-filter-stub");
      if (stub)
        stub.remove();
      return;
    }
    node.classList.add("ldmax-filtered-collapse");
    let stub = node.querySelector(".ldmax-filter-stub");
    if (!stub && stubContainer) {
      stub = el("button", {
        type: "button",
        className: "ldmax-filter-stub ldmax-ignore-mutation",
        textContent: `${reason} · 点击展开`,
        onClick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          node.dataset.ldmaxRevealed = "1";
          clearFilterState(node);
        }
      });
      stubContainer.appendChild(stub);
    } else if (stub) {
      stub.textContent = `${reason} · 点击展开`;
    }
  }
  function applyFilterToPage() {
    const cfg = getConfig();
    const mode = cfg.people.filterMode || "hide";
    const rows = document.querySelectorAll("tr.topic-list-item");
    for (const row of rows) {
      const titleEl = row.querySelector(".main-link a.title, a.raw-topic-link");
      const titleText = titleEl?.textContent || "";
      const author = getRowAuthor(row);
      const res = matchContentFilter(titleText, author, cfg);
      if (res.matched) {
        applyFilterState(row, mode, res.reason, row.querySelector(".main-link"));
      } else {
        delete row.dataset.ldmaxRevealed;
        clearFilterState(row);
      }
    }
    const posts = document.querySelectorAll(".topic-post");
    for (const post of posts) {
      if (!cfg.people.filterReplies) {
        delete post.dataset.ldmaxRevealed;
        clearFilterState(post);
        continue;
      }
      const pn = Number(post.getAttribute("data-post-number") || post.querySelector("article")?.getAttribute("data-post-number"));
      if (pn === 1) {
        clearFilterState(post);
        continue;
      }
      const author = getPostAuthor2(post);
      const contentText = post.querySelector(".cooked")?.textContent || "";
      const res = matchContentFilter(contentText, author, cfg);
      if (res.matched) {
        applyFilterState(post, mode, res.reason, post.querySelector(".topic-meta-data"));
      } else {
        delete post.dataset.ldmaxRevealed;
        clearFilterState(post);
      }
    }
  }
  function initContentFilter() {
    applyFilterToPage();
    return {
      refresh: applyFilterToPage,
      onRoute: applyFilterToPage,
      onDom: applyFilterToPage
    };
  }

  // src/features/export-markdown.js
  function sanitizeFilename(name) {
    return String(name || "linuxdo-topic").replace(/[\\/:*?"<>|]+/g, "_").trim().slice(0, 60) || "linuxdo-topic";
  }
  function getTopicTitle() {
    const h1 = document.querySelector("#topic-title h1 a, #topic-title .fancy-title");
    return h1?.textContent?.trim() || document.title.replace(/\s*-\s*LINUX DO.*$/i, "").trim() || "未命名主题";
  }
  function cookedToMarkdown(cookedEl) {
    if (!cookedEl)
      return "";
    const clone = cookedEl.cloneNode(true);
    for (const noise of clone.querySelectorAll(".meta, .anchor, .ldmax-ignore-mutation")) {
      noise.remove();
    }
    const lines = [];
    const walk = (node) => {
      if (node.nodeType === 3)
        return node.nodeValue || "";
      if (node.nodeType !== 1)
        return "";
      const tag = node.tagName.toLowerCase();
      const inner = () => Array.from(node.childNodes).map(walk).join("");
      if (tag === "pre") {
        const code = node.querySelector("code");
        const lang = code?.className?.match(/lang(?:uage)?-([a-z0-9_+-]+)/i)?.[1] || "";
        return `
\`\`\`${lang}
${(code?.textContent || node.textContent || "").replace(/\n$/, "")}
\`\`\`

`;
      }
      if (tag === "code")
        return `\`${node.textContent || ""}\``;
      if (tag === "strong" || tag === "b")
        return `**${inner()}**`;
      if (tag === "em" || tag === "i")
        return `*${inner()}*`;
      if (tag === "a")
        return `[${inner() || node.getAttribute("href")}](${node.getAttribute("href") || ""})`;
      if (tag === "img")
        return `![${node.getAttribute("alt") || "image"}](${node.getAttribute("src") || ""})`;
      if (/^h[1-6]$/.test(tag))
        return `
${"#".repeat(Number(tag[1]))} ${inner().trim()}

`;
      if (tag === "blockquote") {
        return `
${inner().trim().split(`
`).map((l) => `> ${l}`).join(`
`)}

`;
      }
      if (tag === "li")
        return `- ${inner().trim()}
`;
      if (tag === "ul" || tag === "ol")
        return `
${inner()}
`;
      if (tag === "br")
        return `
`;
      if (tag === "p")
        return `${inner().trim()}

`;
      return inner();
    };
    lines.push(walk(clone));
    return lines.join("").replace(/\n{3,}/g, `

`).trim();
  }
  async function fetchOpMarkdown(topicId) {
    try {
      const raw = await fetchDiscourseText(`/raw/${topicId}/1`, { priority: "high", ignoreCooldown: true });
      if (raw && raw.trim())
        return raw.trim();
    } catch {}
    const firstCooked = document.querySelector('.topic-post[data-post-number="1"] .cooked, .topic-post article[data-post-number="1"] .cooked');
    return cookedToMarkdown(firstCooked);
  }
  function buildLoadedPostsMarkdown(topicId, title) {
    const parts = [
      `# ${title}`,
      "",
      `> 来源：${location.origin}/t/topic/${topicId}`,
      `> 导出时间：${formatChineseDateTime(new Date)}`,
      ""
    ];
    const posts = document.querySelectorAll(".topic-post");
    for (const post of posts) {
      const article = post.querySelector("article");
      const pn = post.getAttribute("data-post-number") || article?.getAttribute("data-post-number") || "?";
      const userEl = post.querySelector(".names a[data-user-card], .names .username a");
      const user = userEl?.getAttribute("data-user-card") || userEl?.textContent?.trim() || "unknown";
      const timeEl = post.querySelector(".post-date .relative-date");
      const time = timeEl?.getAttribute("title") || timeEl?.textContent?.trim() || "";
      const body = cookedToMarkdown(post.querySelector(".cooked"));
      parts.push(`---`, "", `## #${pn} · @${user}${time ? `（${time}）` : ""}`, "", body, "");
    }
    return parts.join(`
`);
  }
  function downloadMarkdown(filename, content) {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: `${sanitizeFilename(filename)}.md` });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function openExportModal(topicId) {
    const existing = document.getElementById("ldmax-export-modal");
    if (existing)
      existing.remove();
    const title = getTopicTitle();
    const close = () => backdrop.remove();
    const headerMd = `# ${title}

> 来源：${location.origin}/t/topic/${topicId}

`;
    const makeAction = (label, handler) => el("button", {
      type: "button",
      className: "ldmax-btn",
      textContent: label,
      onClick: async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          await handler();
          close();
        } catch (err) {
          showToast(`导出失败：${err.message || err}`, "error");
        } finally {
          btn.disabled = false;
        }
      }
    });
    const modal = el("div", { className: "ldmax-modal ldmax-ignore-mutation" }, [
      el("div", { className: "ldmax-modal-head" }, [
        el("div", { className: "ldmax-modal-title", textContent: "导出 Markdown" }),
        el("button", { type: "button", className: "ldmax-icon-mini", innerHTML: ICONS.close, onClick: close })
      ]),
      el("div", { className: "ldmax-modal-list" }, [
        makeAction("复制主帖 Markdown", async () => {
          const body = await fetchOpMarkdown(topicId);
          await copyText(`${headerMd}${body}`);
          showToast("已复制主帖 Markdown", "success");
        }),
        makeAction("下载主帖 .md 文件", async () => {
          const body = await fetchOpMarkdown(topicId);
          downloadMarkdown(title, `${headerMd}${body}
`);
          showToast("已下载主帖 .md", "success");
        }),
        makeAction("下载当前已加载楼层 .md", async () => {
          const md = buildLoadedPostsMarkdown(topicId, title);
          downloadMarkdown(`${title}-posts`, md);
          showToast("已导出当前已加载楼层", "success");
        })
      ])
    ]);
    const backdrop = el("div", {
      id: "ldmax-export-modal",
      className: "ldmax-modal-backdrop ldmax-ignore-mutation",
      onClick: (e) => {
        if (e.target === backdrop)
          close();
      }
    }, modal);
    document.body.appendChild(backdrop);
  }
  function mountExportButton() {
    const parsed = parseTopicUrl(location.pathname);
    if (!parsed)
      return;
    const bar = ensureTopicToolsBar();
    if (!bar || bar.querySelector(".ldmax-export-btn"))
      return;
    bar.appendChild(el("button", {
      type: "button",
      className: "ldmax-tool-btn ldmax-export-btn",
      innerHTML: `${ICONS.download}<span>导出 MD</span>`,
      onClick: () => openExportModal(parsed.topicId)
    }));
  }
  function initExportMarkdown() {
    mountExportButton();
    return {
      refresh: mountExportButton,
      onRoute: mountExportButton,
      onDom: mountExportButton
    };
  }

  // src/features/left-categories.js
  var CAT_CACHE_KEY = "site_categories";
  var CAT_CACHE_TTL = 6 * 60 * 60 * 1000;
  var RAIL_BREAKPOINT = 1180;
  var FALLBACK_CATEGORIES = [
    { id: 4, name: "开发调优", slug: "develop", color: "3AB54A", readRestricted: false, topicCount: 0 },
    { id: 98, name: "国产替代", slug: "domestic", color: "D9534F", readRestricted: false, topicCount: 0 },
    { id: 14, name: "资源荟萃", slug: "resource", color: "25A18E", readRestricted: false, topicCount: 0 },
    { id: 42, name: "文档共建", slug: "wiki", color: "708090", readRestricted: false, topicCount: 0 },
    { id: 10, name: "积分乐园", slug: "credit", color: "E6B422", readRestricted: true, topicCount: 0 },
    { id: 27, name: "非我莫属", slug: "job", color: "5C85D6", readRestricted: false, topicCount: 0 },
    { id: 32, name: "读书成诗", slug: "reading", color: "9ACD32", readRestricted: false, topicCount: 0 },
    { id: 46, name: "扬帆起航", slug: "startup", color: "F28500", readRestricted: true, topicCount: 0 },
    { id: 34, name: "前沿快讯", slug: "news", color: "8E6CC0", readRestricted: false, topicCount: 0 },
    { id: 92, name: "网络记忆", slug: "feeds", color: "E67E22", readRestricted: false, topicCount: 0 },
    { id: 36, name: "福利羊毛", slug: "welfare", color: "E86A4A", readRestricted: false, topicCount: 0 },
    { id: 11, name: "搞七捻三", slug: "gossip", color: "4CAF50", readRestricted: false, topicCount: 0 },
    { id: 2, name: "运营反馈", slug: "feedback", color: "7A869A", readRestricted: false, topicCount: 0 }
  ].map((c) => ({ ...c, href: `/c/${c.slug}/${c.id}` }));
  var CAT_ICONS = {
    all: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    code: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    sprout: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg>',
    doc: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    card: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    bag: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    rocket: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>',
    news: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M10 6h8M10 10h8M10 14h4"/></svg>',
    rss: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/></svg>',
    gift: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    tag: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
  };
  function pickIconSvg(cat) {
    const key = `${cat.name || ""} ${cat.slug || ""}`.toLowerCase();
    if (/开发|dev|code/.test(key))
      return CAT_ICONS.code;
    if (/国产|替代|domestic/.test(key))
      return CAT_ICONS.sprout;
    if (/资源|荟萃|resource/.test(key))
      return CAT_ICONS.share;
    if (/文档|共建|wiki|doc/.test(key))
      return CAT_ICONS.doc;
    if (/积分|乐园|credit/.test(key))
      return CAT_ICONS.card;
    if (/非我|招聘|job/.test(key))
      return CAT_ICONS.bag;
    if (/读书|成诗|reading|book/.test(key))
      return CAT_ICONS.book;
    if (/扬帆|起航|startup/.test(key))
      return CAT_ICONS.rocket;
    if (/前沿|快讯|news/.test(key))
      return CAT_ICONS.news;
    if (/网络|记忆|feeds|rss/.test(key))
      return CAT_ICONS.rss;
    if (/福利|羊毛|welfare/.test(key))
      return CAT_ICONS.gift;
    if (/搞七|捻三|gossip|水/.test(key))
      return CAT_ICONS.chat;
    if (/运营|反馈|feedback/.test(key))
      return CAT_ICONS.shield;
    return CAT_ICONS.tag;
  }
  function sanitizeHexColor(raw) {
    const s = String(raw || "").trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(s) || /^[0-9a-f]{6}$/i.test(s)) {
      return `#${s}`;
    }
    return "";
  }
  function normalizeCategories(rawCategories) {
    if (!Array.isArray(rawCategories) || rawCategories.length === 0)
      return [];
    return rawCategories.filter((c) => c && c.id && c.name && !c.parent_category_id).slice().sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0)).map((c) => {
      const slug = String(c.slug || "category").trim() || "category";
      const id = Number(c.id);
      return {
        id,
        name: String(c.name).trim(),
        slug,
        color: sanitizeHexColor(c.color),
        href: `/c/${encodeURIComponent(slug)}/${id}`,
        readRestricted: Boolean(c.read_restricted),
        topicCount: Number(c.topic_count) || 0
      };
    });
  }
  var railEl = null;
  var categories = FALLBACK_CATEGORIES;
  var bodyClassObserver = null;
  var fetching = false;
  function navigateSpa(href, event) {
    try {
      const win = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const urlMod = win.require?.("discourse/lib/url");
      const routeTo = urlMod?.default?.routeTo || urlMod?.routeTo;
      if (typeof routeTo === "function") {
        event.preventDefault();
        routeTo(href);
        return;
      }
    } catch {}
  }
  function isItemActive(cat, pathname) {
    if (!cat) {
      return pathname === "/" || pathname === "" || pathname.startsWith("/latest");
    }
    const idMatch = pathname.match(/^\/c\/(?:[^/]+\/)?(\d+)(?:\/|$)/);
    if (idMatch && Number(idMatch[1]) === cat.id)
      return true;
    if (cat.slug && pathname.startsWith(`/c/${cat.slug}/`))
      return true;
    return false;
  }
  function syncActiveState() {
    if (!railEl)
      return;
    const path = location.pathname;
    for (const a of railEl.querySelectorAll(".ldmax-left-rail-item")) {
      const idAttr = a.dataset.catId;
      if (idAttr === "all") {
        a.classList.toggle("is-active", isItemActive(null, path));
      } else {
        const cat = categories.find((c) => String(c.id) === idAttr);
        a.classList.toggle("is-active", isItemActive(cat, path));
      }
    }
  }
  function shouldShowRail() {
    if (!getConfig().sidebar.leftCategoryRail)
      return false;
    if (!isListPage(location.pathname))
      return false;
    if (window.innerWidth < RAIL_BREAKPOINT)
      return false;
    if (document.body?.classList.contains("has-sidebar-page"))
      return false;
    return true;
  }
  function renderRailItems() {
    if (!railEl)
      return;
    railEl.innerHTML = "";
    const allLink = el("a", {
      className: "ldmax-left-rail-item",
      href: "/latest",
      dataset: { catId: "all" },
      title: "全部最新话题",
      onClick: (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
          return;
        navigateSpa("/latest", e);
      }
    }, [
      el("span", { className: "ldmax-left-rail-icon", innerHTML: CAT_ICONS.all }),
      el("span", { className: "ldmax-left-rail-label", textContent: "全部" })
    ]);
    railEl.appendChild(allLink);
    for (const cat of categories) {
      const iconWrap = el("span", {
        className: "ldmax-left-rail-icon",
        innerHTML: pickIconSvg(cat)
      });
      if (cat.color)
        iconWrap.style.color = cat.color;
      const children = [
        iconWrap,
        el("span", { className: "ldmax-left-rail-label", textContent: cat.name })
      ];
      if (cat.readRestricted) {
        children.push(el("span", {
          className: "ldmax-left-rail-lock",
          title: "需权限访问",
          innerHTML: CAT_ICONS.lock
        }));
      }
      railEl.appendChild(el("a", {
        className: "ldmax-left-rail-item",
        href: cat.href,
        dataset: { catId: String(cat.id) },
        title: cat.topicCount > 0 ? `${cat.name}（${cat.topicCount}）` : cat.name,
        onClick: (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
            return;
          navigateSpa(cat.href, e);
        }
      }, children));
    }
    syncActiveState();
  }
  function ensureRailDom() {
    if (railEl && railEl.isConnected)
      return;
    if (!document.body)
      return;
    railEl = el("nav", {
      id: "ldmax-left-rail",
      className: "ldmax-left-rail ldmax-ignore-mutation",
      "aria-label": "类别导航"
    });
    document.body.appendChild(railEl);
    renderRailItems();
  }
  function syncRailVisibility() {
    ensureRailDom();
    const visible = shouldShowRail();
    document.documentElement.dataset.ldmaxLeftRail = visible ? "1" : "0";
    if (railEl) {
      railEl.style.display = visible ? "flex" : "none";
    }
    if (visible)
      syncActiveState();
  }
  function loadCategoriesFromSite() {
    const cached = getCache(CAT_CACHE_KEY);
    if (Array.isArray(cached) && cached.length > 0) {
      categories = cached;
      renderRailItems();
      return;
    }
    if (fetching)
      return;
    fetching = true;
    fetchDiscourseJson("/site.json", {
      priority: "low"
    }).then((data) => {
      const list = normalizeCategories(data?.categories);
      if (list.length > 0)
        return list;
      return fetchDiscourseJson("/categories.json?include_subcategories=false", {
        priority: "low"
      }).then((cData) => normalizeCategories(cData?.category_list?.categories));
    }).then((list) => {
      if (Array.isArray(list) && list.length > 0) {
        categories = list;
        setCache(CAT_CACHE_KEY, list, CAT_CACHE_TTL);
        renderRailItems();
      }
    }).catch(() => {}).finally(() => {
      fetching = false;
    });
  }
  function watchBodySidebarClass() {
    if (bodyClassObserver || !document.body || typeof MutationObserver === "undefined")
      return;
    bodyClassObserver = new MutationObserver(() => syncRailVisibility());
    bodyClassObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"]
    });
  }
  function initLeftCategories() {
    const cached = getCache(CAT_CACHE_KEY);
    if (Array.isArray(cached) && cached.length > 0) {
      categories = cached;
    }
    ensureRailDom();
    syncRailVisibility();
    watchBodySidebarClass();
    window.addEventListener("resize", syncRailVisibility);
    if (getConfig().sidebar.leftCategoryRail) {
      loadCategoriesFromSite();
    }
    return {
      refresh() {
        syncRailVisibility();
        if (getConfig().sidebar.leftCategoryRail && categories === FALLBACK_CATEGORIES) {
          loadCategoriesFromSite();
        }
      },
      onRoute() {
        syncRailVisibility();
        syncActiveState();
      }
    };
  }

  // src/features/list-enhance.js
  function getRowAuthor2(row) {
    const first = row.querySelector("td.posters a:first-child");
    if (!first)
      return "";
    const card = first.getAttribute("data-user-card");
    if (card)
      return card.trim();
    const img = first.querySelector("img");
    const title = img?.getAttribute("title") || img?.getAttribute("alt") || "";
    if (title)
      return title.split(/\s*[-–—]\s*/)[0].trim().replace(/^@/, "");
    const href = first.getAttribute("href") || "";
    const m = href.match(/\/u\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]).trim() : "";
  }
  function getRowCategory(row) {
    const link = row.querySelector(".link-bottom-line a.badge-category__wrapper, .link-bottom-line a.badge-wrapper");
    const nameEl = row.querySelector(".badge-category__name, .category-name");
    const name = nameEl?.textContent?.trim() || "";
    const href = link?.getAttribute("href") || "";
    return { name, href };
  }
  function getRowNumber(row, selector) {
    const td = row.querySelector(selector);
    if (!td)
      return "";
    const numEl = td.querySelector(".number, a");
    return (numEl?.textContent || td.textContent || "").trim();
  }
  function getRowTime(row) {
    const td = row.querySelector("td.activity, td.age");
    if (!td)
      return "";
    const rel = td.querySelector(".relative-date");
    return (rel?.textContent || td.textContent || "").trim();
  }
  function navigateSpa2(href, event) {
    try {
      const win = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const urlMod = win.require?.("discourse/lib/url");
      const routeTo = urlMod?.default?.routeTo || urlMod?.routeTo;
      if (typeof routeTo === "function") {
        event.preventDefault();
        routeTo(href);
      }
    } catch {}
  }
  function clearRowEnhancements(row) {
    for (const node of row.querySelectorAll(".ldmax-sb-meta, .ldmax-sb-cat-pill, .ldmax-sb-pin")) {
      node.remove();
    }
    delete row.dataset.ldmaxSbKey;
  }
  function enhanceRow(row) {
    const mainLink = row.querySelector("td.main-link");
    if (!mainLink)
      return;
    const author = getRowAuthor2(row);
    const time = getRowTime(row);
    const cat = getRowCategory(row);
    const views = getRowNumber(row, "td.views");
    const replies = getRowNumber(row, "td.posts, td.posts-map");
    const isPinned = Boolean(row.querySelector(".topic-status .d-icon-thumbtack, .pinned"));
    const key = `${author}|${time}|${cat.name}|${views}|${replies}|${isPinned ? 1 : 0}`;
    if (row.dataset.ldmaxSbKey === key)
      return;
    row.dataset.ldmaxSbKey = key;
    const topLine = mainLink.querySelector(".link-top-line");
    const oldPin = mainLink.querySelector(".ldmax-sb-pin");
    if (isPinned && topLine && !oldPin) {
      topLine.prepend(el("span", { className: "ldmax-sb-pin ldmax-ignore-mutation", textContent: "置顶" }));
    } else if (!isPinned && oldPin) {
      oldPin.remove();
    }
    let metaEl = mainLink.querySelector(".ldmax-sb-meta");
    if (!metaEl) {
      metaEl = el("div", { className: "ldmax-sb-meta ldmax-ignore-mutation" });
      mainLink.appendChild(metaEl);
    }
    metaEl.innerHTML = "";
    const pushMeta = (iconHtml, text) => {
      if (!text)
        return;
      metaEl.appendChild(el("span", { className: "ldmax-sb-meta-item" }, [
        iconHtml ? el("span", { className: "ldmax-sb-meta-ico", innerHTML: iconHtml }) : null,
        el("span", { textContent: text })
      ]));
    };
    pushMeta(ICONS.user, author);
    pushMeta("", time);
    pushMeta(ICONS.folder, cat.name);
    pushMeta(ICONS.eye, views);
    pushMeta(ICONS.message, replies);
    let pillEl = row.querySelector(".ldmax-sb-cat-pill");
    if (cat.name) {
      if (!pillEl) {
        pillEl = el("a", {
          className: "ldmax-sb-cat-pill ldmax-ignore-mutation",
          onClick: (e) => {
            e.stopPropagation();
            if (!cat.href || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
              return;
            navigateSpa2(cat.href, e);
          }
        });
        row.appendChild(pillEl);
      }
      pillEl.textContent = cat.name;
      if (cat.href)
        pillEl.setAttribute("href", cat.href);
      else
        pillEl.removeAttribute("href");
    } else if (pillEl) {
      pillEl.remove();
    }
  }
  function applyListEnhance() {
    const cfg = getConfig().theme;
    const active = cfg.enabled && cfg.listLayout === "nodeseek";
    const rows = document.querySelectorAll("tr.topic-list-item");
    for (const row of rows) {
      if (active)
        enhanceRow(row);
      else
        clearRowEnhancements(row);
    }
  }
  function initListEnhance() {
    applyListEnhance();
    return {
      refresh: applyListEnhance,
      onRoute: applyListEnhance,
      onDom: applyListEnhance
    };
  }

  // src/features/my-replies.js
  var REPLIES_CACHE_TTL = 15 * 60 * 1000;
  var activeUsername = "";
  var replyMap = {};
  var syncPromise = null;
  function loadLocal() {
    activeUsername = getCurrentUsername();
    replyMap = activeUsername ? getMyReplies(activeUsername) : {};
  }
  function syncRepliesFromServer(force = false) {
    if (!getConfig().reading.myReplies)
      return Promise.resolve();
    const username = getCurrentUsername();
    if (!username)
      return Promise.resolve();
    activeUsername = username;
    if (syncPromise && !force)
      return syncPromise;
    const cacheKey = `my_replies:${username.toLowerCase()}`;
    syncPromise = fetchDiscourseJson(`/user_actions.json?username=${encodeURIComponent(username)}&filter=5&limit=50`, { cacheKey: force ? undefined : cacheKey, ttlMs: REPLIES_CACHE_TTL, priority: "low" }).then((data) => {
      const actions = data?.user_actions;
      if (!Array.isArray(actions))
        return;
      const merged = { ...getMyReplies(username) };
      for (const act of actions) {
        if (!act || !act.topic_id)
          continue;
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
    }).catch(() => {}).finally(() => {
      syncPromise = null;
    });
    return syncPromise;
  }
  function recordLocalRepliesOnTopicPage() {
    if (!getConfig().reading.myReplies)
      return;
    const username = getCurrentUsername();
    if (!username)
      return;
    const parsed = parseTopicUrl(location.pathname);
    if (!parsed)
      return;
    const lower = username.toLowerCase();
    const posts = document.querySelectorAll(".topic-post");
    let changed = false;
    for (const post of posts) {
      const article = post.querySelector("article");
      const pn = Number(post.getAttribute("data-post-number") || article?.getAttribute("data-post-number"));
      if (!pn || pn < 2)
        continue;
      const authorEl = post.querySelector(".names a[data-user-card], .names .username a");
      const author = authorEl?.getAttribute("data-user-card") || authorEl?.textContent?.trim() || "";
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
    const rows = document.querySelectorAll("tr.topic-list-item");
    for (const row of rows) {
      const old = row.querySelector(".ldmax-pill-reply");
      if (!enabled) {
        if (old)
          old.remove();
        continue;
      }
      const link = row.querySelector(".main-link a.title[href], a.raw-topic-link[href]");
      if (!link)
        continue;
      const href = link.getAttribute("href") || "";
      const parsed = parseTopicUrl(href);
      const tid = row.getAttribute("data-topic-id") || parsed?.topicId;
      const rec = tid ? replyMap[String(tid)] : null;
      if (!rec) {
        if (old)
          old.remove();
        continue;
      }
      const floorHref = `/t/topic/${tid}/${rec.postNumber || 1}`;
      const label = `已回复 #${rec.postNumber || 1}`;
      if (old) {
        if (old.textContent !== label)
          old.textContent = label;
        continue;
      }
      const badge = el("a", {
        className: "ldmax-pill ldmax-pill-reply ldmax-ignore-mutation",
        href: floorHref,
        title: "跳转到我回复的楼层",
        textContent: label,
        onClick: (e) => e.stopPropagation()
      });
      const titleWrap = link.parentElement;
      if (titleWrap)
        titleWrap.appendChild(badge);
    }
  }
  function initMyReplies() {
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
        if (!activeUsername)
          loadLocal();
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
      }
    };
  }

  // src/features/post-preview.js
  var HOVER_DELAY_MS = 380;
  var CLOSE_DELAY_MS = 180;
  var previewCache = new Map;
  var hoverTimer = 0;
  var closeTimer = 0;
  var cardEl = null;
  var activeAnchor = null;
  var activeTopicId = "";
  function removeCard() {
    if (cardEl) {
      cardEl.remove();
      cardEl = null;
    }
    activeAnchor = null;
    activeTopicId = "";
  }
  function scheduleClose() {
    if (closeTimer)
      clearTimeout(closeTimer);
    closeTimer = setTimeout(removeCard, CLOSE_DELAY_MS);
  }
  function cancelClose() {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = 0;
    }
  }
  function extractSummaryAndThumbs(cookedHtml) {
    if (!cookedHtml)
      return { text: "（无正文摘要）", thumbs: [] };
    const tpl = document.createElement("template");
    tpl.innerHTML = cookedHtml;
    const root = tpl.content;
    const imgs = [];
    for (const img of root.querySelectorAll("img")) {
      const src = img.getAttribute("src") || "";
      if (!src || /emoji|avatar/i.test(src) || img.classList.contains("emoji"))
        continue;
      imgs.push(src);
      if (imgs.length >= 2)
        break;
    }
    const text = (root.textContent || "").replace(/\s+/g, " ").trim().slice(0, 260);
    return { text: text || "（纯图片或附件内容）", thumbs: imgs };
  }
  function positionCard(rect) {
    if (!cardEl)
      return;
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
    if (activeAnchor !== anchor)
      return;
    const rect = anchor.getBoundingClientRect();
    const firstPost = topicData?.post_stream?.posts?.[0];
    const { text, thumbs } = extractSummaryAndThumbs(firstPost?.cooked || "");
    const metaParts = [];
    if (firstPost?.username)
      metaParts.push(`@${firstPost.username}`);
    if (topicData?.created_at)
      metaParts.push(formatRelativeTime(topicData.created_at));
    if (typeof topicData?.posts_count === "number") {
      metaParts.push(`${Math.max(0, topicData.posts_count - 1)} 回复`);
    }
    if (typeof topicData?.like_count === "number") {
      metaParts.push(`${topicData.like_count} 赞`);
    }
    const thumbNodes = thumbs.length > 0 ? el("div", { className: "ldmax-preview-thumbs" }, thumbs.map((src) => el("img", { src, loading: "lazy", referrerpolicy: "no-referrer" }))) : null;
    if (cardEl)
      cardEl.remove();
    cardEl = el("div", {
      className: "ldmax-preview-card ldmax-ignore-mutation",
      onMouseenter: cancelClose,
      onMouseleave: scheduleClose
    }, [
      el("div", { className: "ldmax-preview-title", textContent: topicData?.title || anchor.textContent?.trim() }),
      el("div", { className: "ldmax-preview-meta", textContent: metaParts.join(" · ") }),
      el("div", { className: "ldmax-preview-body", textContent: text }),
      thumbNodes,
      el("div", { className: "ldmax-preview-foot" }, [
        el("a", {
          className: "ldmax-preview-open",
          href,
          target: "_blank",
          rel: "noopener noreferrer",
          textContent: "新标签打开"
        })
      ])
    ]);
    document.body.appendChild(cardEl);
    positionCard(rect);
    requestAnimationFrame(() => cardEl?.classList.add("is-open"));
  }
  function loadAndShow(topicId, href, anchor) {
    activeAnchor = anchor;
    activeTopicId = topicId;
    if (previewCache.has(topicId)) {
      renderCard(previewCache.get(topicId), href, anchor);
      return;
    }
    fetchDiscourseJson(`/t/${topicId}.json`, { priority: "high" }).then((data) => {
      if (!data)
        return;
      if (previewCache.size >= 40) {
        const firstKey = previewCache.keys().next().value;
        previewCache.delete(firstKey);
      }
      previewCache.set(topicId, data);
      if (activeTopicId === topicId && activeAnchor === anchor) {
        renderCard(data, href, anchor);
      }
    }).catch(() => {});
  }
  function initPostPreview() {
    const isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches;
    if (isCoarsePointer) {
      return { refresh() {}, onRoute: removeCard };
    }
    document.addEventListener("pointerover", (e) => {
      if (!getConfig().reading.postPreview)
        return;
      const target = e.target;
      if (!(target instanceof Element))
        return;
      const link = target.closest("tr.topic-list-item .main-link a.title, tr.topic-list-item a.raw-topic-link");
      if (!link)
        return;
      const href = link.getAttribute("href") || "";
      const parsed = parseTopicUrl(href);
      if (!parsed)
        return;
      cancelClose();
      if (hoverTimer)
        clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        hoverTimer = 0;
        loadAndShow(parsed.topicId, href, link);
      }, HOVER_DELAY_MS);
    });
    document.addEventListener("pointerout", (e) => {
      const target = e.target;
      if (!(target instanceof Element))
        return;
      const link = target.closest("tr.topic-list-item .main-link a.title, tr.topic-list-item a.raw-topic-link");
      if (!link)
        return;
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = 0;
      }
      scheduleClose();
    });
    return {
      refresh() {
        if (!getConfig().reading.postPreview)
          removeCard();
      },
      onRoute() {
        if (hoverTimer) {
          clearTimeout(hoverTimer);
          hoverTimer = 0;
        }
        removeCard();
      }
    };
  }

  // src/features/read-boost.js
  var isRunning = false;
  var shouldStop = false;
  var statusText = "ReadBoost";
  var initTimer = 0;
  function randInt(min, max) {
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
  }
  function buildTimingsPayload(topicId, startId, endId, minReadTime = 800, maxReadTime = 3000, rng = randInt) {
    const params = new URLSearchParams;
    let total = 0;
    const s = Number(startId);
    const e = Number(endId);
    for (let i = s;i <= e; i += 1) {
      const t = rng(minReadTime, maxReadTime);
      params.append(`timings[${i}]`, String(t));
      total += t;
    }
    const minTotal = minReadTime * (e - s + 1);
    const maxTotal = maxReadTime * (e - s + 1);
    const topicTime = Math.max(total, rng(Math.max(total, minTotal), Math.max(total, maxTotal)));
    params.append("topic_time", String(topicTime));
    params.append("topic_id", String(topicId));
    return params;
  }
  function updateTopicButton2() {
    const btn = document.querySelector(".ldmax-readboost-btn");
    if (!btn)
      return;
    btn.classList.toggle("is-running", isRunning);
    btn.innerHTML = `${ICONS.rocket}<span>${statusText}</span>`;
  }
  async function resolveTopicInfo() {
    const parsed = parseTopicUrl(location.pathname);
    if (!parsed)
      throw new Error("不在帖子页面");
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";
    if (!csrfToken)
      throw new Error("未获取到 CSRF Token，请刷新页面重试");
    let currentPosition = 1;
    let totalReplies = 0;
    const repliesEl = document.querySelector("div.timeline-replies, .timeline-replies");
    if (repliesEl && repliesEl.textContent.includes("/")) {
      const parts = repliesEl.textContent.trim().split("/").map((p) => parseInt(p.trim(), 10));
      if (Number.isFinite(parts[0]))
        currentPosition = parts[0];
      if (Number.isFinite(parts[1]))
        totalReplies = parts[1];
    }
    if (!totalReplies) {
      const data = await fetchDiscourseJson(`/t/${parsed.topicId}.json`, { priority: "high" });
      totalReplies = Number(data?.highest_post_number || data?.posts_count || 0);
    }
    if (!totalReplies)
      throw new Error("无法获取帖子总楼层数");
    return { topicId: parsed.topicId, currentPosition, totalReplies, csrfToken };
  }
  function ensureAgreed() {
    const cfg = getConfig().readBoost;
    if (cfg.agreed)
      return true;
    const ok = window.confirm(`【ReadBoost 风险提示】
` + `启用已读加速会向 linux.do 发送 /topics/timings 阅读时长记录，过度使用可能触发风控或限制。
` + "是否知晓风险并继续使用？");
    if (ok) {
      updateConfig({ readBoost: { agreed: true } });
      return true;
    }
    return false;
  }
  async function interruptibleSleep(ms) {
    let left = Math.max(0, ms);
    while (left > 0) {
      if (shouldStop)
        throw new Error("STOPPED");
      const step = Math.min(100, left);
      await new Promise((r) => setTimeout(r, step));
      left -= step;
    }
  }
  function stopReadBoost(toastMsg = "") {
    if (!isRunning)
      return;
    shouldStop = true;
    statusText = "正在停止…";
    updateTopicButton2();
    if (toastMsg)
      showToast(toastMsg, "info");
  }
  async function startReadBoost() {
    if (!isTopicPage()) {
      showToast("请在帖子详情页运行 ReadBoost", "info");
      return;
    }
    if (isRunning) {
      stopReadBoost("已停止 ReadBoost");
      return;
    }
    if (!ensureAgreed())
      return;
    let info;
    try {
      info = await resolveTopicInfo();
    } catch (err) {
      showToast(err.message || "初始化 ReadBoost 失败", "error");
      return;
    }
    const cfg = getConfig().readBoost;
    const startPosition = cfg.startFromCurrent ? Math.max(1, info.currentPosition) : 1;
    isRunning = true;
    shouldStop = false;
    statusText = "ReadBoost 0%";
    updateTopicButton2();
    try {
      for (let i = startPosition;i <= info.totalReplies; ) {
        if (shouldStop)
          break;
        const batchSize = randInt(cfg.minReqSize, cfg.maxReqSize);
        const startId = i;
        const endId = Math.min(i + batchSize - 1, info.totalReplies);
        const params = buildTimingsPayload(info.topicId, startId, endId, cfg.minReadTime, cfg.maxReadTime);
        let attempt = 0;
        while (true) {
          if (shouldStop)
            throw new Error("STOPPED");
          const res = await fetch(`${location.origin}/topics/timings`, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
              "X-CSRF-Token": info.csrfToken,
              "X-Requested-With": "XMLHttpRequest"
            },
            body: params,
            credentials: "include"
          });
          if (res.status === 429) {
            throw new Error("触发 429 限流，已自动中止 ReadBoost");
          }
          if (res.ok)
            break;
          attempt += 1;
          if (attempt >= 3)
            throw new Error(`请求失败 HTTP ${res.status}`);
          statusText = `重试 ${attempt}/3`;
          updateTopicButton2();
          await interruptibleSleep(2000);
        }
        const pct = Math.min(100, Math.round(endId / info.totalReplies * 100));
        statusText = `ReadBoost ${pct}%`;
        updateTopicButton2();
        i = endId + 1;
        if (i <= info.totalReplies) {
          await interruptibleSleep(cfg.baseDelay + randInt(0, cfg.randomDelayRange));
        }
      }
      if (!shouldStop) {
        statusText = "ReadBoost 完成";
        showToast(`已完成 #${info.topicId}（共 ${info.totalReplies} 楼）`, "success");
      } else {
        statusText = "ReadBoost";
      }
    } catch (err) {
      if (err.message === "STOPPED") {
        statusText = "ReadBoost";
      } else {
        statusText = "ReadBoost";
        showToast(err.message || "ReadBoost 执行出错", "error");
      }
    } finally {
      isRunning = false;
      shouldStop = false;
      updateTopicButton2();
    }
  }
  function mountTopicButton2() {
    if (!isTopicPage())
      return;
    const bar = ensureTopicToolsBar();
    if (!bar || bar.querySelector(".ldmax-readboost-btn"))
      return;
    bar.appendChild(el("button", {
      type: "button",
      className: `ldmax-tool-btn ldmax-readboost-btn${isRunning ? " is-running" : ""}`,
      title: "点击开始 / 停止 ReadBoost 已读加速（可在设置 → 工具中调整参数）",
      innerHTML: `${ICONS.rocket}<span>${statusText}</span>`,
      onClick: startReadBoost
    }));
  }
  function scheduleAutoStart() {
    if (initTimer) {
      clearTimeout(initTimer);
      initTimer = 0;
    }
    if (!isTopicPage())
      return;
    const cfg = getConfig().readBoost;
    if (cfg.autoStart && cfg.agreed && !isRunning) {
      initTimer = setTimeout(() => {
        initTimer = 0;
        startReadBoost();
      }, 1200);
    }
  }
  function initReadBoost() {
    mountTopicButton2();
    scheduleAutoStart();
    if (typeof GM_registerMenuCommand === "function") {
      GM_registerMenuCommand("\uD83D\uDE80 ReadBoost 开始 / 停止", () => startReadBoost());
    }
    return {
      refresh: mountTopicButton2,
      onRoute() {
        stopReadBoost();
        statusText = "ReadBoost";
        mountTopicButton2();
        scheduleAutoStart();
      },
      onDom: mountTopicButton2
    };
  }

  // src/features/read-posts.js
  var readSet = new Set;
  function reloadReadSet() {
    readSet = new Set(getReadPosts());
  }
  function recordCurrentIfVisible() {
    if (!getConfig().reading.readPosts)
      return;
    if (document.visibilityState !== "visible")
      return;
    const parsed = parseTopicUrl(location.pathname);
    if (!parsed)
      return;
    markPostRead(parsed.topicId);
    readSet.add(parsed.topicId);
  }
  function applyReadMarks() {
    const enabled = getConfig().reading.readPosts;
    const rows = document.querySelectorAll("tr.topic-list-item");
    for (const row of rows) {
      if (!enabled) {
        row.classList.remove("ldmax-read");
        continue;
      }
      let tid = row.getAttribute("data-topic-id");
      if (!tid) {
        const link = row.querySelector("a.title[href], a.raw-topic-link[href]");
        const parsed = link ? parseTopicUrl(link.getAttribute("href")) : null;
        tid = parsed?.topicId || "";
      }
      if (tid && readSet.has(String(tid))) {
        row.classList.add("ldmax-read");
      } else {
        row.classList.remove("ldmax-read");
      }
    }
  }
  function initReadPosts() {
    reloadReadSet();
    recordCurrentIfVisible();
    applyReadMarks();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        recordCurrentIfVisible();
      }
    });
    return {
      refresh() {
        reloadReadSet();
        recordCurrentIfVisible();
        applyReadMarks();
      },
      onRoute() {
        recordCurrentIfVisible();
        applyReadMarks();
      },
      onDom() {
        applyReadMarks();
      }
    };
  }

  // src/features/sidebar-dock.js
  var HOT_CACHE_KEY = "hot_daily";
  var HOT_CACHE_TTL = 10 * 60 * 1000;
  var DOCK_BREAKPOINT = 1080;
  var dockEl = null;
  var backdropEl = null;
  var accountCardEl = null;
  var hotCardEl = null;
  var recentCardEl = null;
  var hotListEl = null;
  var recentListEl = null;
  var drawerOpen = false;
  var loadingHot = false;
  var lastHotTopics = [];
  function shouldPinDock() {
    const cfg = getConfig().sidebar;
    if (!cfg.accountCardEnabled && !cfg.hotEnabled && !cfg.recentEnabled)
      return false;
    return isListPage(location.pathname) && window.innerWidth >= DOCK_BREAKPOINT;
  }
  function recordRecentTopic() {
    const parsed = parseTopicUrl(location.pathname);
    if (!parsed)
      return;
    const h1 = document.querySelector("#topic-title h1 a, #topic-title .fancy-title");
    const title = h1?.textContent?.trim() || document.title.replace(/\s*-\s*LINUX DO.*$/i, "").trim();
    if (!title)
      return;
    pushRecentVisit({
      id: parsed.topicId,
      title,
      url: `/t/topic/${parsed.topicId}`,
      ts: Date.now()
    });
  }
  function triggerNewTopic() {
    const createBtn = document.querySelector("#create-topic, button.create");
    if (createBtn) {
      createBtn.click();
      return;
    }
    location.href = "/new-topic";
  }
  function renderAccountCard() {
    if (!accountCardEl)
      return;
    const cfg = getConfig().sidebar;
    if (!cfg.accountCardEnabled) {
      accountCardEl.style.display = "none";
      return;
    }
    accountCardEl.style.display = "";
    accountCardEl.innerHTML = "";
    const snap = getAccountSnapshot();
    const displayName = snap.username || "未登录";
    const avatarNode = snap.avatarUrl ? el("img", { className: "ldmax-acct-avatar", src: snap.avatarUrl, alt: displayName }) : el("div", {
      className: "ldmax-acct-avatar-fallback",
      textContent: snap.username ? snap.username[0].toUpperCase() : "L"
    });
    const profileHref = snap.username ? `/u/${encodeURIComponent(snap.username)}` : "/login";
    const lvLabel = Number.isInteger(snap.trustLevel) ? `Lv.${snap.trustLevel}` : "未登录";
    const head = el("div", { className: "ldmax-acct-head" }, [
      avatarNode,
      el("div", { className: "ldmax-acct-info" }, [
        el("a", { className: "ldmax-acct-name", href: profileHref, textContent: displayName }),
        el("span", { className: "ldmax-acct-lv", textContent: lvLabel })
      ]),
      el("button", {
        type: "button",
        className: "ldmax-icon-mini",
        title: "刷新账号与生态数据",
        innerHTML: ICONS.refresh,
        onClick: () => refreshAccountData(true)
      })
    ]);
    const kpiItem = (label, value, muted, target) => {
      const isLink = typeof target === "string";
      const props = isLink ? {
        className: "ldmax-acct-kpi",
        href: target,
        target: target.startsWith("http") ? "_blank" : undefined,
        rel: target.startsWith("http") ? "noopener noreferrer" : undefined
      } : { className: "ldmax-acct-kpi", onClick: target };
      return el(isLink ? "a" : "div", props, [
        el("span", { className: "ldmax-acct-kpi-label", textContent: label }),
        el("span", {
          className: `ldmax-acct-kpi-val${muted ? " is-muted" : ""}`,
          textContent: String(value)
        })
      ]);
    };
    const creditVal = snap.credit?.authRequired ? "登录" : snap.credit?.balance !== undefined ? String(snap.credit.balance) : "--";
    const cdkVal = snap.cdk?.authRequired ? "登录" : snap.cdk?.score !== undefined ? String(snap.cdk.score) : "--";
    const connectVal = snap.connect?.authRequired ? "登录" : snap.connect?.totalCount ? `${snap.connect.metCount}/${snap.connect.totalCount}` : "--";
    const rankVal = snap.rank?.allPos && snap.rank.allPos !== "-" ? `#${snap.rank.allPos}` : "--";
    const creditNeedLogin = Boolean(snap.credit?.authRequired);
    const kpis = el("div", { className: "ldmax-acct-kpis" }, [
      kpiItem("Credit", creditVal, creditNeedLogin || snap.credit?.balance === undefined, creditNeedLogin ? "https://credit.linux.do/home" : openCreditDetailModal),
      kpiItem("CDK", cdkVal, Boolean(snap.cdk?.authRequired || snap.cdk?.score === undefined), "https://cdk.linux.do/dashboard"),
      kpiItem("升级", connectVal, Boolean(snap.connect?.authRequired || !snap.connect?.totalCount), openConnectDetailModal),
      kpiItem("排名", rankVal, rankVal === "--", "/leaderboard/1")
    ]);
    if (creditNeedLogin) {
      kpis.children[0].setAttribute("title", "点击打开 credit.linux.do，登录后切回本页自动同步");
    }
    if (snap.cdk?.authRequired) {
      kpis.children[1].setAttribute("title", "点击打开 cdk.linux.do，登录后切回本页自动同步");
    }
    const menuItem = (iconHtml, label, target) => {
      const isFn = typeof target === "function";
      const props = isFn ? { type: "button", className: "ldmax-acct-menu-item", onClick: target } : {
        className: "ldmax-acct-menu-item",
        href: target,
        target: target.startsWith("http") ? "_blank" : undefined,
        rel: target.startsWith("http") ? "noopener noreferrer" : undefined
      };
      return el(isFn ? "button" : "a", props, [
        el("span", { className: "ldmax-acct-menu-ico", innerHTML: iconHtml }),
        el("span", { textContent: label })
      ]);
    };
    const baseUser = snap.username ? `/u/${encodeURIComponent(snap.username)}` : "/login";
    const menu = el("div", { className: "ldmax-acct-menu" }, [
      menuItem(ICONS.user, "我的主页", baseUser),
      menuItem(ICONS.fileText, "我的主题", snap.username ? `${baseUser}/activity/topics` : "/login"),
      menuItem(ICONS.message, "我的回帖", snap.username ? `${baseUser}/activity/replies` : "/login"),
      menuItem(ICONS.bookmark, "我的收藏", snap.username ? `${baseUser}/activity/bookmarks` : "/login"),
      menuItem(ICONS.bell, "我的通知", snap.username ? `${baseUser}/notifications` : "/login"),
      menuItem(ICONS.heart, `今日点赞 ${snap.likes.used}/${snap.likes.limit}`, () => {}),
      menuItem(ICONS.checkSquare, "升级进度", openConnectDetailModal),
      menuItem(ICONS.sliders, "个人设置", snap.username ? `${baseUser}/preferences` : "/login")
    ]);
    accountCardEl.appendChild(head);
    accountCardEl.appendChild(kpis);
    accountCardEl.appendChild(menu);
    accountCardEl.appendChild(el("button", {
      type: "button",
      className: "ldmax-acct-cta",
      innerHTML: `${ICONS.plus}<span>发帖</span>`,
      onClick: triggerNewTopic
    }));
  }
  function renderHotList(topics = lastHotTopics) {
    if (!hotListEl)
      return;
    const cfg = getConfig();
    const limit = cfg.sidebar.hotCount || 10;
    hotListEl.innerHTML = "";
    const filtered = (topics || []).filter((t) => !matchContentFilter(t.title, "", cfg).matched).slice(0, limit);
    if (filtered.length === 0) {
      hotListEl.appendChild(el("li", {
        className: "ldmax-dock-empty",
        textContent: loadingHot ? "正在加载今日热门…" : "暂无可显示的热门帖子"
      }));
      return;
    }
    filtered.forEach((t, idx) => {
      const rank = idx + 1;
      const href = `/t/${t.slug || "topic"}/${t.id}`;
      const metric = typeof t.views === "number" && t.views > 0 ? t.views : Math.max(0, (t.posts_count || 1) - 1);
      hotListEl.appendChild(el("li", { className: "ldmax-dock-item" }, [
        el("a", { href, title: t.title }, [
          el("span", { className: `ldmax-dock-rank${rank <= 3 ? " is-top" : ""}`, textContent: String(rank) }),
          el("span", { className: "ldmax-dock-text", textContent: t.title }),
          el("span", { className: "ldmax-dock-meta", textContent: metric > 0 ? String(metric) : "" })
        ])
      ]));
    });
  }
  function renderRecentList() {
    if (!recentListEl)
      return;
    const list = getRecentVisits();
    recentListEl.innerHTML = "";
    if (list.length === 0) {
      recentListEl.appendChild(el("li", { className: "ldmax-dock-empty", textContent: "还没有浏览记录" }));
      return;
    }
    for (const item of list) {
      recentListEl.appendChild(el("li", { className: "ldmax-dock-item" }, [
        el("a", { href: item.url, title: item.title }, [
          el("span", { className: "ldmax-dock-text", textContent: item.title })
        ])
      ]));
    }
  }
  function loadHot(force = false) {
    if (!getConfig().sidebar.hotEnabled)
      return;
    if (!force) {
      const cached = getCache(HOT_CACHE_KEY);
      if (cached && Array.isArray(cached.topic_list?.topics)) {
        lastHotTopics = cached.topic_list.topics;
        renderHotList(lastHotTopics);
        return;
      }
    }
    if (loadingHot)
      return;
    loadingHot = true;
    renderHotList(lastHotTopics);
    fetchDiscourseJson("/top.json?period=daily", {
      cacheKey: force ? undefined : HOT_CACHE_KEY,
      ttlMs: HOT_CACHE_TTL,
      priority: "normal"
    }).then((data) => {
      const topics = data?.topic_list?.topics;
      if (Array.isArray(topics))
        lastHotTopics = topics;
    }).catch(() => {}).finally(() => {
      loadingHot = false;
      renderHotList(lastHotTopics);
    });
  }
  function ensureDockDom() {
    if (dockEl && dockEl.isConnected)
      return;
    accountCardEl = el("section", { className: "ldmax-dock-card" });
    hotListEl = el("ul", { className: "ldmax-dock-list" });
    recentListEl = el("ul", { className: "ldmax-dock-list" });
    hotCardEl = el("section", { className: "ldmax-dock-card" }, [
      el("div", { className: "ldmax-dock-head" }, [
        el("div", { className: "ldmax-dock-title", textContent: "今日热门" }),
        el("button", {
          type: "button",
          className: "ldmax-icon-mini",
          title: "刷新今日热门",
          innerHTML: ICONS.refresh,
          onClick: () => loadHot(true)
        })
      ]),
      hotListEl
    ]);
    recentCardEl = el("section", { className: "ldmax-dock-card" }, [
      el("div", { className: "ldmax-dock-head" }, [
        el("div", { className: "ldmax-dock-title", textContent: "最近浏览" }),
        el("button", {
          type: "button",
          className: "ldmax-dock-text-btn",
          textContent: "清空",
          onClick: () => {
            clearRecentVisits();
            renderRecentList();
          }
        })
      ]),
      recentListEl
    ]);
    dockEl = el("aside", { id: "ldmax-dock", className: "ldmax-dock ldmax-ignore-mutation" }, [
      accountCardEl,
      hotCardEl,
      recentCardEl
    ]);
    backdropEl = el("div", {
      className: "ldmax-dock-backdrop ldmax-ignore-mutation",
      onClick: () => toggleDockDrawer(false)
    });
    document.body.appendChild(backdropEl);
    document.body.appendChild(dockEl);
  }
  function syncDockLayout() {
    ensureDockDom();
    const cfg = getConfig().sidebar;
    const anyEnabled = cfg.accountCardEnabled || cfg.hotEnabled || cfg.recentEnabled;
    accountCardEl.style.display = cfg.accountCardEnabled ? "" : "none";
    hotCardEl.style.display = cfg.hotEnabled ? "" : "none";
    recentCardEl.style.display = cfg.recentEnabled ? "" : "none";
    if (!anyEnabled) {
      dockEl.style.display = "none";
      backdropEl.classList.remove("is-open");
      document.documentElement.dataset.ldmaxDockPinned = "0";
      return;
    }
    dockEl.style.display = "flex";
    const pinned = shouldPinDock();
    document.documentElement.dataset.ldmaxDockPinned = pinned ? "1" : "0";
    if (pinned) {
      dockEl.classList.remove("is-drawer", "is-open");
      backdropEl.classList.remove("is-open");
    } else {
      dockEl.classList.add("is-drawer");
      dockEl.classList.toggle("is-open", drawerOpen);
      backdropEl.classList.toggle("is-open", drawerOpen);
    }
  }
  function toggleDockDrawer(force) {
    drawerOpen = typeof force === "boolean" ? force : !drawerOpen;
    syncDockLayout();
    if (drawerOpen) {
      renderAccountCard();
      renderRecentList();
      if (getConfig().sidebar.hotEnabled && lastHotTopics.length === 0) {
        loadHot(false);
      }
    }
  }
  function initSidebarDock() {
    ensureDockDom();
    recordRecentTopic();
    renderAccountCard();
    renderRecentList();
    syncDockLayout();
    onAccountUpdate(() => renderAccountCard());
    if (getConfig().sidebar.hotEnabled && document.visibilityState === "visible") {
      loadHot(false);
    }
    window.addEventListener("resize", syncDockLayout);
    return {
      refresh() {
        syncDockLayout();
        renderAccountCard();
        renderHotList(lastHotTopics);
        renderRecentList();
        if (getConfig().sidebar.hotEnabled && lastHotTopics.length === 0) {
          loadHot(false);
        }
      },
      onRoute() {
        drawerOpen = false;
        syncDockLayout();
        setTimeout(() => {
          recordRecentTopic();
          renderRecentList();
        }, 260);
      },
      onDom() {
        const parsed = parseTopicUrl(location.pathname);
        if (parsed) {
          const list = getRecentVisits();
          if (!list.some((x) => x.id === parsed.topicId)) {
            recordRecentTopic();
            renderRecentList();
          }
        }
      }
    };
  }

  // src/styles/theme.js
  var THEME_CSS = `
/* ===== Linux.do Max v2.0: NodeSeek / sb.sb 设计令牌 ===== */
html[data-ldmax-theme="on"] {
  --ldmax-r: 12px;
  --ldmax-r-input: 8px;
  --ldmax-r-sm: 6px;
  --ldmax-r-pill: 9999px;
  --ldmax-font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  --ldmax-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "PingFang SC", "Microsoft YaHei", monospace;
  --ldmax-title-size: 16.5px;
  --ldmax-dock-w: 272px;
  --ldmax-layout-max: 1160px;
}

html[data-ldmax-theme="on"][data-ldmax-rounded="0"] {
  --ldmax-r: 4px;
  --ldmax-r-input: 4px;
  --ldmax-r-sm: 3px;
}

html[data-ldmax-theme="on"][data-ldmax-size="large"] {
  --ldmax-title-size: 18px;
}

html[data-ldmax-theme="on"][data-ldmax-size="xlarge"] {
  --ldmax-title-size: 20px;
}

html[data-ldmax-theme="on"][data-ldmax-font="inter"] {
  --ldmax-font-sans: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
}

html[data-ldmax-theme="on"][data-ldmax-font="system"] {
  --ldmax-font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
}

/* Light Mode Tokens (源自 NodeSeek Max sb.sb) */
html[data-ldmax-theme="on"]:not([data-ldmax-dark="1"]),
html:not([data-ldmax-dark="1"]) {
  --ldmax-bg: #f6f7f9;
  --ldmax-grid-line: rgb(28 28 30 / 0.045);
  --ldmax-panel: #ffffff;
  --ldmax-panel-alt: #fafbfc;
  --ldmax-panel-hover: #f2f4f7;
  --ldmax-line: #e2e4ea;
  --ldmax-line-soft: #eef0f4;
  --ldmax-line-strong: #c7cad5;
  --ldmax-text-strong: #1c1c1e;
  --ldmax-text: #1c1c1e;
  --ldmax-text-muted: #555a6a;
  --ldmax-text-subtle: #6b6f7e;
  --ldmax-text-disabled: #8e91a0;
  --ldmax-brand: #1c1c1e;
  --ldmax-brand-hover: #000000;
  --ldmax-brand-soft: #fff4c4;
  --ldmax-brand-border: #e8c547;
  --ldmax-mark: #ffd02f;
  --ldmax-mark-text: #1c1c1e;
  --ldmax-action: #1c1c1e;
  --ldmax-action-hover: #2c2c34;
  --ldmax-action-text: #ffffff;
  --ldmax-cta: #3b9f5b;
  --ldmax-cta-hover: #318a4d;
  --ldmax-cta-text: #ffffff;
  --ldmax-success: #007a4e;
  --ldmax-success-soft: #e4f6ee;
  --ldmax-danger: #cf2b2b;
  --ldmax-danger-soft: #fbd4d4;
  --ldmax-warning-soft: #fff4c4;
  --ldmax-warning-text: #746019;
  --ldmax-info-soft: #eef2ff;
  --ldmax-info-text: #33408f;
  --ldmax-backdrop: rgb(5 0 56 / 0.36);
  --ldmax-shadow-sm: 0 1px 3px rgb(16 24 40 / 0.045);
  --ldmax-shadow-md: 0 16px 48px -8px rgb(5 0 56 / 0.14);
}

/* Dark Mode Tokens (源自 NodeSeek Max sb.sb) */
html[data-ldmax-theme="on"][data-ldmax-dark="1"],
html[data-ldmax-dark="1"] {
  --ldmax-bg: #0d0e14;
  --ldmax-grid-line: rgb(255 255 255 / 0.035);
  --ldmax-panel: #14151c;
  --ldmax-panel-alt: #1a1b24;
  --ldmax-panel-hover: #20222c;
  --ldmax-line: #2a2c38;
  --ldmax-line-soft: #20222c;
  --ldmax-line-strong: #3a3d4c;
  --ldmax-text-strong: #f2f3f8;
  --ldmax-text: #e7e8ef;
  --ldmax-text-muted: #a8abbb;
  --ldmax-text-subtle: #8b8fa1;
  --ldmax-text-disabled: #6e7284;
  --ldmax-brand: #ffd02f;
  --ldmax-brand-hover: #ffd977;
  --ldmax-brand-soft: #2e2717;
  --ldmax-brand-border: #5c4b1a;
  --ldmax-mark: #ffd02f;
  --ldmax-mark-text: #1c1c1e;
  --ldmax-action: #eef0f6;
  --ldmax-action-hover: #ffffff;
  --ldmax-action-text: #14151c;
  --ldmax-cta: #2fce93;
  --ldmax-cta-hover: #46dba3;
  --ldmax-cta-text: #0d1a14;
  --ldmax-success: #2fce93;
  --ldmax-success-soft: #10291f;
  --ldmax-danger: #ff9999;
  --ldmax-danger-soft: #341a1a;
  --ldmax-warning-soft: #2e2717;
  --ldmax-warning-text: #ffd977;
  --ldmax-info-soft: #20233a;
  --ldmax-info-text: #b0b9ea;
  --ldmax-backdrop: rgb(3 2 12 / 0.66);
  --ldmax-shadow-sm: 0 1px 2px rgb(0 0 0 / 0.34);
  --ldmax-shadow-md: 0 16px 48px -8px rgb(0 0 0 / 0.62);
}

/* ===== 语义映射到 Discourse 原生变量 ===== */
html[data-ldmax-theme="on"] {
  color-scheme: light;
  --secondary: var(--ldmax-panel);
  --secondary-high: var(--ldmax-panel-hover);
  --secondary-medium: var(--ldmax-panel-alt);
  --secondary-low: var(--ldmax-line-soft);
  --secondary-very-high: var(--ldmax-panel-hover);
  --primary: var(--ldmax-text);
  --primary-very-high: var(--ldmax-text-strong);
  --primary-high: var(--ldmax-text-muted);
  --primary-medium: var(--ldmax-text-subtle);
  --primary-low-mid: var(--ldmax-line-strong);
  --primary-low: var(--ldmax-line);
  --primary-very-low: var(--ldmax-panel-alt);
  --header_background: var(--ldmax-panel);
  --header_primary: var(--ldmax-text);
  --tertiary: var(--ldmax-brand);
  --tertiary-hover: var(--ldmax-brand-hover);
  --tertiary-low: var(--ldmax-brand-soft);
  --tertiary-medium: var(--ldmax-brand-border);
  --highlight-low: var(--ldmax-brand-soft);
  --d-sidebar-background: var(--ldmax-panel);
  --d-sidebar-highlight-background: var(--ldmax-panel-hover);
  --d-sidebar-row-height: 2.15em;
  --d-border-radius: var(--ldmax-r);
  --d-button-border-radius: var(--ldmax-r-input);
  --d-nav-pill-border-radius: var(--ldmax-r-pill);
  --d-content-background: var(--ldmax-panel);
  --font-family: var(--ldmax-font-sans);
  --heading-font-family: var(--ldmax-font-sans);
  --d-font-family--monospace: var(--ldmax-font-mono);
}

html[data-ldmax-theme="on"][data-ldmax-dark="1"] {
  color-scheme: dark;
}

/* ===== 淡方格背景画布（复刻 NodeSeek 质感） ===== */
html[data-ldmax-theme="on"] body {
  background-color: var(--ldmax-bg) !important;
  color: var(--ldmax-text);
  font-family: var(--ldmax-font-sans);
  font-size: 16.5px;
  -webkit-font-smoothing: antialiased;
}

html[data-ldmax-theme="on"][data-ldmax-grid-bg="1"] body {
  background-image:
    linear-gradient(to right, var(--ldmax-grid-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--ldmax-grid-line) 1px, transparent 1px) !important;
  background-size: 28px 28px !important;
  background-position: -1px -1px !important;
}

/* ===== 黑白灰模式 ===== */
html[data-ldmax-grayscale="1"] #main-outlet-wrapper,
html[data-ldmax-grayscale="1"] .d-header {
  filter: grayscale(100%);
}

/* ===== 56px 极简顶栏 ===== */
html[data-ldmax-theme="on"] .d-header {
  height: 56px;
  background-color: var(--ldmax-panel) !important;
  border-bottom: 1px solid var(--ldmax-line);
  box-shadow: none !important;
}

html[data-ldmax-theme="on"] .d-header .wrap {
  height: 56px;
  max-width: var(--ldmax-layout-max);
  margin: 0 auto;
}

html[data-ldmax-theme="on"] .d-header .contents {
  display: flex !important;
  flex-wrap: nowrap !important;
  align-items: center !important;
  height: 56px;
}

html[data-ldmax-theme="on"] .d-header .home-logo-wrapper-outlet,
html[data-ldmax-theme="on"] .d-header .title {
  display: inline-flex !important;
  align-items: center !important;
  flex: 0 0 auto !important;
  margin: 0 !important;
}

html[data-ldmax-theme="on"] .d-header .title img,
html[data-ldmax-theme="on"] .d-header #site-logo {
  max-height: 32px !important;
  width: auto !important;
}

html[data-ldmax-theme="on"] .d-header .panel {
  flex: 0 0 auto !important;
  margin-left: auto !important;
}

html[data-ldmax-theme="on"] .d-header .icons .icon {
  border-radius: var(--ldmax-r-input);
  transition: background-color 140ms ease, color 140ms ease;
}

html[data-ldmax-theme="on"] .d-header .icons .icon:hover {
  background-color: var(--ldmax-panel-hover);
}

/* ===== 收起首页超大横幅与紧凑公告条 ===== */
html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] .custom-search-banner-wrap,
html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] .search-banner,
html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] #custom-homepage-banner,
html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] .above-main-container-outlet.search-banner {
  display: none !important;
}

html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] .global-notice,
html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] .alert.alert-info.global-notice,
html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] .custom-banner {
  padding: 6px 12px !important;
  margin: 0 0 8px !important;
  font-size: 13.5px !important;
  line-height: 1.4 !important;
  border-radius: var(--ldmax-r-input) !important;
  border: 1px solid var(--ldmax-brand-border) !important;
  background: var(--ldmax-brand-soft) !important;
  color: var(--ldmax-warning-text) !important;
}

html[data-ldmax-theme="on"][data-ldmax-hide-banner="1"] .global-notice p {
  margin: 0 !important;
}

/* ===== 左侧 Discourse 侧栏卡片化轻收 ===== */
html[data-ldmax-theme="on"] .sidebar-wrapper {
  background-color: transparent;
  border-right: none;
}

html[data-ldmax-theme="on"] .sidebar-container {
  margin: 12px 0 12px 12px;
  padding: 8px 6px;
  background: var(--ldmax-panel);
  border: 1px solid var(--ldmax-line);
  border-radius: var(--ldmax-r);
  box-shadow: var(--ldmax-shadow-sm);
}

html[data-ldmax-theme="on"] .sidebar-section-link-wrapper .sidebar-section-link {
  border-radius: var(--ldmax-r-input);
}

html[data-ldmax-theme="on"][data-ldmax-compact-nav="1"] .sidebar-section-wrapper:has(.sidebar-section-header-text) {
  margin-bottom: 0.35rem;
}

html[data-ldmax-theme="on"][data-ldmax-compact-nav="1"] .sidebar-section-link-wrapper .sidebar-section-link {
  padding-top: 0.25em;
  padding-bottom: 0.25em;
}

/* ===== 居中双栏布局（>=1080px 对齐 D:Downloadsimage.jpg，紧贴主白卡右缘） ===== */
@media (min-width: 1080px) {
  html[data-ldmax-dock-pinned="1"] #main-outlet-wrapper {
    max-width: var(--ldmax-layout-max, 1160px) !important;
    margin: 0 auto !important;
    padding-right: 288px !important;
    box-sizing: border-box !important;
  }

  html[data-ldmax-dock-pinned="1"] #main-outlet {
    max-width: 100% !important;
    padding-top: 16px !important;
  }

  html[data-ldmax-dock-pinned="1"] .ldmax-dock:not(.is-drawer) {
    right: max(16px, calc((100vw - var(--ldmax-layout-max, 1160px)) / 2)) !important;
  }

  /* 宽屏双栏时隐藏顶部冗余的发帖按钮（已收纳到右侧账号卡底部全宽 + 发帖） */
  html[data-ldmax-dock-pinned="1"] .list-controls #create-topic {
    display: none !important;
  }
}

/* ===== 三栏居中一体化布局（>=1180px 左类别栏 + 中间列表 + 右侧 Dock） ===== */
@media (min-width: 1180px) {
  html[data-ldmax-left-rail="1"] {
    --ldmax-layout-max-3col: 1300px;
  }

  html[data-ldmax-left-rail="1"] #main-outlet-wrapper {
    max-width: var(--ldmax-layout-max-3col, 1300px) !important;
    margin: 0 auto !important;
    padding-left: 148px !important;
    box-sizing: border-box !important;
  }

  html[data-ldmax-left-rail="1"][data-ldmax-dock-pinned="1"] #main-outlet-wrapper {
    padding-right: 294px !important;
  }

  html[data-ldmax-left-rail="1"] .ldmax-left-rail {
    left: max(14px, calc((100vw - var(--ldmax-layout-max-3col, 1300px)) / 2)) !important;
  }

  html[data-ldmax-left-rail="1"][data-ldmax-dock-pinned="1"] .ldmax-dock:not(.is-drawer) {
    right: max(14px, calc((100vw - var(--ldmax-layout-max-3col, 1300px)) / 2)) !important;
  }
}

/* ===== 一体式主白卡（顶部下划线 Tab + 无缝衔接列表） ===== */
html[data-ldmax-theme="on"] .list-controls {
  margin-bottom: 0 !important;
}

html[data-ldmax-theme="on"] .list-controls .navigation-container {
  background: var(--ldmax-panel);
  border: 1px solid var(--ldmax-line);
  border-bottom: 1px solid var(--ldmax-line-soft);
  border-radius: var(--ldmax-r) var(--ldmax-r) 0 0;
  padding: 4px 18px 0;
  box-shadow: none;
  align-items: center;
  margin-bottom: 0;
}

html[data-ldmax-theme="on"] .nav-pills {
  gap: 0;
  align-items: center;
  margin: 0;
}

html[data-ldmax-theme="on"] .nav-pills > li > a {
  border-radius: 0 !important;
  padding: 10px 2px 11px;
  margin-right: 18px;
  font-size: 15px;
  font-weight: 500;
  background: transparent !important;
  color: var(--ldmax-text-muted);
  border: none !important;
  border-bottom: 2px solid transparent !important;
  transition: color 140ms ease, border-color 140ms ease;
}

html[data-ldmax-theme="on"] .nav-pills > li > a:hover {
  background: transparent !important;
  color: var(--ldmax-text-strong);
}

html[data-ldmax-theme="on"] .nav-pills > li > a.active,
html[data-ldmax-theme="on"] .nav-pills > li > a[aria-current="page"] {
  background: transparent !important;
  color: var(--ldmax-text-strong) !important;
  font-weight: 600;
  border-bottom-color: var(--ldmax-text-strong) !important;
}

/* ===== 列表卡片容器（紧接顶部 Tab 下缘） ===== */
html[data-ldmax-theme="on"] .topic-list {
  background-color: var(--ldmax-panel);
  border: 1px solid var(--ldmax-line);
  border-top: none;
  border-radius: 0 0 var(--ldmax-r) var(--ldmax-r);
  border-collapse: separate;
  border-spacing: 0;
  overflow: hidden;
  box-shadow: none;
}

html[data-ldmax-theme="on"] .topic-list .topic-list-item {
  background-color: transparent;
  transition: background-color 120ms ease;
}

html[data-ldmax-theme="on"] .topic-list .topic-list-item:hover {
  background-color: var(--ldmax-panel-hover);
}

html[data-ldmax-theme="on"] .topic-list .main-link a.title {
  font-size: var(--ldmax-title-size);
  font-weight: 600;
  line-height: 1.42;
  color: var(--ldmax-text-strong);
  padding: 0;
}

html[data-ldmax-theme="on"] .topic-list .main-link a.title:visited {
  color: var(--ldmax-text-strong);
}

/* ===== sb.sb 列表行 layout（22px 小头像 + 标题 + 单行浅灰元信息 + 右侧版块胶囊） ===== */
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list {
  display: block;
  width: 100%;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list > thead.topic-list-header {
  display: none !important;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list > tbody.topic-list-body {
  display: block;
  width: 100%;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item {
  display: grid !important;
  grid-template-columns: 28px minmax(0, 1fr) auto;
  align-items: start;
  gap: 0 10px;
  padding: 13px 18px;
  border-bottom: 1px solid var(--ldmax-line-soft);
  box-sizing: border-box;
  width: 100%;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item:last-child {
  border-bottom: none;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td {
  border: none !important;
  padding: 0 !important;
  width: auto !important;
  min-width: 0;
}

/* 左侧 24x24 圆角方形小头像，顶部对齐标题 */
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.posters {
  grid-column: 1;
  grid-row: 1;
  display: flex !important;
  align-items: flex-start;
  justify-content: flex-start;
  padding-top: 2px !important;
  width: 26px !important;
  height: auto !important;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.posters > a:not(:first-child) {
  display: none !important;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.posters > a:first-child {
  display: block;
  width: 24px;
  height: 24px;
  margin: 0;
  float: none;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.posters > a:first-child img.avatar {
  width: 24px !important;
  height: 24px !important;
  border-radius: 6px !important;
  object-fit: cover;
}

/* 中间标题与单行元信息 */
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.main-link {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item .link-top-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

/* 隐藏原生杂乱底栏与数字列（统一融合进 .ldmax-sb-meta 与右侧版块胶囊） */
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item .link-bottom-line,
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.posts,
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.posts-map,
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.views,
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.activity,
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > td.age {
  display: none !important;
}

/* 右侧独立版块胶囊 */
html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > .ldmax-sb-cat-pill {
  grid-column: 3;
  grid-row: 1;
  align-self: center;
}

@media (max-width: 680px) {
  html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item {
    padding: 11px 12px;
  }
  html[data-ldmax-theme="on"][data-ldmax-list-layout="nodeseek"] table.topic-list tr.topic-list-item > .ldmax-sb-cat-pill {
    display: none;
  }
}

/* ===== Native 表格模式微调 ===== */
html[data-ldmax-theme="on"][data-ldmax-list-layout="native"] .topic-list .topic-list-header {
  background-color: var(--ldmax-panel-alt);
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="native"] .topic-list .topic-list-header .topic-list-data {
  border-bottom: 1px solid var(--ldmax-line);
  color: var(--ldmax-text-subtle);
  font-size: 12.5px;
  font-weight: 500;
  padding: 10px 12px;
}

html[data-ldmax-theme="on"][data-ldmax-list-layout="native"] .topic-list .topic-list-item .topic-list-data {
  border-bottom: 1px solid var(--ldmax-line-soft);
  padding: 11px 12px;
}

/* ===== 帖子详情页卡片化 ===== */
html[data-ldmax-theme="on"] #topic-title {
  background-color: var(--ldmax-panel);
  border: 1px solid var(--ldmax-line);
  border-radius: var(--ldmax-r);
  padding: 18px 22px;
  margin-bottom: 14px;
  box-shadow: var(--ldmax-shadow-sm);
}

html[data-ldmax-theme="on"] #topic-title h1 a {
  color: var(--ldmax-text-strong);
  font-weight: 600;
  line-height: 1.38;
}

html[data-ldmax-theme="on"] .topic-post > article.boxed {
  background-color: var(--ldmax-panel);
  border: 1px solid var(--ldmax-line);
  border-radius: var(--ldmax-r);
  margin-bottom: 12px;
  padding: 16px 20px;
  box-shadow: var(--ldmax-shadow-sm);
}

html[data-ldmax-theme="on"] .topic-post .topic-body,
html[data-ldmax-theme="on"] .topic-post .topic-avatar {
  border-top: none !important;
}

html[data-ldmax-theme="on"] .cooked {
  font-size: 16.5px;
  line-height: 1.72;
  color: var(--ldmax-text);
}

html[data-ldmax-theme="on"] .cooked pre > code {
  border-radius: var(--ldmax-r-input);
  border: 1px solid var(--ldmax-line);
  background-color: var(--ldmax-panel-alt);
  font-family: var(--ldmax-font-mono);
}

html[data-ldmax-theme="on"] .cooked blockquote {
  border-left: 3px solid var(--ldmax-line-strong);
  background-color: var(--ldmax-panel-alt);
  border-radius: 0 var(--ldmax-r-input) var(--ldmax-r-input) 0;
  padding: 10px 14px;
}

html[data-ldmax-theme="on"] .cooked code {
  border-radius: 5px;
  background-color: var(--ldmax-panel-alt);
  border: 1px solid var(--ldmax-line-soft);
}

html[data-ldmax-theme="on"] .btn-primary {
  background-color: var(--ldmax-action);
  color: var(--ldmax-action-text);
  border-radius: var(--ldmax-r-input);
}

html[data-ldmax-theme="on"] .btn-primary:hover {
  background-color: var(--ldmax-action-hover);
}

html[data-ldmax-theme="on"] .btn:not(.no-text):not(.btn-flat):not(.btn-transparent) {
  border-radius: var(--ldmax-r-input);
}
`;

  // src/styles/components.js
  var COMPONENTS_CSS = `
/* ===== 左侧悬浮类别导航栏（复刻 NodeSeek 图 2 风格） ===== */
.ldmax-left-rail {
  position: fixed;
  top: 70px;
  left: 14px;
  width: 132px;
  max-height: calc(100vh - 86px);
  overflow-y: auto;
  scrollbar-width: none;
  display: flex;
  flex-direction: column;
  background: var(--ldmax-panel, #ffffff);
  border: 1px solid var(--ldmax-line-soft, #eef0f4);
  border-radius: 14px;
  padding: 6px 0;
  box-shadow: 0 2px 12px rgb(16 24 40 / 0.06);
  z-index: 900;
}

.ldmax-left-rail::-webkit-scrollbar {
  display: none;
}

.ldmax-left-rail-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  font-size: 15px;
  line-height: 1.3;
  color: var(--ldmax-text-muted, #555a6a) !important;
  text-decoration: none !important;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.ldmax-left-rail-item:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  color: var(--ldmax-text-strong, #1c1c1e) !important;
}

.ldmax-left-rail-item.is-active {
  background: #eef7f2;
  color: #2f855a !important;
  font-weight: 600;
}

html[data-ldmax-dark="1"] .ldmax-left-rail-item.is-active {
  background: var(--ldmax-success-soft, #10291f);
  color: var(--ldmax-success, #2fce93) !important;
}

.ldmax-left-rail-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 15px;
  width: 15px;
  height: 15px;
  color: var(--ldmax-text-subtle, #6b6f7e);
}

.ldmax-left-rail-item.is-active .ldmax-left-rail-icon {
  color: currentColor !important;
}

.ldmax-left-rail-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ldmax-left-rail-lock {
  display: inline-flex;
  align-items: center;
  color: var(--ldmax-text-disabled, #8e91a0);
  flex: 0 0 auto;
}

/* ===== 顶栏横排版块导航（复刻 NodeSeek 顶栏） ===== */
.ldmax-topbar-nav {
  display: flex;
  align-items: center;
  height: 100%;
  gap: 2px;
  margin: 0 12px 0 18px;
  overflow: hidden;
  flex: 1 1 auto;
  min-width: 0;
}

.ldmax-topbar-link {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 0 10px;
  border-radius: 9999px;
  font-size: 15px;
  font-weight: 500;
  color: var(--ldmax-text-muted, var(--primary-high)) !important;
  text-decoration: none !important;
  white-space: nowrap;
  transition: background-color 140ms ease, color 140ms ease;
}

.ldmax-topbar-link:hover {
  background: var(--ldmax-panel-hover, var(--primary-very-low));
  color: var(--ldmax-text-strong, var(--primary)) !important;
}

.ldmax-topbar-link.is-active {
  background: var(--ldmax-panel-hover, var(--primary-low));
  color: var(--ldmax-text-strong, var(--primary)) !important;
  font-weight: 600;
}

.ldmax-topbar-accent {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  margin-left: 8px;
  border: none;
  border-radius: 7px;
  background: #ffd02f;
  color: #1c1c1e;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: filter 120ms ease;
}

.ldmax-topbar-accent:hover {
  filter: brightness(0.95);
}

/* ===== sb.sb 列表增强：置顶黄标 + 底部浅灰元信息 + 右侧版块胶囊 ===== */
.ldmax-sb-pin {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--ldmax-warning-soft, #fff4c4);
  color: var(--ldmax-warning-text, #8a6d1b);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  flex-shrink: 0;
}

.ldmax-sb-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 13px;
  line-height: 1.3;
  color: var(--ldmax-text-disabled, #8e91a0);
  font-variant-numeric: tabular-nums;
}

.ldmax-sb-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
}

.ldmax-sb-meta-ico {
  display: inline-flex;
  align-items: center;
  opacity: 0.78;
}

.ldmax-sb-cat-pill {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid var(--ldmax-line-soft, #eef0f3);
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text-muted, #555a6a) !important;
  font-size: 13px;
  font-weight: 500;
  text-decoration: none !important;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.ldmax-sb-cat-pill:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  border-color: var(--ldmax-line, #e0e2e8);
  color: var(--ldmax-text-strong, #1c1c1e) !important;
}

@media (max-width: 1024px) {
  .ldmax-topbar-nav {
    display: none;
  }
}

/* ===== 顶栏圆框细线条工具按钮（对齐 image.jpg） ===== */
.ldmax-header-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  margin: 0 3px;
  border: 1px solid var(--ldmax-line, #e2e4ea);
  border-radius: 9999px;
  background: var(--ldmax-panel, #ffffff);
  color: var(--ldmax-text-muted, #555a6a);
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
}

.ldmax-header-btn:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  border-color: var(--ldmax-line-strong, #c7cad5);
  color: var(--ldmax-text-strong, #1c1c1e);
}

@media (min-width: 1080px) {
  html[data-ldmax-dock-pinned="1"] .ldmax-dock-trigger {
    display: none !important;
  }
}

.ldmax-header-btn.is-active {
  background: var(--ldmax-brand-soft, #fff4c4);
  color: var(--ldmax-text-strong, #1c1c1e);
}

/* ===== 已看帖子变灰 ===== */
tr.topic-list-item.ldmax-read a.title,
html[data-ldmax-theme="on"] .topic-list tr.topic-list-item.ldmax-read .main-link a.title,
html[data-ldmax-theme="on"] .topic-list tr.topic-list-item.ldmax-read .main-link a.title:visited {
  color: var(--ldmax-text-disabled, var(--primary-medium)) !important;
}

tr.topic-list-item.ldmax-read a.title:hover,
html[data-ldmax-theme="on"] .topic-list tr.topic-list-item.ldmax-read .main-link a.title:hover {
  color: var(--ldmax-text-strong, var(--primary)) !important;
}

/* ===== 通用微胶囊徽章 ===== */
.ldmax-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 19px;
  padding: 0 7px;
  margin-left: 6px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  vertical-align: middle;
  white-space: nowrap;
  border: 1px solid var(--ldmax-line, #e2e4ea);
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text-muted, #555a6a);
  text-decoration: none !important;
}

.ldmax-pill-reply {
  background: var(--ldmax-success-soft, #e4f6ee);
  color: var(--ldmax-success, #007a4e);
  border-color: transparent;
  cursor: pointer;
}

.ldmax-pill-floor {
  cursor: pointer;
  margin-left: 4px;
  font-variant-numeric: tabular-nums;
}

.ldmax-pill-floor:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  color: var(--ldmax-text-strong, #1c1c1e);
}

.ldmax-pill-op {
  background: var(--ldmax-brand-soft, #fff4c4);
  color: var(--ldmax-warning-text, #746019);
  border-color: var(--ldmax-brand-border, #e8c547);
}

.ldmax-pill-note {
  background: var(--ldmax-info-soft, #eef2ff);
  color: var(--ldmax-info-text, #33408f);
  border-color: transparent;
  cursor: pointer;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ldmax-note-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-left: 4px;
  padding: 0;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--ldmax-text-disabled, #8e91a0);
  cursor: pointer;
  opacity: 0.35;
  vertical-align: middle;
  transition: opacity 140ms ease, background-color 140ms ease, color 140ms ease;
}

.topic-meta-data:hover .ldmax-note-btn,
.ldmax-note-btn:hover {
  opacity: 1;
  color: var(--ldmax-text-strong, #1c1c1e);
  background: var(--ldmax-panel-hover, #f2f4f7);
}

.ldmax-badge-tl {
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text-subtle, #6b6f7e);
  font-variant-numeric: tabular-nums;
}

.ldmax-badge-new {
  background: var(--ldmax-success-soft, #e4f6ee);
  color: var(--ldmax-success, #007a4e);
  border-color: transparent;
}

.ldmax-badge-quiet {
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text-disabled, #8e91a0);
}

.ldmax-badge-chatty {
  background: var(--ldmax-info-soft, #eef2ff);
  color: var(--ldmax-info-text, #33408f);
  border-color: transparent;
}

.ldmax-badge-grinder {
  background: var(--ldmax-warning-soft, #fff4c4);
  color: var(--ldmax-warning-text, #746019);
  border-color: var(--ldmax-brand-border, #e8c547);
}

/* ===== 帖子标题区工具按钮 ===== */
.ldmax-topic-tools {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}

.ldmax-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border-radius: 9999px;
  border: 1px solid var(--ldmax-line, #e2e4ea);
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text-muted, #555a6a);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
}

.ldmax-tool-btn:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  color: var(--ldmax-text-strong, #1c1c1e);
  border-color: var(--ldmax-line-strong, #c7cad5);
}

.ldmax-tool-btn.is-active {
  background: var(--ldmax-action, #1c1c1e);
  color: var(--ldmax-action-text, #fff);
  border-color: var(--ldmax-action, #1c1c1e);
}

.ldmax-tool-btn.is-running {
  background: var(--ldmax-brand-soft, #fff4c4);
  color: var(--ldmax-warning-text, #746019);
  border-color: var(--ldmax-brand-border, #e8c547);
}

/* ===== 自动滚屏悬浮指示条 ===== */
.ldmax-autoscroll-pill {
  position: fixed;
  right: 20px;
  bottom: 22px;
  z-index: 1200;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 13px;
  border-radius: 9999px;
  background: var(--ldmax-action, #1c1c1e);
  color: var(--ldmax-action-text, #fff);
  font-size: 12.5px;
  font-weight: 500;
  box-shadow: var(--ldmax-shadow-md);
  cursor: pointer;
}

/* ===== 折叠超长回复 ===== */
.cooked.ldmax-collapsed {
  position: relative;
  overflow: hidden;
}

.cooked.ldmax-collapsed::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 88px;
  background: linear-gradient(to bottom, transparent, var(--ldmax-panel, var(--secondary)));
  pointer-events: none;
}

.ldmax-collapse-bar {
  display: flex;
  justify-content: center;
  margin: 8px 0 4px;
}

.ldmax-collapse-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 14px;
  border-radius: 9999px;
  border: 1px solid var(--ldmax-line, #e2e4ea);
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text-muted, #555a6a);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.ldmax-collapse-toggle:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  color: var(--ldmax-text-strong, #1c1c1e);
}

/* ===== 关键词 / 用户屏蔽 ===== */
.ldmax-filtered-hide {
  display: none !important;
}

tr.topic-list-item.ldmax-filtered-collapse {
  opacity: 0.45;
}

.topic-post.ldmax-filtered-collapse > article {
  opacity: 0.45;
  max-height: 52px;
  overflow: hidden;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}

.ldmax-filter-stub {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 9999px;
  border: 1px dashed var(--ldmax-line-strong, #c7cad5);
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text-subtle, #6b6f7e);
  font-size: 11.5px;
  cursor: pointer;
}

/* ===== 右侧三卡 Dock（1:1 对齐 D:Downloadsimage.jpg） ===== */
.ldmax-dock {
  position: fixed;
  top: 72px;
  right: 16px;
  width: var(--ldmax-dock-w, 272px);
  max-height: calc(100vh - 86px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  z-index: 900;
  scrollbar-width: none;
  padding-bottom: 14px;
}

.ldmax-dock::-webkit-scrollbar {
  display: none;
}

.ldmax-dock.is-drawer {
  position: fixed;
  top: 56px;
  right: 0 !important;
  bottom: 0;
  max-height: none;
  width: 312px;
  padding: 14px;
  background: var(--ldmax-bg, #f6f7f9);
  border-left: 1px solid var(--ldmax-line, #e2e4ea);
  box-shadow: var(--ldmax-shadow-md);
  transform: translateX(100%);
  transition: transform 200ms ease;
  z-index: 1090;
}

.ldmax-dock.is-drawer.is-open {
  transform: translateX(0);
}

.ldmax-dock-backdrop {
  position: fixed;
  inset: 56px 0 0 0;
  background: var(--ldmax-backdrop, rgb(5 0 56 / 0.36));
  z-index: 1085;
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease;
}

.ldmax-dock-backdrop.is-open {
  opacity: 1;
  pointer-events: auto;
}

.ldmax-dock-card {
  background: var(--ldmax-panel, #ffffff);
  border: 1px solid var(--ldmax-line, #e2e4ea);
  border-radius: var(--ldmax-r, 12px);
  padding: 15px 16px;
  box-shadow: none;
}

.ldmax-dock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.ldmax-dock-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--ldmax-text-strong, #1c1c1e);
}

.ldmax-dock-text-btn {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 12px;
  color: var(--ldmax-text-disabled, #8e91a0);
  cursor: pointer;
}

.ldmax-dock-text-btn:hover {
  color: var(--ldmax-text-strong, #1c1c1e);
}

.ldmax-dock-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.ldmax-icon-mini {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--ldmax-text-subtle, #6b6f7e);
  cursor: pointer;
  text-decoration: none;
}

.ldmax-icon-mini:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  color: var(--ldmax-text-strong, #1c1c1e);
}

/* 个人账号卡片（1:1 对齐 image.jpg 右上卡片） */
.ldmax-acct-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.ldmax-acct-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--ldmax-line-soft, #eef0f4);
  background: var(--ldmax-panel-alt, #fafbfc);
  flex-shrink: 0;
}

.ldmax-acct-avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--ldmax-action, #1c1c1e);
  color: var(--ldmax-action-text, #fff);
  font-size: 17px;
  font-weight: 700;
  flex-shrink: 0;
}

.ldmax-acct-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.ldmax-acct-name {
  display: block;
  font-size: 16.5px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--ldmax-text-strong, #1c1c1e) !important;
  text-decoration: none !important;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.ldmax-acct-lv {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 9999px;
  background: var(--ldmax-info-soft, #eef2ff);
  color: var(--ldmax-info-text, #4c51bf);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
}

/* 4 列等宽指标行 */
.ldmax-acct-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding-bottom: 13px;
  border-bottom: 1px solid var(--ldmax-line-soft, #eef0f4);
  margin-bottom: 11px;
}

.ldmax-acct-kpi {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 2px 0;
  cursor: pointer;
  text-decoration: none !important;
  min-width: 0;
}

.ldmax-acct-kpi-label {
  font-size: 12.5px;
  color: var(--ldmax-text-disabled, #8e91a0);
  white-space: nowrap;
}

.ldmax-acct-kpi-val {
  font-size: 16.5px;
  font-weight: 700;
  color: var(--ldmax-text-strong, #1c1c1e);
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ldmax-acct-kpi-val.is-muted {
  color: var(--ldmax-text-subtle, #6b6f7e);
  font-weight: 500;
  font-size: 12.5px;
}

/* 2×4 极简 8 格图标菜单 */
.ldmax-acct-menu {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px 6px;
  margin-bottom: 13px;
}

.ldmax-acct-menu-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 6px;
  border-radius: 7px;
  border: none;
  background: transparent;
  font-size: 13.5px;
  color: var(--ldmax-text-muted, #555a6a) !important;
  text-decoration: none !important;
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.ldmax-acct-menu-item:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
  color: var(--ldmax-text-strong, #1c1c1e) !important;
}

.ldmax-acct-menu-ico {
  display: inline-flex;
  align-items: center;
  color: var(--ldmax-text-disabled, #8e91a0);
  flex-shrink: 0;
}

/* 全宽纯黑胶囊 + 发帖按钮 */
.ldmax-acct-cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  height: 40px;
  border: none;
  border-radius: 9999px;
  background: var(--ldmax-action, #1c1c1e);
  color: var(--ldmax-action-text, #ffffff) !important;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none !important;
  transition: background-color 140ms ease;
}

.ldmax-acct-cta:hover {
  background: var(--ldmax-action-hover, #2c2c34);
}

/* 快捷功能区列表 */
.ldmax-quick-links {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ldmax-quick-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 7px;
  border: none;
  background: transparent;
  width: 100%;
  text-align: left;
  font-size: 12.5px;
  color: var(--ldmax-text, #1c1c1e) !important;
  text-decoration: none !important;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.ldmax-quick-link:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
}

/* 热门 / 最近浏览列表 */
.ldmax-dock-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ldmax-dock-item a {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 6px;
  border-radius: 7px;
  text-decoration: none;
  color: var(--ldmax-text, #1c1c1e);
  font-size: 14px;
  line-height: 1.35;
  transition: background-color 120ms ease;
}

.ldmax-dock-item a:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
}

.ldmax-dock-rank {
  flex: 0 0 16px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ldmax-text-disabled, #8e91a0);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ldmax-dock-rank.is-top {
  color: var(--ldmax-text-strong, #1c1c1e);
  font-weight: 700;
}

.ldmax-dock-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ldmax-dock-meta {
  flex: 0 0 auto;
  font-size: 12.5px;
  color: var(--ldmax-text-disabled, #8e91a0);
  font-variant-numeric: tabular-nums;
}

.ldmax-dock-empty {
  padding: 10px 4px;
  font-size: 12px;
  color: var(--ldmax-text-subtle, #6b6f7e);
  text-align: center;
}

/* ===== 悬浮帖子预览卡 ===== */
.ldmax-preview-card {
  position: fixed;
  width: 390px;
  max-width: calc(100vw - 24px);
  max-height: 400px;
  overflow: hidden;
  background: var(--ldmax-panel, #ffffff);
  border: 1px solid var(--ldmax-line, #e2e4ea);
  border-radius: var(--ldmax-r, 12px);
  box-shadow: var(--ldmax-shadow-md);
  padding: 14px 16px;
  z-index: 1200;
  color: var(--ldmax-text, #1c1c1e);
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 140ms ease, transform 140ms ease;
}

.ldmax-preview-card.is-open {
  opacity: 1;
  transform: translateY(0);
}

.ldmax-preview-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ldmax-text-strong, #1c1c1e);
  margin: 0 0 6px;
}

.ldmax-preview-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ldmax-text-subtle, #6b6f7e);
  margin-bottom: 10px;
}

.ldmax-preview-body {
  font-size: 14.5px;
  line-height: 1.62;
  color: var(--ldmax-text-muted, #555a6a);
  max-height: 150px;
  overflow: hidden;
  white-space: pre-wrap;
  word-break: break-word;
}

.ldmax-preview-thumbs {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.ldmax-preview-thumbs img {
  width: 110px;
  height: 74px;
  object-fit: cover;
  border-radius: 7px;
  border: 1px solid var(--ldmax-line-soft, #eef0f4);
}

.ldmax-preview-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--ldmax-line-soft, #eef0f4);
}

.ldmax-preview-open {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 9999px;
  background: var(--ldmax-action, #1c1c1e);
  color: var(--ldmax-action-text, #fff) !important;
  text-decoration: none;
}

/* ===== 轻量弹窗（备注 / 导出 / Connect / Credit） ===== */
.ldmax-modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--ldmax-backdrop, rgb(5 0 56 / 0.36));
  z-index: 1400;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.ldmax-modal {
  width: 420px;
  max-width: 100%;
  max-height: 82vh;
  overflow-y: auto;
  background: var(--ldmax-panel, #ffffff);
  border: 1px solid var(--ldmax-line, #e2e4ea);
  border-radius: var(--ldmax-r, 12px);
  box-shadow: var(--ldmax-shadow-md);
  padding: 18px;
  color: var(--ldmax-text, #1c1c1e);
}

.ldmax-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.ldmax-modal-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--ldmax-text-strong, #1c1c1e);
}

.ldmax-modal-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--ldmax-line, #e2e4ea);
  background: var(--ldmax-panel-alt, #fafbfc);
  color: var(--ldmax-text, #1c1c1e);
  font-size: 13.5px;
  outline: none;
}

.ldmax-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

.ldmax-modal-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ldmax-req-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--ldmax-panel-alt, #fafbfc);
  border: 1px solid var(--ldmax-line-soft, #eef0f4);
  font-size: 12.5px;
}

.ldmax-req-badge {
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.ldmax-req-badge.is-met {
  background: var(--ldmax-success-soft, #e4f6ee);
  color: var(--ldmax-success, #007a4e);
}

.ldmax-req-badge.is-unmet {
  background: var(--ldmax-warning-soft, #fff4c4);
  color: var(--ldmax-warning-text, #746019);
}

.ldmax-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--ldmax-line, #e2e4ea);
  background: var(--ldmax-panel, #ffffff);
  color: var(--ldmax-text, #1c1c1e);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  text-decoration: none;
}

.ldmax-btn:hover {
  background: var(--ldmax-panel-hover, #f2f4f7);
}

.ldmax-btn-primary {
  background: var(--ldmax-action, #1c1c1e);
  color: var(--ldmax-action-text, #ffffff);
  border-color: var(--ldmax-action, #1c1c1e);
}

/* ===== Toast 提示 ===== */
.ldmax-toast-host {
  position: fixed;
  top: 68px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  z-index: 2000;
  pointer-events: none;
}

.ldmax-toast {
  padding: 8px 16px;
  border-radius: 9999px;
  background: var(--ldmax-action, #1c1c1e);
  color: var(--ldmax-action-text, #ffffff);
  font-size: 13px;
  font-weight: 500;
  box-shadow: var(--ldmax-shadow-md);
  opacity: 0;
  transform: translateY(-6px);
  transition: opacity 180ms ease, transform 180ms ease;
}

.ldmax-toast.is-open {
  opacity: 1;
  transform: translateY(0);
}

.ldmax-toast-error {
  background: #cf2b2b;
  color: #fff;
}

.ldmax-toast-success {
  background: #007a4e;
  color: #fff;
}
`;

  // src/features/theme.js
  var mediaQuery = null;
  function parseRgbLuminance(colorStr) {
    if (!colorStr)
      return null;
    const m = colorStr.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (!m)
      return null;
    return (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
  }
  function detectSiteDark() {
    try {
      const html = document.documentElement;
      if (html.classList.contains("dark-theme") || html.dataset.colorScheme === "dark")
        return true;
      const csMeta = document.querySelector('meta[name="color-scheme"]')?.getAttribute("content") || "";
      if (/\bdark\b/i.test(csMeta) && !/\blight\b/i.test(csMeta))
        return true;
      for (const link of document.querySelectorAll('link[rel="stylesheet"][data-theme-id], link.light-scheme, link.dark-scheme')) {
        if (link.classList.contains("dark-scheme") && link.media && window.matchMedia?.(link.media).matches) {
          return true;
        }
      }
      const themeColor = document.querySelector('meta[name="theme-color"]')?.getAttribute("content");
      if (themeColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(themeColor.trim())) {
        const hex = themeColor.trim().slice(1);
        const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
        const r = parseInt(full.slice(0, 2), 16);
        const g = parseInt(full.slice(2, 4), 16);
        const b = parseInt(full.slice(4, 6), 16);
        return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
      }
      if (document.body) {
        const prev = html.dataset.ldmaxTheme;
        html.dataset.ldmaxTheme = "off";
        const lum = parseRgbLuminance(getComputedStyle(document.body).backgroundColor);
        html.dataset.ldmaxTheme = prev;
        if (lum !== null)
          return lum < 0.45;
      }
    } catch {}
    return Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  }
  function resolveIsDark(colorMode) {
    if (colorMode === "dark")
      return true;
    if (colorMode === "light")
      return false;
    if (colorMode === "system") {
      return Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    }
    return detectSiteDark();
  }
  function applyEarlyTheme(config = getConfig()) {
    const html = document.documentElement;
    const t = config.theme;
    const dark = resolveIsDark(t.colorMode);
    html.dataset.ldmaxDark = dark ? "1" : "0";
    html.dataset.ldmaxTheme = t.enabled ? "on" : "off";
    html.dataset.ldmaxSize = t.fontSize || "site";
    html.dataset.ldmaxFont = t.font || "sbsb";
    html.dataset.ldmaxRounded = t.rounded ? "1" : "0";
    html.dataset.ldmaxListLayout = t.listLayout || "nodeseek";
    html.dataset.ldmaxGridBg = t.gridBg ? "1" : "0";
    html.dataset.ldmaxHideBanner = t.hideWelcomeBanner ? "1" : "0";
    html.dataset.ldmaxGrayscale = t.grayscale ? "1" : "0";
    html.dataset.ldmaxCompactNav = config.sidebar?.compactNav ? "1" : "0";
    injectStyle("ldmax-theme-style", THEME_CSS);
    injectStyle("ldmax-components-style", COMPONENTS_CSS);
  }
  function initTheme() {
    applyEarlyTheme(getConfig());
    const recheckSiteScheme = () => {
      const cfg = getConfig();
      if (cfg.theme.colorMode === "site") {
        applyEarlyTheme(cfg);
      }
    };
    window.addEventListener("load", recheckSiteScheme, { once: true });
    if (!mediaQuery && window.matchMedia) {
      mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      const onSchemeChange = () => {
        const cfg = getConfig();
        if (cfg.theme.colorMode === "system" || cfg.theme.colorMode === "site") {
          applyEarlyTheme(cfg);
        }
      };
      mediaQuery.addEventListener?.("change", onSchemeChange);
    }
    return {
      refresh: () => applyEarlyTheme(getConfig())
    };
  }

  // src/features/topbar-nav.js
  var NAV_ITEMS = [
    { label: "最新", href: "/latest", match: (p) => p === "/" || p.startsWith("/latest") },
    { label: "热门", href: "/top", match: (p) => p.startsWith("/top") || p.startsWith("/hot") },
    { label: "开发调优", href: "/c/develop/4", match: (p) => p.startsWith("/c/develop") },
    { label: "搞七捻三", href: "/c/gossip/11", match: (p) => p.startsWith("/c/gossip") },
    { label: "福利羊毛", href: "/c/welfare/36", match: (p) => p.startsWith("/c/welfare") },
    { label: "资源荟萃", href: "/c/resource/14", match: (p) => p.startsWith("/c/resource") },
    { label: "前沿快讯", href: "/c/news/34", match: (p) => p.startsWith("/c/news") },
    { label: "运营反馈", href: "/c/feedback/2", match: (p) => p.startsWith("/c/feedback") }
  ];
  var navEl = null;
  function syncActiveState2() {
    if (!navEl)
      return;
    const path = location.pathname;
    for (const a of navEl.querySelectorAll(".ldmax-topbar-link")) {
      const idx = Number(a.dataset.navIdx);
      const item = NAV_ITEMS[idx];
      a.classList.toggle("is-active", Boolean(item && item.match(path)));
    }
  }
  function navigateSpa3(href, event) {
    try {
      const win = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
      const urlMod = win.require?.("discourse/lib/url");
      const routeTo = urlMod?.default?.routeTo || urlMod?.routeTo;
      if (typeof routeTo === "function") {
        event.preventDefault();
        routeTo(href);
      }
    } catch {}
  }
  function mountTopbarNav() {
    const cfg = getConfig().theme;
    if (!cfg.enabled || !cfg.topbarNav) {
      if (navEl)
        navEl.remove();
      navEl = null;
      return;
    }
    const anchor = document.querySelector(".d-header .home-logo-wrapper-outlet") || document.querySelector(".d-header .title");
    if (!anchor || !anchor.parentElement)
      return;
    if (!navEl || !navEl.isConnected) {
      navEl = el("nav", { className: "ldmax-topbar-nav ldmax-ignore-mutation", "aria-label": "版块导航" }, [
        ...NAV_ITEMS.map((item, idx) => el("a", {
          className: "ldmax-topbar-link",
          href: item.href,
          dataset: { navIdx: idx },
          textContent: item.label,
          onClick: (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
              return;
            navigateSpa3(item.href, e);
          }
        })),
        el("button", {
          type: "button",
          className: "ldmax-topbar-accent",
          title: "查看 Connect 升级进度",
          textContent: "Connect",
          onClick: () => openConnectDetailModal()
        })
      ]);
      anchor.insertAdjacentElement("afterend", navEl);
    } else if (navEl.previousElementSibling !== anchor) {
      anchor.insertAdjacentElement("afterend", navEl);
    }
    syncActiveState2();
  }
  function initTopbarNav() {
    mountTopbarNav();
    return {
      refresh: mountTopbarNav,
      onRoute: syncActiveState2,
      onDom: mountTopbarNav
    };
  }

  // src/features/user-notes.js
  function openUserNoteModal(username, onSaved) {
    if (!username)
      return;
    const existing = document.getElementById("ldmax-note-modal");
    if (existing)
      existing.remove();
    const input = el("input", {
      type: "text",
      className: "ldmax-modal-input",
      placeholder: "输入仅本机可见的备注，留空则删除",
      value: getUserNote(username),
      maxLength: 60
    });
    const close = () => backdrop.remove();
    const save = () => {
      setUserNote(username, input.value);
      showToast(input.value.trim() ? `已保存 @${username} 的备注` : `已清空 @${username} 的备注`, "success");
      close();
      if (onSaved)
        onSaved();
      renderAllNotes();
    };
    const modal = el("div", { className: "ldmax-modal ldmax-ignore-mutation" }, [
      el("div", { className: "ldmax-modal-head" }, [
        el("div", { className: "ldmax-modal-title", textContent: `备注 @${username}` }),
        el("button", {
          type: "button",
          className: "ldmax-icon-mini",
          innerHTML: ICONS.close,
          onClick: close
        })
      ]),
      input,
      el("div", { className: "ldmax-modal-actions" }, [
        el("button", {
          type: "button",
          className: "ldmax-btn",
          textContent: "清空",
          onClick: () => {
            input.value = "";
            save();
          }
        }),
        el("button", {
          type: "button",
          className: "ldmax-btn",
          textContent: "取消",
          onClick: close
        }),
        el("button", {
          type: "button",
          className: "ldmax-btn ldmax-btn-primary",
          textContent: "保存",
          onClick: save
        })
      ])
    ]);
    const backdrop = el("div", {
      id: "ldmax-note-modal",
      className: "ldmax-modal-backdrop ldmax-ignore-mutation",
      onClick: (e) => {
        if (e.target === backdrop)
          close();
      }
    }, modal);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter")
        save();
      if (e.key === "Escape")
        close();
    });
    document.body.appendChild(backdrop);
    requestAnimationFrame(() => input.focus());
  }
  function getPostUsername(post) {
    const a = post.querySelector(".names a[data-user-card], .names .username a");
    if (a?.getAttribute("data-user-card"))
      return a.getAttribute("data-user-card");
    return a?.textContent?.trim() || "";
  }
  function renderAllNotes() {
    const enabled = getConfig().people.userNotesEnabled;
    const posts = document.querySelectorAll(".topic-post");
    for (const post of posts) {
      const names = post.querySelector(".topic-meta-data .names");
      if (!names)
        continue;
      const oldPill = names.querySelector(".ldmax-pill-note");
      const oldBtn = names.querySelector(".ldmax-note-btn");
      if (!enabled) {
        if (oldPill)
          oldPill.remove();
        if (oldBtn)
          oldBtn.remove();
        continue;
      }
      const username = getPostUsername(post);
      if (!username)
        continue;
      const note = getUserNote(username);
      if (note) {
        if (oldPill) {
          oldPill.textContent = note;
          oldPill.title = `备注：${note}（点击编辑）`;
        } else {
          names.appendChild(el("span", {
            className: "ldmax-pill ldmax-pill-note ldmax-ignore-mutation",
            textContent: note,
            title: `备注：${note}（点击编辑）`,
            onClick: (e) => {
              e.stopPropagation();
              openUserNoteModal(username);
            }
          }));
        }
        if (oldBtn)
          oldBtn.remove();
      } else {
        if (oldPill)
          oldPill.remove();
        if (!oldBtn) {
          names.appendChild(el("button", {
            type: "button",
            className: "ldmax-note-btn ldmax-ignore-mutation",
            title: `为 @${username} 添加备注`,
            innerHTML: ICONS.note,
            onClick: (e) => {
              e.stopPropagation();
              openUserNoteModal(username);
            }
          }));
        }
      }
    }
  }
  function initUserNotes() {
    renderAllNotes();
    return {
      refresh: renderAllNotes,
      onRoute: renderAllNotes,
      onDom: renderAllNotes
    };
  }

  // src/meta.js
  var ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + '<rect width="64" height="64" rx="14" fill="#18181b"/>' + '<circle cx="32" cy="32" r="18" fill="none" stroke="#ffd02f" stroke-width="4"/>' + '<path d="M23 33h18M23 26h12M23 40h10" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>' + "</svg>";
  var ICON_DATA_URL = `data:image/svg+xml;base64,${btoa(ICON_SVG)}`;
  var META = {
    name: "Linux.do Max",
    namespace: "https://linux.do/linuxdo-max",
    version: "2.2.2",
    description: "Linux.do 一体化增强：整合 sb.sb/NodeSeek 极简双栏视觉主题、顶栏版块导航、Connect/Credit/CDK/排名账号卡、今日热门与最近浏览、看过变灰、悬停预览、折叠长回复、楼层号与只看楼主、屏蔽与备注、活跃度标签、自动滚屏阅读、Markdown 导出及 ReadBoost 已读加速。",
    author: "linuxdo-max",
    license: "GPL-3.0-only",
    match: [
      "https://linux.do/*",
      "https://credit.linux.do/*",
      "https://cdk.linux.do/*"
    ],
    connect: [
      "connect.linux.do",
      "credit.linux.do",
      "cdk.linux.do",
      "linux.do"
    ],
    grant: [
      "GM_getValue",
      "GM_setValue",
      "GM_deleteValue",
      "GM_registerMenuCommand",
      "GM_addStyle",
      "GM_xmlhttpRequest",
      "unsafeWindow"
    ],
    runAt: "document-start",
    icon: ICON_DATA_URL,
    updateUrl: "https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.meta.js",
    downloadUrl: "https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.user.js"
  };

  // src/ui/settings-css.js
  var SETTINGS_CSS = `
:host {
  all: initial;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  color-scheme: light;
  --s-panel: #ffffff;
  --s-panel-alt: #fafbfc;
  --s-panel-hover: #f2f4f7;
  --s-line: #e0e2e8;
  --s-line-soft: #eef0f3;
  --s-line-strong: #c7cad5;
  --s-text: #1c1c1e;
  --s-muted: #555a6a;
  --s-subtle: #6b6f7e;
  --s-brand: #1c1c1e;
  --s-brand-soft: #fff4c4;
  --s-action: #1c1c1e;
  --s-action-hover: #2c2c34;
  --s-action-text: #ffffff;
  --s-focus: #e0a800;
  --s-ring: rgb(255 208 47 / 0.22);
  --s-danger: #cf2b2b;
  --s-danger-soft: #fbd4d4;
  --s-warning-soft: #fff4c4;
  --s-warning-text: #746019;
  --s-backdrop: rgb(5 0 56 / 0.42);
  --s-shadow: 0 20px 54px -10px rgb(5 0 56 / 0.2);
}

:host([data-dark="1"]) {
  color-scheme: dark;
  --s-panel: #14151c;
  --s-panel-alt: #1a1b24;
  --s-panel-hover: #20222c;
  --s-line: #2a2c38;
  --s-line-soft: #20222c;
  --s-line-strong: #3a3d4c;
  --s-text: #e7e8ef;
  --s-muted: #a8abbb;
  --s-subtle: #8b8fa1;
  --s-brand: #ffd02f;
  --s-brand-soft: #2e2717;
  --s-action: #eef0f6;
  --s-action-hover: #ffffff;
  --s-action-text: #14151c;
  --s-focus: #ffd02f;
  --s-ring: rgb(255 208 47 / 0.14);
  --s-danger: #ff9999;
  --s-danger-soft: #341a1a;
  --s-warning-soft: #2e2717;
  --s-warning-text: #ffd977;
  --s-backdrop: rgb(3 2 12 / 0.68);
  --s-shadow: 0 20px 54px -10px rgb(0 0 0 / 0.65);
}

*, *::before, *::after {
  box-sizing: border-box;
}

.backdrop {
  position: fixed;
  inset: 0;
  background: var(--s-backdrop);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 2147483000;
}

.dialog {
  width: 720px;
  max-width: 100%;
  height: 580px;
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  background: var(--s-panel);
  color: var(--s-text);
  border: 1px solid var(--s-line);
  border-radius: 14px;
  box-shadow: var(--s-shadow);
  overflow: hidden;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--s-line-soft);
  flex-shrink: 0;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-mark {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: #18181b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.brand-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--s-text);
}

.brand-ver {
  font-size: 11px;
  color: var(--s-subtle);
  background: var(--s-panel-alt);
  border: 1px solid var(--s-line-soft);
  border-radius: 9999px;
  padding: 2px 7px;
}

.close-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--s-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background: var(--s-panel-hover);
  color: var(--s-text);
}

.tabs {
  display: flex;
  gap: 4px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--s-line-soft);
  background: var(--s-panel-alt);
  flex-shrink: 0;
  overflow-x: auto;
}

.tab-btn {
  height: 30px;
  padding: 0 13px;
  border: 1px solid transparent;
  border-radius: 9999px;
  background: transparent;
  color: var(--s-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease, color 140ms ease;
}

.tab-btn:hover {
  background: var(--s-panel-hover);
  color: var(--s-text);
}

.tab-btn.is-active {
  background: var(--s-action);
  color: var(--s-action-text);
}

.body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card {
  background: var(--s-panel-alt);
  border: 1px solid var(--s-line);
  border-radius: 12px;
  padding: 14px 16px;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.card-info {
  flex: 1 1 auto;
  min-width: 0;
}

.card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--s-text);
  margin: 0;
}

.card-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--s-subtle);
  margin: 4px 0 0;
}

.fields {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--s-line-soft);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.field-label {
  font-size: 12.5px;
  color: var(--s-muted);
}

/* Switch 开关 */
.switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 38px;
  height: 22px;
  flex-shrink: 0;
  cursor: pointer;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
  position: absolute;
}

.slider {
  position: absolute;
  inset: 0;
  background: var(--s-line-strong);
  border-radius: 9999px;
  transition: background-color 160ms ease;
}

.slider::before {
  content: "";
  position: absolute;
  left: 3px;
  top: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 160ms ease;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
}

.switch input:checked + .slider {
  background: var(--s-action);
}

.switch input:checked + .slider::before {
  transform: translateX(16px);
}

/* Segmented 分段控件 */
.segmented {
  display: inline-flex;
  padding: 2px;
  border-radius: 9px;
  border: 1px solid var(--s-line);
  background: var(--s-panel);
  gap: 2px;
}

.seg-btn {
  height: 26px;
  padding: 0 10px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--s-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.seg-btn:hover {
  color: var(--s-text);
}

.seg-btn.is-active {
  background: var(--s-action);
  color: var(--s-action-text);
}

/* 输入框与文本域 */
.input, .textarea {
  width: 100%;
  border: 1px solid var(--s-line);
  border-radius: 8px;
  background: var(--s-panel);
  color: var(--s-text);
  font-size: 12.5px;
  font-family: inherit;
  padding: 7px 10px;
  outline: none;
}

.input-sm {
  width: 96px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.textarea {
  min-height: 76px;
  resize: vertical;
  line-height: 1.5;
}

.input:focus, .textarea:focus {
  border-color: var(--s-focus);
  box-shadow: 0 0 0 3px var(--s-ring);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 31px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--s-line);
  background: var(--s-panel);
  color: var(--s-text);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.btn:hover {
  background: var(--s-panel-hover);
}

.btn-primary {
  background: var(--s-action);
  color: var(--s-action-text);
  border-color: var(--s-action);
}

.btn-primary:hover {
  background: var(--s-action-hover);
}

.btn-danger {
  color: var(--s-danger);
  border-color: transparent;
  background: var(--s-danger-soft);
}

.btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 9999px;
  font-size: 11.5px;
  background: var(--s-panel);
  border: 1px solid var(--s-line);
  color: var(--s-muted);
}

.status-pill.is-warn {
  background: var(--s-warning-soft);
  color: var(--s-warning-text);
  border-color: transparent;
}

.notes-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.note-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--s-panel);
  border: 1px solid var(--s-line-soft);
  font-size: 12.5px;
}

.note-user {
  font-weight: 600;
  color: var(--s-text);
}

.note-val {
  flex: 1 1 auto;
  color: var(--s-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 9999px;
  background: var(--s-panel);
  border: 1px solid var(--s-line);
  font-size: 12px;
  color: var(--s-text);
}

.chip-del {
  border: none;
  background: transparent;
  color: var(--s-subtle);
  cursor: pointer;
  padding: 0;
  font-size: 13px;
  line-height: 1;
}

.chip-del:hover {
  color: var(--s-danger);
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 18px;
  border-top: 1px solid var(--s-line-soft);
  background: var(--s-panel-alt);
  font-size: 12px;
  color: var(--s-subtle);
  flex-shrink: 0;
}

.shortcut {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 5px;
  border: 1px solid var(--s-line);
  background: var(--s-panel);
  color: var(--s-muted);
}

/* 快捷屏蔽浮层 */
.qb-backdrop {
  position: fixed;
  inset: 0;
  background: var(--s-backdrop);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 90px;
  z-index: 2147483001;
}

.qb-dialog {
  width: 440px;
  max-width: calc(100vw - 24px);
  background: var(--s-panel);
  color: var(--s-text);
  border: 1px solid var(--s-line);
  border-radius: 14px;
  box-shadow: var(--s-shadow);
  padding: 16px 18px;
}

.qb-add-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.about-kv {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  padding: 5px 0;
  border-bottom: 1px dashed var(--s-line-soft);
}

.about-kv:last-child {
  border-bottom: none;
}

@media (max-width: 640px) {
  .dialog {
    height: calc(100vh - 20px);
    max-height: none;
    border-radius: 12px;
  }
}
`;

  // src/ui/quick-block.js
  var hostEl = null;
  var shadowRoot = null;
  var isOpen = false;
  var activeKind = "keywords";
  function ensureHost() {
    if (hostEl && hostEl.isConnected)
      return;
    hostEl = document.createElement("div");
    hostEl.id = "ldmax-quick-block";
    hostEl.className = "ldmax-ignore-mutation";
    shadowRoot = hostEl.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = SETTINGS_CSS;
    shadowRoot.appendChild(style);
    document.body.appendChild(hostEl);
  }
  function syncDarkAttr() {
    if (!hostEl)
      return;
    hostEl.dataset.dark = document.documentElement.dataset.ldmaxDark || "0";
  }
  function render() {
    ensureHost();
    syncDarkAttr();
    const prev = shadowRoot.querySelector(".qb-backdrop");
    if (prev)
      prev.remove();
    if (!isOpen)
      return;
    const cfg = getConfig().people;
    const list = activeKind === "keywords" ? cfg.keywords : cfg.blockedUsers;
    const input = el("input", {
      type: "text",
      className: "input",
      placeholder: activeKind === "keywords" ? "输入关键词或 /正则/（忽略大小写）" : "输入要屏蔽的精确用户名（不含 @）"
    });
    const addItem = () => {
      const val = input.value.trim().replace(/^@/, "");
      if (!val)
        return;
      const next = [...new Set([...list, val])];
      updateConfig({ people: { filterEnabled: true, [activeKind]: next } });
      showToast(`已添加屏蔽${activeKind === "keywords" ? "词" : "用户"}：${val}`, "success");
      render();
    };
    const removeItem = (target) => {
      const next = list.filter((x) => x !== target);
      updateConfig({ people: { [activeKind]: next } });
      render();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter")
        addItem();
      if (e.key === "Escape")
        closeQuickBlock();
    });
    const tabBtn = (kind, label) => el("button", {
      type: "button",
      className: `seg-btn${activeKind === kind ? " is-active" : ""}`,
      textContent: `${label} (${cfg[kind].length})`,
      onClick: () => {
        activeKind = kind;
        render();
      }
    });
    const backdrop = el("div", {
      className: "qb-backdrop",
      onClick: (e) => {
        if (e.target === backdrop)
          closeQuickBlock();
      }
    }, el("div", { className: "qb-dialog" }, [
      el("div", { className: "card-head" }, [
        el("div", { className: "brand-title", textContent: "快捷屏蔽管理" }),
        el("button", {
          type: "button",
          className: "close-btn",
          innerHTML: ICONS.close,
          onClick: closeQuickBlock
        })
      ]),
      el("div", { className: "field-row", style: { marginTop: "12px" } }, [
        el("div", { className: "segmented" }, [
          tabBtn("keywords", "关键词"),
          tabBtn("blockedUsers", "用户名")
        ]),
        el("span", { className: "field-label", textContent: cfg.filterEnabled ? "过滤已开启" : "过滤已暂停" })
      ]),
      el("div", { className: "qb-add-row" }, [
        input,
        el("button", { type: "button", className: "btn btn-primary", textContent: "添加", onClick: addItem })
      ]),
      list.length > 0 ? el("div", { className: "chip-list" }, list.map((item) => el("span", { className: "chip" }, [
        el("span", { textContent: activeKind === "blockedUsers" ? `@${item}` : item }),
        el("button", {
          type: "button",
          className: "chip-del",
          textContent: "×",
          title: "移除",
          onClick: () => removeItem(item)
        })
      ]))) : el("div", {
        className: "card-desc",
        style: { marginTop: "12px" },
        textContent: `暂无${activeKind === "keywords" ? "屏蔽关键词" : "屏蔽用户"}`
      })
    ]));
    shadowRoot.appendChild(backdrop);
    requestAnimationFrame(() => input.focus());
  }
  function openQuickBlock() {
    isOpen = true;
    render();
  }
  function closeQuickBlock() {
    isOpen = false;
    if (shadowRoot) {
      const prev = shadowRoot.querySelector(".qb-backdrop");
      if (prev)
        prev.remove();
    }
  }
  function toggleQuickBlock() {
    if (isOpen)
      closeQuickBlock();
    else
      openQuickBlock();
  }

  // src/ui/settings.js
  var TABS = [
    ["appearance", "外观"],
    ["reading", "浏览"],
    ["people", "用户"],
    ["tools", "工具"],
    ["about", "关于"]
  ];
  var hostEl2 = null;
  var shadowRoot2 = null;
  var isOpen2 = false;
  var activeTab = "appearance";
  function ensureHost2() {
    if (hostEl2 && hostEl2.isConnected)
      return;
    hostEl2 = document.createElement("div");
    hostEl2.id = "ldmax-settings";
    hostEl2.className = "ldmax-ignore-mutation";
    shadowRoot2 = hostEl2.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = SETTINGS_CSS;
    shadowRoot2.appendChild(style);
    document.body.appendChild(hostEl2);
  }
  function syncDarkAttr2() {
    if (!hostEl2)
      return;
    hostEl2.dataset.dark = document.documentElement.dataset.ldmaxDark || "0";
  }
  function makeSwitch(checked, onChange) {
    const input = el("input", { type: "checkbox" });
    input.checked = Boolean(checked);
    input.addEventListener("change", () => onChange(input.checked));
    return el("label", { className: "switch" }, [input, el("span", { className: "slider" })]);
  }
  function makeSegmented(options, value, onChange) {
    return el("div", { className: "segmented" }, options.map(([optVal, label]) => el("button", {
      type: "button",
      className: `seg-btn${value === optVal ? " is-active" : ""}`,
      textContent: label,
      onClick: () => {
        onChange(optVal);
        renderModal();
      }
    })));
  }
  function makeCard(title, desc, rightControl = null, fields = null) {
    return el("section", { className: "card" }, [
      el("div", { className: "card-head" }, [
        el("div", { className: "card-info" }, [
          el("h3", { className: "card-title", textContent: title }),
          desc ? el("p", { className: "card-desc", textContent: desc }) : null
        ]),
        rightControl
      ]),
      fields && fields.length > 0 ? el("div", { className: "fields" }, fields) : null
    ]);
  }
  function renderAppearance(cfg) {
    return [
      makeCard("主题样式", "参照 NodeSeek Max / sb.sb 极简圆角体系重新映射 Discourse 变量，关闭即刻还原原站。", makeSwitch(cfg.theme.enabled, (v) => updateConfig({ theme: { enabled: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "深浅色模式" }),
          makeSegmented([
            ["site", "跟随站点"],
            ["light", "浅色"],
            ["dark", "深色"],
            ["system", "跟随系统"]
          ], cfg.theme.colorMode, (v) => updateConfig({ theme: { colorMode: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "列表标题字号" }),
          makeSegmented([
            ["site", "标准"],
            ["large", "大"],
            ["xlarge", "特大"]
          ], cfg.theme.fontSize, (v) => updateConfig({ theme: { fontSize: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "字体栈" }),
          makeSegmented([
            ["sbsb", "sb.sb"],
            ["inter", "Inter"],
            ["system", "系统字体"]
          ], cfg.theme.font, (v) => updateConfig({ theme: { font: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "列表布局" }),
          makeSegmented([
            ["nodeseek", "NodeSeek 卡片"],
            ["native", "Discourse 原生"]
          ], cfg.theme.listLayout, (v) => updateConfig({ theme: { listLayout: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "淡方格画布背景（NodeSeek 质感）" }),
          makeSwitch(cfg.theme.gridBg, (v) => updateConfig({ theme: { gridBg: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "精简首页大横幅与紧凑公告条" }),
          makeSwitch(cfg.theme.hideWelcomeBanner, (v) => updateConfig({ theme: { hideWelcomeBanner: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "顶栏横排版块导航" }),
          makeSwitch(cfg.theme.topbarNav, (v) => updateConfig({ theme: { topbarNav: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "左侧类别导航栏（NodeSeek 风格）" }),
          makeSwitch(cfg.sidebar.leftCategoryRail, (v) => updateConfig({ sidebar: { leftCategoryRail: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "圆角卡片模式" }),
          makeSwitch(cfg.theme.rounded, (v) => updateConfig({ theme: { rounded: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "黑白灰护眼模式" }),
          makeSwitch(cfg.theme.grayscale, (v) => updateConfig({ theme: { grayscale: v } }))
        ])
      ]),
      makeCard("右侧账号卡与快捷功能区", "复刻 NodeSeek 右上个人卡片，汇总等级、Connect 升级进度、Credit、CDK、24h 点赞与排名。", makeSwitch(cfg.sidebar.accountCardEnabled, (v) => updateConfig({ sidebar: { accountCardEnabled: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "显示快捷功能区卡片" }),
          makeSwitch(cfg.sidebar.quickLinksEnabled, (v) => updateConfig({ sidebar: { quickLinksEnabled: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "显示 Connect / Credit / CDK / 排名" }),
          el("div", { className: "btn-row" }, [
            makeSegmented([
              [true, "Connect 开"],
              [false, "关"]
            ], cfg.sidebar.showConnect, (v) => updateConfig({ sidebar: { showConnect: v } })),
            makeSegmented([
              [true, "Credit 开"],
              [false, "关"]
            ], cfg.sidebar.showCredit, (v) => updateConfig({ sidebar: { showCredit: v } }))
          ])
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "CDK 与排行榜显示" }),
          el("div", { className: "btn-row" }, [
            makeSegmented([
              [true, "CDK 开"],
              [false, "关"]
            ], cfg.sidebar.showCdk, (v) => updateConfig({ sidebar: { showCdk: v } })),
            makeSegmented([
              [true, "排名 开"],
              [false, "关"]
            ], cfg.sidebar.showRanking, (v) => updateConfig({ sidebar: { showRanking: v } }))
          ])
        ])
      ]),
      makeCard("今日热门", "列表页宽屏固定在右侧栏，窄屏与帖子详情页收进抽屉防止遮挡原生时间轴。", makeSwitch(cfg.sidebar.hotEnabled, (v) => updateConfig({ sidebar: { hotEnabled: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "显示条数" }),
          makeSegmented([
            [5, "5"],
            [10, "10"],
            [15, "15"],
            [20, "20"]
          ], cfg.sidebar.hotCount, (v) => updateConfig({ sidebar: { hotCount: v } }))
        ])
      ]),
      makeCard("最近浏览", `记录最近打开过的 10 篇帖子（仅保存在本机，当前 ${getRecentVisits().length} 篇）。`, makeSwitch(cfg.sidebar.recentEnabled, (v) => updateConfig({ sidebar: { recentEnabled: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "清空本机浏览记录" }),
          el("button", {
            type: "button",
            className: "btn",
            textContent: "立即清空",
            onClick: () => {
              clearRecentVisits();
              showToast("已清空最近浏览记录", "success");
              renderModal();
            }
          })
        ])
      ]),
      makeCard("紧凑侧栏导航", "收紧左侧 Discourse 侧栏分类与链接的纵向间距。", makeSwitch(cfg.sidebar.compactNav, (v) => updateConfig({ sidebar: { compactNav: v } })))
    ];
  }
  function renderReading(cfg) {
    const heightInput = el("input", {
      type: "number",
      className: "input input-sm",
      min: 240,
      max: 2000,
      step: 40,
      value: cfg.reading.collapseHeight
    });
    heightInput.addEventListener("change", () => {
      updateConfig({ reading: { collapseHeight: Number(heightInput.value) || 520 } });
    });
    return [
      makeCard("看过的帖子变灰", `列表中已打开过的帖子标题降级为次级文字色（仅本机记录，上限 5000 篇，当前 ${getReadPosts().length} 篇）。`, makeSwitch(cfg.reading.readPosts, (v) => updateConfig({ reading: { readPosts: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "清理已读记录" }),
          el("button", {
            type: "button",
            className: "btn",
            textContent: "清空已读",
            onClick: () => {
              clearReadPosts();
              showToast("已清空已读记录", "success");
              renderModal();
            }
          })
        ])
      ]),
      makeCard("我的回复标记", "在列表标题后显示「已回复 #N」胶囊，点击直达对应楼层。", makeSwitch(cfg.reading.myReplies, (v) => updateConfig({ reading: { myReplies: v } }))),
      makeCard("悬停帖子预览", "桌面端悬停标题 380ms 弹出摘要卡片与缩略图，不触发已读上报。", makeSwitch(cfg.reading.postPreview, (v) => updateConfig({ reading: { postPreview: v } }))),
      makeCard("折叠超长回复", "超过设定高度的回复先收起并渐隐，主帖（#1）不折叠。", makeSwitch(cfg.reading.collapseReplies, (v) => updateConfig({ reading: { collapseReplies: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "折叠阈值高度（px）" }),
          heightInput
        ])
      ]),
      makeCard("楼层号与楼主筛选", "显示可点击复制链接的 #N 楼层号、楼主徽章及原生跨页「只看楼主」按钮。", null, [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "显示楼层号（#N）" }),
          makeSwitch(cfg.reading.floorNumbers, (v) => updateConfig({ reading: { floorNumbers: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "显示楼主徽章与「只看楼主」" }),
          makeSwitch(cfg.reading.opFilter, (v) => updateConfig({ reading: { opFilter: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "相对时间悬停显示中文完整时间" }),
          makeSwitch(cfg.reading.fullTimeTooltip, (v) => updateConfig({ reading: { fullTimeTooltip: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "列表帖子在新标签页打开" }),
          makeSwitch(cfg.reading.openInNewTab, (v) => updateConfig({ reading: { openInNewTab: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "自动滚屏阅读速度（px/s）" }),
          (() => {
            const sp = el("input", {
              type: "number",
              className: "input input-sm",
              min: 10,
              max: 240,
              step: 10,
              value: cfg.reading.autoScrollSpeed
            });
            sp.addEventListener("change", () => {
              updateConfig({ reading: { autoScrollSpeed: Number(sp.value) || 40 } });
            });
            return sp;
          })()
        ])
      ])
    ];
  }
  function renderPeople(cfg) {
    const kwArea = el("textarea", {
      className: "textarea",
      placeholder: "每行一个关键词，忽略大小写；写成 /正则/ 按正则匹配",
      value: cfg.people.keywords.join(`
`)
    });
    const userArea = el("textarea", {
      className: "textarea",
      placeholder: "每行一个精确用户名（不含 @）",
      value: cfg.people.blockedUsers.join(`
`)
    });
    const saveFilterLists = () => {
      const keywords = kwArea.value.split(`
`).map((s) => s.trim()).filter(Boolean);
      const blockedUsers = userArea.value.split(`
`).map((s) => s.trim().replace(/^@/, "")).filter(Boolean);
      updateConfig({ people: { keywords, blockedUsers } });
      showToast("屏蔽规则已保存并生效", "success");
    };
    const notes = Object.entries(getUserNotes());
    return [
      makeCard("关键词与用户屏蔽", "作用于列表、今日热门与回复楼层；仅通过样式隐藏/折叠，绝不破坏 Discourse 页面结构。", makeSwitch(cfg.people.filterEnabled, (v) => updateConfig({ people: { filterEnabled: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "处理方式" }),
          makeSegmented([
            ["hide", "隐藏"],
            ["collapse", "折叠"]
          ], cfg.people.filterMode, (v) => updateConfig({ people: { filterMode: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "同时过滤回复楼层" }),
          makeSwitch(cfg.people.filterReplies, (v) => updateConfig({ people: { filterReplies: v } }))
        ]),
        el("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, [
          el("span", { className: "field-label", textContent: "屏蔽关键词（每行一条）" }),
          kwArea
        ]),
        el("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, [
          el("span", { className: "field-label", textContent: "屏蔽用户（每行一个）" }),
          userArea
        ]),
        el("div", { className: "btn-row" }, [
          el("button", { type: "button", className: "btn btn-primary", textContent: "保存规则", onClick: saveFilterLists }),
          el("button", {
            type: "button",
            className: "btn",
            textContent: "打开快捷屏蔽",
            onClick: () => {
              closeSettings();
              openQuickBlock();
            }
          })
        ])
      ]),
      makeCard("活跃度与信任等级标签", "仅在用户名进入视口时低频按需拉取（缓存 7 天）。标记：新号 / 潜水 / 话痨 / 肝帝。", makeSwitch(cfg.people.activityTagsEnabled, (v) => updateConfig({ people: { activityTagsEnabled: v } })), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "同时显示信任等级（TL0–TL4）" }),
          makeSwitch(cfg.people.showTrustLevel, (v) => updateConfig({ people: { showTrustLevel: v } }))
        ])
      ]),
      makeCard("用户备注", "仅保存在本机，帖子楼层用户名旁显示备注胶囊，悬停可快速添加或修改。", makeSwitch(cfg.people.userNotesEnabled, (v) => updateConfig({ people: { userNotesEnabled: v } })), notes.length > 0 ? [
        el("div", { className: "notes-list" }, notes.map(([u, n]) => el("div", { className: "note-item" }, [
          el("span", { className: "note-user", textContent: `@${u}` }),
          el("span", { className: "note-val", textContent: n }),
          el("button", {
            type: "button",
            className: "chip-del",
            textContent: "删除",
            onClick: () => {
              setUserNote(u, "");
              renderModal();
            }
          })
        ])))
      ] : [el("div", { className: "card-desc", textContent: "暂无本地备注记录" })])
    ];
  }
  function renderTools(cfg) {
    const cooldownUntil = scheduler.getCooldownUntil();
    const inCooldown = cooldownUntil > Date.now();
    const cooldownSec = inCooldown ? Math.ceil((cooldownUntil - Date.now()) / 1000) : 0;
    const jsonBox = el("textarea", {
      className: "textarea",
      placeholder: "粘贴导出的配置 JSON 后点击「导入配置」"
    });
    const makeRbInput = (key, min, max, step = 100) => {
      const inp = el("input", {
        type: "number",
        className: "input input-sm",
        min,
        max,
        step,
        value: cfg.readBoost[key]
      });
      inp.addEventListener("change", () => {
        updateConfig({ readBoost: { [key]: Number(inp.value) } });
      });
      return inp;
    };
    return [
      makeCard("ReadBoost 已读加速（整合自 LINUXDO ReadBoost v2.2）", "向 /topics/timings 分批提交阅读时长。请适度使用，遇 429 自动中止；切换页面自动停止。", el("button", {
        type: "button",
        className: "btn btn-primary",
        textContent: "开始 / 停止",
        onClick: () => {
          closeSettings();
          startReadBoost();
        }
      }), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "进入帖子页自动开始" }),
          makeSwitch(cfg.readBoost.autoStart, (v) => updateConfig({ readBoost: { autoStart: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "从当前浏览楼层开始" }),
          makeSwitch(cfg.readBoost.startFromCurrent, (v) => updateConfig({ readBoost: { startFromCurrent: v } }))
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "基础延迟 / 随机延迟（ms）" }),
          el("div", { className: "btn-row" }, [
            makeRbInput("baseDelay", 500, 30000, 100),
            makeRbInput("randomDelayRange", 0, 15000, 100)
          ])
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "单批楼层 最小 / 最大" }),
          el("div", { className: "btn-row" }, [
            makeRbInput("minReqSize", 1, 50, 1),
            makeRbInput("maxReqSize", 1, 80, 1)
          ])
        ]),
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "单楼时长 最小 / 最大（ms）" }),
          el("div", { className: "btn-row" }, [
            makeRbInput("minReadTime", 200, 30000, 100),
            makeRbInput("maxReadTime", 200, 60000, 100)
          ])
        ])
      ]),
      makeCard("网络请求调度", "控制后台补全（热榜、用户资料、我的回复、悬停预览）的并发与最小间隔。遇到 429 自动指数退避冷却。", el("span", {
        className: `status-pill${inCooldown ? " is-warn" : ""}`,
        textContent: inCooldown ? `冷却中 (${cooldownSec}s)` : "运行正常"
      }), [
        el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "请求节奏" }),
          makeSegmented([
            ["standard", "标准"],
            ["gentle", "稳妥"],
            ["slow", "最慢"]
          ], cfg.tools.requestPace, (v) => updateConfig({ tools: { requestPace: v } }))
        ]),
        inCooldown ? el("div", { className: "field-row" }, [
          el("span", { className: "field-label", textContent: "手动解除冷却（仅在确认站点恢复后）" }),
          el("button", {
            type: "button",
            className: "btn",
            textContent: "解除冷却",
            onClick: () => {
              scheduler.clearCooldown();
              renderModal();
            }
          })
        ]) : null
      ]),
      makeCard("配置导入 / 导出与缓存管理", "导出包含主题偏好、屏蔽规则、已读记录、最近浏览与用户备注。", null, [
        el("div", { className: "btn-row" }, [
          el("button", {
            type: "button",
            className: "btn btn-primary",
            textContent: "导出配置到文本框",
            onClick: () => {
              jsonBox.value = exportAllData();
              jsonBox.select();
              showToast("已生成导出 JSON，可复制保存", "success");
            }
          }),
          el("button", {
            type: "button",
            className: "btn",
            textContent: "下载备份 JSON",
            onClick: () => {
              const blob = new Blob([exportAllData()], { type: "application/json;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = el("a", { href: url, download: "linuxdo-max-backup.json" });
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
          }),
          el("button", {
            type: "button",
            className: "btn",
            textContent: "导入文本框 JSON",
            onClick: () => {
              const res = importAllData(jsonBox.value);
              if (res.ok) {
                showToast("导入成功，设置已即时生效", "success");
                renderModal();
              } else {
                showToast(res.error, "error");
              }
            }
          })
        ]),
        jsonBox,
        el("div", { className: "btn-row" }, [
          el("button", {
            type: "button",
            className: "btn",
            textContent: "清空热榜与资料缓存",
            onClick: () => {
              clearAllCaches();
              showToast("已清空全部缓存", "success");
            }
          }),
          el("button", {
            type: "button",
            className: "btn btn-danger",
            textContent: "重置全部设置",
            onClick: () => {
              resetConfig();
              showToast("已恢复默认设置", "success");
              renderModal();
            }
          })
        ])
      ])
    ];
  }
  function renderAbout() {
    return [
      makeCard("关于 Linux.do Max", "一体化整合 NodeSeek Max（sb.sb 极简双栏主题）+ linux.do 小助手（Connect / Credit / CDK / 排名 / 滚屏 / 灰度）+ LINUXDO ReadBoost，安装本脚本后可关闭上述重复旧脚本。", null, [
        el("div", { className: "about-kv" }, [
          el("span", { className: "field-label", textContent: "当前版本" }),
          el("span", { textContent: `v${META.version}` })
        ]),
        el("div", { className: "about-kv" }, [
          el("span", { className: "field-label", textContent: "兼容性" }),
          el("span", { textContent: "不劫持全局 fetch / XHR，与 ReadBoost 等脚本共存" })
        ]),
        el("div", { className: "about-kv" }, [
          el("span", { className: "field-label", textContent: "打开设置面板" }),
          el("span", { className: "shortcut", textContent: "Alt + ," })
        ]),
        el("div", { className: "about-kv" }, [
          el("span", { className: "field-label", textContent: "快捷屏蔽管理" }),
          el("span", { className: "shortcut", textContent: "Alt + B" })
        ]),
        el("div", { className: "about-kv" }, [
          el("span", { className: "field-label", textContent: "已读帖子数量" }),
          el("span", { textContent: `${getReadPosts().length} / 5000` })
        ])
      ])
    ];
  }
  function renderModal() {
    ensureHost2();
    syncDarkAttr2();
    const prev = shadowRoot2.querySelector(".backdrop");
    if (prev)
      prev.remove();
    if (!isOpen2)
      return;
    const cfg = getConfig();
    let content = [];
    if (activeTab === "appearance")
      content = renderAppearance(cfg);
    else if (activeTab === "reading")
      content = renderReading(cfg);
    else if (activeTab === "people")
      content = renderPeople(cfg);
    else if (activeTab === "tools")
      content = renderTools(cfg);
    else
      content = renderAbout();
    const backdrop = el("div", {
      className: "backdrop",
      onClick: (e) => {
        if (e.target === backdrop)
          closeSettings();
      }
    }, el("div", { className: "dialog", role: "dialog", "aria-label": "Linux.do Max 设置" }, [
      el("div", { className: "header" }, [
        el("div", { className: "brand" }, [
          el("div", { className: "brand-mark" }, [
            el("img", { src: META.icon, width: 26, height: 26, alt: "Linux.do Max" })
          ]),
          el("span", { className: "brand-title", textContent: "Linux.do Max" }),
          el("span", { className: "brand-ver", textContent: `v${META.version}` })
        ]),
        el("button", {
          type: "button",
          className: "close-btn",
          title: "关闭 (Esc)",
          innerHTML: ICONS.close,
          onClick: closeSettings
        })
      ]),
      el("div", { className: "tabs" }, TABS.map(([id, label]) => el("button", {
        type: "button",
        className: `tab-btn${activeTab === id ? " is-active" : ""}`,
        textContent: label,
        onClick: () => {
          activeTab = id;
          renderModal();
        }
      }))),
      el("div", { className: "body" }, content),
      el("div", { className: "footer" }, [
        el("span", { textContent: "所有更改实时生效并保存在本机" }),
        el("span", null, [
          el("span", { className: "shortcut", textContent: "Alt + ," }),
          " 设置 · ",
          el("span", { className: "shortcut", textContent: "Alt + B" }),
          " 屏蔽"
        ])
      ])
    ]));
    shadowRoot2.appendChild(backdrop);
  }
  function openSettings(tab) {
    if (tab && TABS.some(([id]) => id === tab))
      activeTab = tab;
    isOpen2 = true;
    renderModal();
  }
  function closeSettings() {
    isOpen2 = false;
    if (shadowRoot2) {
      const prev = shadowRoot2.querySelector(".backdrop");
      if (prev)
        prev.remove();
    }
  }
  function syncThemeToggleIcon() {
    const btn = document.querySelector(".ldmax-theme-toggle-btn");
    if (!btn)
      return;
    const isDark = document.documentElement.dataset.ldmaxDark === "1";
    btn.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    btn.title = isDark ? "切换为浅色模式" : "切换为深色模式";
  }
  function mountHeaderButtons() {
    const iconsList = document.querySelector(".d-header .icons");
    if (!iconsList || iconsList.querySelector(".ldmax-header-wrap"))
      return;
    const makeLi = (cls, btnCls, title, icon, onClick) => el("li", { className: `header-dropdown-toggle ${cls}` }, [
      el("button", {
        type: "button",
        className: `ldmax-header-btn icon btn-flat ${btnCls}`,
        title,
        innerHTML: icon,
        onClick
      })
    ]);
    const isDark = document.documentElement.dataset.ldmaxDark === "1";
    const dockLi = makeLi("ldmax-dock-trigger", "", "今日热门与最近浏览", ICONS.panelRight, () => toggleDockDrawer());
    const blockLi = makeLi("ldmax-block-trigger", "", "快捷屏蔽 (Alt+B)", ICONS.filter, toggleQuickBlock);
    const themeLi = makeLi("ldmax-theme-trigger", "ldmax-theme-toggle-btn", isDark ? "切换为浅色模式" : "切换为深色模式", isDark ? ICONS.sun : ICONS.moon, () => {
      const nextDark = document.documentElement.dataset.ldmaxDark !== "1";
      updateConfig({ theme: { colorMode: nextDark ? "dark" : "light" } });
      syncThemeToggleIcon();
    });
    const settingsLi = makeLi("ldmax-header-wrap", "", "Linux.do Max 设置 (Alt+,)", ICONS.settings, () => openSettings());
    iconsList.prepend(settingsLi);
    iconsList.prepend(themeLi);
    iconsList.prepend(blockLi);
    iconsList.prepend(dockLi);
  }
  function initSettingsUI() {
    mountHeaderButtons();
    if (typeof GM_registerMenuCommand === "function") {
      GM_registerMenuCommand("打开 Linux.do Max 设置", () => openSettings());
      GM_registerMenuCommand("快捷屏蔽管理", () => openQuickBlock());
      GM_registerMenuCommand("切换热榜 / 最近浏览抽屉", () => toggleDockDrawer());
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen2) {
        closeSettings();
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey)
        return;
      if (e.key === "," || e.code === "Comma") {
        e.preventDefault();
        if (isOpen2)
          closeSettings();
        else
          openSettings();
      } else if (e.key.toLowerCase() === "b" || e.code === "KeyB") {
        e.preventDefault();
        toggleQuickBlock();
      }
    });
    return {
      refresh() {
        mountHeaderButtons();
        syncThemeToggleIcon();
        syncDarkAttr2();
        if (isOpen2)
          renderModal();
      },
      onDom: mountHeaderButtons
    };
  }

  // src/index.js
  var HOST = typeof location !== "undefined" ? location.hostname : "";
  if (HOST === "credit.linux.do" || HOST === "cdk.linux.do") {
    runSubsiteSync(HOST);
  } else {
    applyEarlyTheme(getConfig());
    onReady(bootstrap);
  }
  function bootstrap() {
    startLifecycle();
    const modules = [
      initTheme(),
      initTopbarNav(),
      initLeftCategories(),
      initAccountHub(),
      initReadPosts(),
      initListEnhance(),
      initContentFilter(),
      initReadingEnhance(),
      initCollapseReplies(),
      initMyReplies(),
      initPostPreview(),
      initUserNotes(),
      initActivityTags(),
      initExportMarkdown(),
      initAutoScroll(),
      initReadBoost(),
      initSidebarDock(),
      initSettingsUI()
    ];
    onRouteChange(() => {
      for (const m of modules) {
        try {
          m?.onRoute?.();
        } catch {}
      }
    });
    onDomUpdate(() => {
      for (const m of modules) {
        try {
          m?.onDom?.();
        } catch {}
      }
    });
    subscribeConfig(() => {
      for (const m of modules) {
        try {
          m?.refresh?.();
        } catch {}
      }
    });
  }
})();
