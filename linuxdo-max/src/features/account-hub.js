import { ICONS, el } from '../core/dom.js';
import { getCurrentUsername, getPreloadedCurrentUser, setDetectedUsername } from '../core/lifecycle.js';
import { fetchDiscourseJson, gmFetch } from '../core/request.js';
import { KEYS, getCache, getConfig, gmGet, gmSet, setCache } from '../core/storage.js';
import { SUBSITE_CACHE_TTL, normalizeCdkPayload, normalizeCreditPayload } from './subsite-sync.js';

export const LIKE_LIMITS = { 0: 50, 1: 50, 2: 75, 3: 100, 4: 150 };
const DAY_MS = 86_400_000;
const USER_TTL = 15 * 60 * 1000;
const CONNECT_TTL = 20 * 60 * 1000;
const CREDIT_TTL = SUBSITE_CACHE_TTL;
const CDK_TTL = SUBSITE_CACHE_TTL;
const RANK_TTL = 20 * 60 * 1000;

const state = {
  username: '',
  avatarUrl: '',
  trustLevel: null,
  topicCount: 0,
  postCount: 0,
  connect: null, // { levelText, metCount, totalCount, requirements, authRequired }
  credit: null, // { balance, communityBalance, remainQuota, totalReceive, totalPayment, authRequired }
  creditDaily: null, // array
  cdk: null, // { score, authRequired }
  rank: null, // { allPos, allScore, dailyPos, dailyScore }
  loading: false,
};

const listeners = new Set();
function emitChange() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch {}
  }
}

