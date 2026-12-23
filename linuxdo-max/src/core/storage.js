export const KEYS = {
  CONFIG: 'ldmax:config',
  READ_POSTS: 'ldmax:read_posts',
  RECENT_VISITS: 'ldmax:recent_visits',
  USER_NOTES: 'ldmax:user_notes',
  MY_REPLIES_PREFIX: 'ldmax:my_replies:',
  CACHE_PREFIX: 'ldmax:cache:',
  CACHE_INDEX: 'ldmax:cache_index',
  LIKES_LOG: 'ldmax:likes_log',
};

export const READ_POSTS_LIMIT = 5000;
export const RECENT_VISITS_LIMIT = 10;

export const DEFAULT_CONFIG = {
  theme: {
    enabled: true,
    colorMode: 'site', // site | light | dark | system
    fontSize: 'site', // site | large | xlarge
    font: 'sbsb', // sbsb | inter | system
    rounded: true,
    listLayout: 'nodeseek', // nodeseek | native
    gridBg: false,
    hideWelcomeBanner: true,
    grayscale: false,
    topbarNav: true,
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
    showRanking: true,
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
    autoScrollSpeed: 40,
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
    startFromCurrent: false,
  },
  people: {
    filterEnabled: true,
    filterMode: 'hide', // hide | collapse
    filterReplies: true,
    keywords: [],
    blockedUsers: [],
    userNotesEnabled: true,
    activityTagsEnabled: true,
    showTrustLevel: true,
  },
  tools: {
    requestPace: 'gentle', // standard | gentle | slow
  },
};

const memStore = new Map();

function hasGM() {
  return typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
}

export function gmGet(key, fallback = undefined) {
  try {
    if (hasGM()) {
      const val = GM_getValue(key, fallback);
      return val === undefined ? fallback : val;
    }
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    }
  } catch {}
  return memStore.has(key) ? memStore.get(key) : fallback;
}

export function gmSet(key, value) {
  try {
    if (hasGM()) {
      GM_setValue(key, value);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(value));
      return;
    }
  } catch {}
  memStore.set(key, value);
}

export function gmDelete(key) {
  try {
    if (typeof GM_deleteValue === 'function') {
      GM_deleteValue(key);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
      return;
    }
  } catch {}
  memStore.delete(key);
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function deepMerge(base, patch) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  if (!isPlainObject(patch)) return out;
  for (const key of Object.keys(patch)) {
    const pv = patch[key];
    const bv = out[key];
    if (isPlainObject(bv) && isPlainObject(pv)) {
      out[key] = deepMerge(bv, pv);
    } else if (Array.isArray(pv)) {
      out[key] = pv.map((x) => (typeof x === 'string' ? x : x));
    } else if (pv !== undefined) {
      out[key] = pv;
    }
  }
  return out;
}

let cachedConfig = null;
const configListeners = new Set();