export function onAccountUpdate(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function stripTags(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 解析 connect.linux.do HTML（纯正则解析，兼容浏览器与 Bun 单测）。
 * 优先解析新版 tl3-ring / tl3-bar-item / tl3-quota-card / tl3-veto-item，
 * 无匹配时回退至旧版 <table> 表格结构。
 */
export function parseConnectProgressHtml(html) {
  const src = String(html || '');
  if (!src.trim()) return null;

  const titleMatch = src.match(/<h[1-3][^>]*>([^<]*(?:信任级别|Trust Level|TL\s*\d)[^<]*)<\/h[1-3]>/i);
  const levelText = titleMatch ? stripTags(titleMatch[1]) : '升级进度';

  const requirements = [];

  // 1. 新版环形图 .tl3-ring
  for (const m of src.matchAll(/<div[^>]*class="[^"]*\btl3-ring\b[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?=<div[^>]*class="[^"]*\btl3-(?:ring|bar|quota|veto)|<\/div>)/gi)) {
    const chunk = m[1];
    const label = stripTags(chunk.match(/class="[^"]*tl3-ring-label[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
    const current = stripTags(chunk.match(/class="[^"]*tl3-ring-current[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
    const targetRaw = stripTags(chunk.match(/class="[^"]*tl3-ring-target[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
    const required = targetRaw.replace(/^[\s/]+/, '').trim();
    const isMet = /class="[^"]*tl3-ring-circle[^"]*\bmet\b[^"]*"/i.test(chunk);
    if (label && current) {
      requirements.push({ name: label, current, required, isMet });
    }
  }

  // 2. 新版条形图 .tl3-bar-item
  for (const m of src.matchAll(/<div[^>]*class="[^"]*\btl3-bar-item\b[^"]*"[^>]*>([\s\S]*?)(?=<div[^>]*class="[^"]*\btl3-(?:bar-item|quota-card|veto-item)|<\/section>|<\/div>\s*<\/div>)/gi)) {
    const chunk = m[1];
    const label = stripTags(chunk.match(/class="[^"]*tl3-bar-label[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
    const numsMatch = chunk.match(/class="([^"]*tl3-bar-nums[^"]*)"[^>]*>([\s\S]*?)<\//i);
    if (label && numsMatch) {
      const numsText = stripTags(numsMatch[2]);
      const parts = numsText.split('/').map((s) => s.trim());
      requirements.push({
        name: label,
        current: parts[0] || numsText,
        required: parts[1] || '',
        isMet: /\bmet\b/.test(numsMatch[1]),
      });
    }
  }

  // 3. 新版配额卡片 .tl3-quota-card
  for (const m of src.matchAll(/<div[^>]*class="([^"]*\btl3-quota-card\b[^"]*)"[^>]*>([\s\S]*?)<\/div>/gi)) {
    const cls = m[1];
    const chunk = m[2];
    const label = stripTags(chunk.match(/class="[^"]*tl3-quota-label[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
    const numsText = stripTags(chunk.match(/class="[^"]*tl3-quota-nums[^"]*"[^>]*>([\s\S]*?)<\//i)?.[1]);
    if (label && numsText) {
      const parts = numsText.split('/').map((s) => s.trim());
      requirements.push({
        name: label,
        current: parts[0] || numsText,
        required: parts[1] || '',
        isMet: /\bmet\b/.test(cls),
      });
    }
  }

  // 4. 旧版 <table> 回退
  if (requirements.length === 0) {
    for (const tr of src.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const rowHtml = tr[1];
      const cells = [...rowHtml.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/gi)];
      if (cells.length >= 3) {
        const name = stripTags(cells[0][2]);
        const current = stripTags(cells[1][2]);
        const required = stripTags(cells[2][2]);
        const isMet =
          /text-green|status-met|\bmet\b|✓|✅|达标/i.test(rowHtml) &&
          !/text-red|status-unmet|未达标|✗|❌/i.test(rowHtml);
        if (name && current) {
          requirements.push({ name, current, required, isMet });
        }
      }
    }
  }

  if (requirements.length === 0) return null;
  const metCount = requirements.filter((r) => r.isMet).length;
  return {
    levelText,
    metCount,
    totalCount: requirements.length,
    requirements,
  };
}

/**
 * 按信任等级 TL0–TL4 计算过去 24 小时已用赞数与剩余额度。
 */
export function computeLikeQuota(timestamps, trustLevel = 1, nowMs = Date.now()) {
  const cutoff = nowMs - DAY_MS;
  const valid = (Array.isArray(timestamps) ? timestamps : []).filter(
    (ts) => typeof ts === 'number' && ts >= cutoff && ts <= nowMs + 60_000,
  );
  const tl = Number.isInteger(trustLevel) ? Math.max(0, Math.min(4, trustLevel)) : 1;
  const limit = LIKE_LIMITS[tl] ?? 50;
  return {
    used: valid.length,
    limit,
    remaining: Math.max(0, limit - valid.length),
  };
}

function getLikesTimestamps() {
  const list = gmGet(KEYS.LIKES_LOG, []);
  return Array.isArray(list) ? list : [];
}

function recordLikeTimestamp() {
  const now = Date.now();
  const pruned = getLikesTimestamps().filter((ts) => typeof ts === 'number' && now - ts < DAY_MS);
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
  if (user) state.username = user;

  const uCache = user ? getCache(`acct_user:${user.toLowerCase()}`) : null;
  if (uCache) {
    state.avatarUrl = uCache.avatarUrl || '';
    state.trustLevel = uCache.trustLevel;
    state.topicCount = uCache.topicCount || 0;
    state.postCount = uCache.postCount || 0;
  }
  const cCache = getCache('acct_connect');
  if (cCache) state.connect = cCache;
  const crCache = getCache('acct_credit');
  if (crCache) state.credit = crCache;
  const cdkCache = getCache('acct_cdk');
  if (cdkCache) state.cdk = cdkCache;
  const rCache = getCache('acct_rank');
  if (rCache) state.rank = rCache;
}

function formatAvatarUrl(template, size = 96) {
  if (!template) return '';
  const url = template.replace('{size}', String(size));
  return /^https?:\/\//i.test(url) ? url : `https://linux.do${url.startsWith('/') ? '' : '/'}${url}`;
}

export async function refreshAccountData(force = false) {
  const cfg = getConfig().sidebar;
  if (!cfg.accountCardEnabled) return;
  if (state.loading && !force) return;
  state.loading = true;

  let username = getCurrentUsername();
  if (!username) {
    // 同步 DOM / preload 均未拿到时，回退 Discourse 原生 /session/current.json
    try {
      const sess = await fetchDiscourseJson('/session/current.json', { priority: 'high' });
      const cu = sess?.current_user;
      if (cu?.username) {
        username = String(cu.username).trim();
        setDetectedUsername(username);
        if (cu.avatar_template) state.avatarUrl = formatAvatarUrl(cu.avatar_template, 96);
        if (Number.isInteger(cu.trust_level)) state.trustLevel = cu.trust_level;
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

  // 1. 当前用户基础信息（同源）
  const uKey = `acct_user:${username.toLowerCase()}`;
  if (force || !getCache(uKey)) {
    tasks.push(
      fetchDiscourseJson(`/u/${encodeURIComponent(username)}.json`, { priority: 'normal' })
        .then((data) => {
          const u = data?.user;
          if (!u) return;
          const payload = {
            avatarUrl: formatAvatarUrl(u.avatar_template, 96),
            trustLevel: Number.isInteger(u.trust_level) ? u.trust_level : null,
            topicCount: u.topic_count ?? 0,
            postCount: u.post_count ?? 0,
          };
          state.avatarUrl = payload.avatarUrl;
          state.trustLevel = payload.trustLevel;
          state.topicCount = payload.topicCount;
          state.postCount = payload.postCount;
          setCache(uKey, payload, USER_TTL);
        })
        .catch(() => {}),
    );
  }

  // 2. Connect 升级进度（跨子域）
  if (cfg.showConnect && (force || !getCache('acct_connect'))) {
    tasks.push(
      gmFetch('https://connect.linux.do/', {
        headers: { Accept: 'text/html' },
        responseType: 'text',
      }).then((res) => {
        if (res.authRequired) {
          state.connect = { authRequired: true };
          return;
        }
        if (res.ok) {
          const parsed = parseConnectProgressHtml(res.text);
          if (parsed) {
            state.connect = { ...parsed, authRequired: false };
            setCache('acct_connect', state.connect, CONNECT_TTL);
          }
        }
      }),
    );
  }

  // 3. Credit 积分（补齐 Origin/Referer；若子站已通过顶层标签页同步且未强刷则直接复用）
  if (cfg.showCredit && (force || !getCache('acct_credit'))) {
    tasks.push(
      gmFetch('https://credit.linux.do/api/v1/oauth/user-info', {
        headers: {
          Accept: 'application/json',
          Origin: 'https://credit.linux.do',
          Referer: 'https://credit.linux.do/home',
        },
        responseType: 'json',
      }).then((res) => {
        if (res.authRequired) {
          state.credit = { authRequired: true };
          return;
        }
        const payload = res.ok ? normalizeCreditPayload(res.data) : null;
        if (payload) {
          state.credit = payload;
          setCache('acct_credit', payload, CREDIT_TTL);
        }
      }),
    );
  }

  // 4. CDK 分数（补齐 Origin/Referer）
  if (cfg.showCdk && (force || !getCache('acct_cdk'))) {
    tasks.push(
      gmFetch('https://cdk.linux.do/api/v1/oauth/user-info', {
        headers: {
          Accept: 'application/json',
          Origin: 'https://cdk.linux.do',
          Referer: 'https://cdk.linux.do/dashboard',
        },
        responseType: 'json',
      }).then((res) => {
        if (res.authRequired) {
          state.cdk = { authRequired: true };
          return;
        }
        const payload = res.ok ? normalizeCdkPayload(res.data) : null;
        if (payload) {
          state.cdk = payload;
          setCache('acct_cdk', payload, CDK_TTL);
        }
      }),
    );
  }

  // 5. 排名（同源）
  if (cfg.showRanking && (force || !getCache('acct_rank'))) {
    tasks.push(
      Promise.allSettled([
        fetchDiscourseJson('/leaderboard/1?period=all', { priority: 'low' }),
        fetchDiscourseJson('/leaderboard/1?period=daily', { priority: 'low' }),
      ]).then(([allRes, dailyRes]) => {
        const allP = allRes.status === 'fulfilled' ? allRes.value?.personal : null;
        const dailyP = dailyRes.status === 'fulfilled' ? dailyRes.value?.personal : null;
        if (allP || dailyP) {
          state.rank = {
            allPos: allP?.position || allP?.user?.position || '-',
            allScore: allP?.user?.total_score || 0,
            dailyPos: dailyP?.position || dailyP?.user?.position || '-',
            dailyScore: dailyP?.user?.total_score || 0,
          };
          setCache('acct_rank', state.rank, RANK_TTL);
        }
      }),
    );
  }

  await Promise.allSettled(tasks);
  state.loading = false;
  emitChange();
}

export function openConnectDetailModal() {
  const existing = document.getElementById('ldmax-connect-modal');
  if (existing) existing.remove();
  const c = state.connect;
  const close = () => backdrop.remove();

  const body =
    c && Array.isArray(c.requirements) && c.requirements.length > 0
      ? el(
          'div',
          { className: 'ldmax-modal-list' },
          c.requirements.map((r) =>
            el('div', { className: 'ldmax-req-row' }, [
              el('span', { textContent: r.name }),
              el('span', {
                className: `ldmax-req-badge ${r.isMet ? 'is-met' : 'is-unmet'}`,
                textContent: r.required ? `${r.current} / ${r.required}` : r.current,
              }),
            ]),
          ),
        )
      : el('p', {
          className: 'ldmax-dock-empty',
          textContent: c?.authRequired
            ? '请先点击下方按钮前往 connect.linux.do 完成登录后再刷新。'
            : '暂无升级进度数据，请点击刷新或直接前往 Connect 查看。',
        });

  const backdrop = el(
    'div',
    {
      id: 'ldmax-connect-modal',
      className: 'ldmax-modal-backdrop ldmax-ignore-mutation',
      onClick: (e) => {
        if (e.target === backdrop) close();
      },
    },
    el('div', { className: 'ldmax-modal ldmax-ignore-mutation' }, [
      el('div', { className: 'ldmax-modal-head' }, [
        el('div', { className: 'ldmax-modal-title', textContent: c?.levelText || 'Connect 升级进度' }),
        el('button', { type: 'button', className: 'ldmax-icon-mini', innerHTML: ICONS.close, onClick: close }),
      ]),
      body,
      el('div', { className: 'ldmax-modal-actions' }, [
        el('a', {
          className: 'ldmax-btn',
          href: 'https://connect.linux.do/',
          target: '_blank',
          rel: 'noopener noreferrer',
          textContent: '打开 Connect',
        }),
        el('button', {
          type: 'button',
          className: 'ldmax-btn ldmax-btn-primary',
          textContent: '刷新数据',
          onClick: async () => {
            await refreshAccountData(true);
            close();
            openConnectDetailModal();
          },
        }),
      ]),
    ]),
  );
  document.body.appendChild(backdrop);
}

export async function openCreditDetailModal() {
  const existing = document.getElementById('ldmax-credit-modal');
  if (existing) existing.remove();
  const cr = state.credit;
  const close = () => backdrop.remove();

  const dailyWrap = el('div', { className: 'ldmax-modal-list', style: { marginTop: '10px' } }, [
    el('div', { className: 'ldmax-dock-empty', textContent: cr?.authRequired ? '请先登录 credit.linux.do' : '正在拉取近 7 日明细…' }),
  ]);

  const summary =
    cr && !cr.authRequired
      ? el('div', { className: 'ldmax-modal-list' }, [
          el('div', { className: 'ldmax-req-row' }, [
            el('span', { textContent: '可用 Credit' }),
            el('strong', { textContent: String(cr.balance) }),
          ]),
          el('div', { className: 'ldmax-req-row' }, [
            el('span', { textContent: '社区余额' }),
            el('strong', { textContent: String(cr.communityBalance) }),
          ]),
          el('div', { className: 'ldmax-req-row' }, [
            el('span', { textContent: '今日剩余额度' }),
            el('strong', { textContent: String(cr.remainQuota) }),
          ]),
          el('div', { className: 'ldmax-req-row' }, [
            el('span', { textContent: '累计收入 / 支出' }),
            el('span', { textContent: `${cr.totalReceive} / ${cr.totalPayment}` }),
          ]),
        ])
      : null;

  const backdrop = el(
    'div',
    {
      id: 'ldmax-credit-modal',
      className: 'ldmax-modal-backdrop ldmax-ignore-mutation',
      onClick: (e) => {
        if (e.target === backdrop) close();
      },
    },
    el('div', { className: 'ldmax-modal ldmax-ignore-mutation' }, [
      el('div', { className: 'ldmax-modal-head' }, [
        el('div', { className: 'ldmax-modal-title', textContent: 'Credit 积分详情' }),
        el('button', { type: 'button', className: 'ldmax-icon-mini', innerHTML: ICONS.close, onClick: close }),
      ]),
      summary,
      dailyWrap,
      el('div', { className: 'ldmax-modal-actions' }, [
        el('a', {
          className: 'ldmax-btn',
          href: 'https://credit.linux.do/home',
          target: '_blank',
          rel: 'noopener noreferrer',
          textContent: '打开 Credit',
        }),
        el('button', { type: 'button', className: 'ldmax-btn ldmax-btn-primary', textContent: '关闭', onClick: close }),
      ]),
    ]),
  );
  document.body.appendChild(backdrop);

  if (cr && !cr.authRequired) {
    const res = await gmFetch('https://credit.linux.do/api/v1/dashboard/stats/daily?days=7', {
      headers: { Accept: 'application/json', Referer: 'https://credit.linux.do/home' },
      responseType: 'json',
    });
    dailyWrap.innerHTML = '';
    const rows = Array.isArray(res.data?.data) ? res.data.data : [];
    if (rows.length === 0) {
      dailyWrap.appendChild(el('div', { className: 'ldmax-dock-empty', textContent: '暂无近 7 日统计记录' }));
    } else {
      for (const row of rows.slice(-7).reverse()) {
        const label = row.date || row.day || '-';
        const inc = row.income ?? row.receive ?? 0;
        const exp = row.expense ?? row.payment ?? 0;
        dailyWrap.appendChild(
          el('div', { className: 'ldmax-req-row' }, [
            el('span', { textContent: String(label) }),
            el('span', { textContent: `+${inc} / -${exp}` }),
          ]),
        );
      }
    }
  }
}

export function getAccountSnapshot() {
  const likes = computeLikeQuota(getLikesTimestamps(), state.trustLevel ?? 1);
  return { ...state, likes };
}

export function initAccountHub() {
  loadCachedState();

  // 监听手动点赞按钮，维护本地 24h 滚动点赞计数器
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const likeBtn = target.closest(
        'button.toggle-like, button.discourse-reactions-reaction-button, button[data-reaction="heart"]',
      );
      if (likeBtn && !likeBtn.classList.contains('has-like')) {
        recordLikeTimestamp();
      }
    },
    true,
  );

  const syncOnReturn = () => {
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    if (!getConfig().sidebar.accountCardEnabled) return;
    const prevCreditOk = Boolean(state.credit && !state.credit.authRequired);
    const prevCdkOk = Boolean(state.cdk && !state.cdk.authRequired);
    const cachedCredit = getCache('acct_credit');
    const cachedCdk = getCache('acct_cdk');
    let changed = false;
    if (cachedCredit && !cachedCredit.authRequired) {
      state.credit = cachedCredit;
      changed = true;
    }
    if (cachedCdk && !cachedCdk.authRequired) {
      state.cdk = cachedCdk;
      changed = true;
    }
    if (changed) emitChange();
    if ((!prevCreditOk && !cachedCredit) || (!prevCdkOk && !cachedCdk) || state.credit?.authRequired || state.cdk?.authRequired) {
      refreshAccountData(false);
    }
  };

  document.addEventListener('visibilitychange', syncOnReturn);
  window.addEventListener('focus', syncOnReturn);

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
      if (!state.username && document.querySelector('.current-user, #toggle-current-user')) {
        const user = getCurrentUsername();
        if (user) {
          state.username = user;
          refreshAccountData(false);
        }
      }
    },
  };
}