function normalizeConfig(raw) {
  const merged = deepMerge(DEFAULT_CONFIG, isPlainObject(raw) ? raw : {});
  if (!['site', 'light', 'dark', 'system'].includes(merged.theme.colorMode)) {
    merged.theme.colorMode = 'site';
  }
  if (!['site', 'large', 'xlarge'].includes(merged.theme.fontSize)) {
    merged.theme.fontSize = 'site';
  }
  if (!['sbsb', 'inter', 'system'].includes(merged.theme.font)) {
    merged.theme.font = 'sbsb';
  }
  if (!['nodeseek', 'native'].includes(merged.theme.listLayout)) {
    merged.theme.listLayout = 'nodeseek';
  }
  if (!['hide', 'collapse'].includes(merged.people.filterMode)) {
    merged.people.filterMode = 'hide';
  }
  if (!['standard', 'gentle', 'slow'].includes(merged.tools.requestPace)) {
    merged.tools.requestPace = 'gentle';
  }
  merged.people.keywords = Array.isArray(merged.people.keywords)
    ? [...new Set(merged.people.keywords.map((s) => String(s).trim()).filter(Boolean))]
    : [];
  merged.people.blockedUsers = Array.isArray(merged.people.blockedUsers)
    ? [...new Set(merged.people.blockedUsers.map((s) => String(s).trim()).filter(Boolean))]
    : [];
  const hotCount = Number(merged.sidebar.hotCount);
  merged.sidebar.hotCount = [5, 10, 15, 20].includes(hotCount) ? hotCount : 10;
  const collapseH = Number(merged.reading.collapseHeight);
  merged.reading.collapseHeight = Number.isFinite(collapseH)
    ? Math.max(240, Math.min(2000, Math.round(collapseH)))
    : 520;
  const scrollSpeed = Number(merged.reading.autoScrollSpeed);
  merged.reading.autoScrollSpeed = Number.isFinite(scrollSpeed)
    ? Math.max(10, Math.min(240, Math.round(scrollSpeed)))
    : 40;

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

export function reloadConfigCache() {
  cachedConfig = null;
  return getConfig();
}

export function getConfig() {
  if (!cachedConfig) {
    cachedConfig = normalizeConfig(gmGet(KEYS.CONFIG, {}));
  }
  return cachedConfig;
}

export function updateConfig(patch) {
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

export function resetConfig() {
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

export function subscribeConfig(fn) {
  configListeners.add(fn);
  return () => configListeners.delete(fn);
}

// FIFO 已读记录，上限 5000 条
export function addReadPostToList(list, topicId, limit = READ_POSTS_LIMIT) {
  const id = String(topicId);
  if (!id) return list;
  const next = Array.isArray(list) ? list.filter((x) => String(x) !== id) : [];
  next.push(id);
  if (next.length > limit) {
    return next.slice(next.length - limit);
  }
  return next;
}

export function getReadPosts() {
  const arr = gmGet(KEYS.READ_POSTS, []);
  return Array.isArray(arr) ? arr.map(String) : [];
}

export function markPostRead(topicId) {
  const id = String(topicId);
  if (!id) return getReadPosts();
  const current = getReadPosts();
  if (current.length > 0 && current[current.length - 1] === id) return current;
  const next = addReadPostToList(current, id, READ_POSTS_LIMIT);
  gmSet(KEYS.READ_POSTS, next);
  return next;
}

export function clearReadPosts() {
  gmSet(KEYS.READ_POSTS, []);
}

export function getRecentVisits() {
  const arr = gmGet(KEYS.RECENT_VISITS, []);
  return Array.isArray(arr) ? arr : [];
}

export function pushRecentVisit(entry) {
  if (!entry || !entry.id || !entry.url) return getRecentVisits();
  const id = String(entry.id);
  const current = getRecentVisits().filter((x) => x && String(x.id) !== id);
  current.unshift({
    id,
    title: String(entry.title || `帖子 #${id}`).trim(),
    url: String(entry.url),
    ts: entry.ts || Date.now(),
  });
  const next = current.slice(0, RECENT_VISITS_LIMIT);
  gmSet(KEYS.RECENT_VISITS, next);
  return next;
}

export function clearRecentVisits() {
  gmSet(KEYS.RECENT_VISITS, []);
}

export function getUserNotes() {
  const obj = gmGet(KEYS.USER_NOTES, {});
  return isPlainObject(obj) ? { ...obj } : {};
}

export function getUserNote(username) {
  if (!username) return '';
  const notes = getUserNotes();
  return notes[String(username).toLowerCase()] || '';
}

export function setUserNote(username, note) {
  if (!username) return getUserNotes();
  const key = String(username).toLowerCase();
  const notes = getUserNotes();
  const trimmed = String(note || '').trim();
  if (trimmed) {
    notes[key] = trimmed;
  } else {
    delete notes[key];
  }
  gmSet(KEYS.USER_NOTES, notes);
  return notes;
}

export function getMyReplies(username) {
  if (!username) return {};
  const obj = gmGet(`${KEYS.MY_REPLIES_PREFIX}${String(username).toLowerCase()}`, {});
  return isPlainObject(obj) ? { ...obj } : {};
}

export function saveMyReplies(username, map) {
  if (!username || !isPlainObject(map)) return;
  gmSet(`${KEYS.MY_REPLIES_PREFIX}${String(username).toLowerCase()}`, map);
}

export function getCache(key) {
  const entry = gmGet(`${KEYS.CACHE_PREFIX}${key}`, null);
  if (!entry || typeof entry !== 'object') return null;
  if (entry.expiresAt && Date.now() > entry.expiresAt) return null;
  return entry.value;
}

export function setCache(key, value, ttlMs) {
  const fullKey = `${KEYS.CACHE_PREFIX}${key}`;
  gmSet(fullKey, {
    value,
    expiresAt: ttlMs ? Date.now() + ttlMs : 0,
  });
  const idx = gmGet(KEYS.CACHE_INDEX, []);
  const list = Array.isArray(idx) ? idx : [];
  if (!list.includes(key)) {
    list.push(key);
    gmSet(KEYS.CACHE_INDEX, list);
  }
}

export function clearAllCaches() {
  const idx = gmGet(KEYS.CACHE_INDEX, []);
  if (Array.isArray(idx)) {
    for (const key of idx) {
      gmDelete(`${KEYS.CACHE_PREFIX}${key}`);
    }
  }
  gmSet(KEYS.CACHE_INDEX, []);
}

export function exportAllData() {
  return JSON.stringify(
    {
      app: 'linuxdo-max',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      config: getConfig(),
      readPosts: getReadPosts(),
      recentVisits: getRecentVisits(),
      userNotes: getUserNotes(),
    },
    null,
    2,
  );
}

export function importAllData(jsonStr) {
  if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
    return { ok: false, error: '导入内容为空' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    return { ok: false, error: `JSON 解析失败：${err.message}` };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: '数据格式不正确，需要 JSON 对象' };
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
    const cleaned = parsed.recentVisits
      .filter((x) => x && x.id && x.url)
      .slice(0, RECENT_VISITS_LIMIT);
    gmSet(KEYS.RECENT_VISITS, cleaned);
  }
  if (isPlainObject(parsed.userNotes)) {
    const cleaned = {};
    for (const [k, v] of Object.entries(parsed.userNotes)) {
      const note = String(v || '').trim();
      if (k && note) cleaned[k.toLowerCase()] = note;
    }
    gmSet(KEYS.USER_NOTES, cleaned);
  }
  return { ok: true };
}
