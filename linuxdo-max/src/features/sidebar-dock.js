import { ICONS, el } from '../core/dom.js';
import { isListPage, parseTopicUrl } from '../core/lifecycle.js';
import { fetchDiscourseJson } from '../core/request.js';
import {
  clearRecentVisits,
  getCache,
  getConfig,
  getRecentVisits,
  pushRecentVisit,
} from '../core/storage.js';
import {
  getAccountSnapshot,
  onAccountUpdate,
  openConnectDetailModal,
  openCreditDetailModal,
  refreshAccountData,
} from './account-hub.js';
import { matchContentFilter } from './content-filter.js';

const HOT_CACHE_KEY = 'hot_daily';
const HOT_CACHE_TTL = 10 * 60 * 1000;
const DOCK_BREAKPOINT = 1080;

let dockEl = null;
let backdropEl = null;
let accountCardEl = null;
let hotCardEl = null;
let recentCardEl = null;
let hotListEl = null;
let recentListEl = null;
let drawerOpen = false;
let loadingHot = false;
let lastHotTopics = [];

function shouldPinDock() {
  const cfg = getConfig().sidebar;
  if (!cfg.accountCardEnabled && !cfg.hotEnabled && !cfg.recentEnabled) return false;
  return isListPage(location.pathname) && window.innerWidth >= DOCK_BREAKPOINT;
}

function recordRecentTopic() {
  const parsed = parseTopicUrl(location.pathname);
  if (!parsed) return;
  const h1 = document.querySelector('#topic-title h1 a, #topic-title .fancy-title');
  const title = h1?.textContent?.trim() || document.title.replace(/\s*-\s*LINUX DO.*$/i, '').trim();
  if (!title) return;
  pushRecentVisit({
    id: parsed.topicId,
    title,
    url: `/t/topic/${parsed.topicId}`,
    ts: Date.now(),
  });
}

function triggerNewTopic() {
  const createBtn = document.querySelector('#create-topic, button.create');
  if (createBtn) {
    createBtn.click();
    return;
  }
  location.href = '/new-topic';
}

function renderAccountCard() {
  if (!accountCardEl) return;
  const cfg = getConfig().sidebar;
  if (!cfg.accountCardEnabled) {
    accountCardEl.style.display = 'none';
    return;
  }
  accountCardEl.style.display = '';
  accountCardEl.innerHTML = '';

  const snap = getAccountSnapshot();
  const displayName = snap.username || '未登录';
  const avatarNode = snap.avatarUrl
    ? el('img', { className: 'ldmax-acct-avatar', src: snap.avatarUrl, alt: displayName })
    : el('div', {
        className: 'ldmax-acct-avatar-fallback',
        textContent: snap.username ? snap.username[0].toUpperCase() : 'L',
      });

  const profileHref = snap.username ? `/u/${encodeURIComponent(snap.username)}` : '/login';
  const lvLabel = Number.isInteger(snap.trustLevel) ? `Lv.${snap.trustLevel}` : '未登录';

  const head = el('div', { className: 'ldmax-acct-head' }, [
    avatarNode,
    el('div', { className: 'ldmax-acct-info' }, [
      el('a', { className: 'ldmax-acct-name', href: profileHref, textContent: displayName }),
      el('span', { className: 'ldmax-acct-lv', textContent: lvLabel }),
    ]),
    el('button', {
      type: 'button',
      className: 'ldmax-icon-mini',
      title: '刷新账号与生态数据',
      innerHTML: ICONS.refresh,
      onClick: () => refreshAccountData(true),
    }),
  ]);

  const kpiItem = (label, value, muted, target) => {
    const isLink = typeof target === 'string';
    const props = isLink
      ? {
          className: 'ldmax-acct-kpi',
          href: target,
          target: target.startsWith('http') ? '_blank' : undefined,
          rel: target.startsWith('http') ? 'noopener noreferrer' : undefined,
        }
      : { className: 'ldmax-acct-kpi', onClick: target };
    return el(isLink ? 'a' : 'div', props, [
      el('span', { className: 'ldmax-acct-kpi-label', textContent: label }),
      el('span', {
        className: `ldmax-acct-kpi-val${muted ? ' is-muted' : ''}`,
        textContent: String(value),
      }),
    ]);
  };

  const creditVal = snap.credit?.authRequired
    ? '登录'
    : snap.credit?.balance !== undefined
      ? String(snap.credit.balance)
      : '--';
  const cdkVal = snap.cdk?.authRequired
    ? '登录'
    : snap.cdk?.score !== undefined
      ? String(snap.cdk.score)
      : '--';
  const connectVal = snap.connect?.authRequired
    ? '登录'
    : snap.connect?.totalCount
      ? `${snap.connect.metCount}/${snap.connect.totalCount}`
      : '--';
  const rankVal = snap.rank?.allPos && snap.rank.allPos !== '-' ? `#${snap.rank.allPos}` : '--';

  const creditNeedLogin = Boolean(snap.credit?.authRequired);
  const kpis = el('div', { className: 'ldmax-acct-kpis' }, [
    kpiItem(
      'Credit',
      creditVal,
      creditNeedLogin || snap.credit?.balance === undefined,
      creditNeedLogin ? 'https://credit.linux.do/home' : openCreditDetailModal,
    ),
    kpiItem(
      'CDK',
      cdkVal,
      Boolean(snap.cdk?.authRequired || snap.cdk?.score === undefined),
      'https://cdk.linux.do/dashboard',
    ),
    kpiItem('升级', connectVal, Boolean(snap.connect?.authRequired || !snap.connect?.totalCount), openConnectDetailModal),
    kpiItem('排名', rankVal, rankVal === '--', '/leaderboard/1'),
  ]);

  // 给需要登录的指标补充直观悬停提示
  if (creditNeedLogin) {
    kpis.children[0].setAttribute('title', '点击打开 credit.linux.do，登录后切回本页自动同步');
  }
  if (snap.cdk?.authRequired) {
    kpis.children[1].setAttribute('title', '点击打开 cdk.linux.do，登录后切回本页自动同步');
  }

  const menuItem = (iconHtml, label, target) => {
    const isFn = typeof target === 'function';
    const props = isFn
      ? { type: 'button', className: 'ldmax-acct-menu-item', onClick: target }
      : {
          className: 'ldmax-acct-menu-item',
          href: target,
          target: target.startsWith('http') ? '_blank' : undefined,
          rel: target.startsWith('http') ? 'noopener noreferrer' : undefined,
        };
    return el(isFn ? 'button' : 'a', props, [
      el('span', { className: 'ldmax-acct-menu-ico', innerHTML: iconHtml }),
      el('span', { textContent: label }),
    ]);
  };

  const baseUser = snap.username ? `/u/${encodeURIComponent(snap.username)}` : '/login';
  const menu = el('div', { className: 'ldmax-acct-menu' }, [
    menuItem(ICONS.user, '我的主页', baseUser),
    menuItem(ICONS.fileText, '我的主题', snap.username ? `${baseUser}/activity/topics` : '/login'),
    menuItem(ICONS.message, '我的回帖', snap.username ? `${baseUser}/activity/replies` : '/login'),
    menuItem(ICONS.bookmark, '我的收藏', snap.username ? `${baseUser}/activity/bookmarks` : '/login'),
    menuItem(ICONS.bell, '我的通知', snap.username ? `${baseUser}/notifications` : '/login'),
    menuItem(ICONS.heart, `今日点赞 ${snap.likes.used}/${snap.likes.limit}`, () => {}),
    menuItem(ICONS.checkSquare, '升级进度', openConnectDetailModal),
    menuItem(ICONS.sliders, '个人设置', snap.username ? `${baseUser}/preferences` : '/login'),
  ]);

  accountCardEl.appendChild(head);
  accountCardEl.appendChild(kpis);
  accountCardEl.appendChild(menu);
  accountCardEl.appendChild(
    el('button', {
      type: 'button',
      className: 'ldmax-acct-cta',
      innerHTML: `${ICONS.plus}<span>发帖</span>`,
      onClick: triggerNewTopic,
    }),
  );
}

function renderHotList(topics = lastHotTopics) {
  if (!hotListEl) return;
  const cfg = getConfig();
  const limit = cfg.sidebar.hotCount || 10;
  hotListEl.innerHTML = '';

  const filtered = (topics || [])
    .filter((t) => !matchContentFilter(t.title, '', cfg).matched)
    .slice(0, limit);
  if (filtered.length === 0) {
    hotListEl.appendChild(
      el('li', {
        className: 'ldmax-dock-empty',
        textContent: loadingHot ? '正在加载今日热门…' : '暂无可显示的热门帖子',
      }),
    );
    return;
  }

  filtered.forEach((t, idx) => {
    const rank = idx + 1;
    const href = `/t/${t.slug || 'topic'}/${t.id}`;
    // 对齐 image.jpg：右侧优先展示浏览热度
    const metric = typeof t.views === 'number' && t.views > 0 ? t.views : Math.max(0, (t.posts_count || 1) - 1);
    hotListEl.appendChild(
      el('li', { className: 'ldmax-dock-item' }, [
        el('a', { href, title: t.title }, [
          el('span', { className: `ldmax-dock-rank${rank <= 3 ? ' is-top' : ''}`, textContent: String(rank) }),
          el('span', { className: 'ldmax-dock-text', textContent: t.title }),
          el('span', { className: 'ldmax-dock-meta', textContent: metric > 0 ? String(metric) : '' }),
        ]),
      ]),
    );
  });
}

function renderRecentList() {
  if (!recentListEl) return;
  const list = getRecentVisits();
  recentListEl.innerHTML = '';
  if (list.length === 0) {
    recentListEl.appendChild(el('li', { className: 'ldmax-dock-empty', textContent: '还没有浏览记录' }));
    return;
  }
  for (const item of list) {
    recentListEl.appendChild(
      el('li', { className: 'ldmax-dock-item' }, [
        el('a', { href: item.url, title: item.title }, [
          el('span', { className: 'ldmax-dock-text', textContent: item.title }),
        ]),
      ]),
    );
  }
}

function loadHot(force = false) {
  if (!getConfig().sidebar.hotEnabled) return;
  if (!force) {
    const cached = getCache(HOT_CACHE_KEY);
    if (cached && Array.isArray(cached.topic_list?.topics)) {
      lastHotTopics = cached.topic_list.topics;
      renderHotList(lastHotTopics);
      return;
    }
  }
  if (loadingHot) return;
  loadingHot = true;
  renderHotList(lastHotTopics);

  fetchDiscourseJson('/top.json?period=daily', {
    cacheKey: force ? undefined : HOT_CACHE_KEY,
    ttlMs: HOT_CACHE_TTL,
    priority: 'normal',
  })
    .then((data) => {
      const topics = data?.topic_list?.topics;
      if (Array.isArray(topics)) lastHotTopics = topics;
    })
    .catch(() => {})
    .finally(() => {
      loadingHot = false;
      renderHotList(lastHotTopics);
    });
}

function ensureDockDom() {
  if (dockEl && dockEl.isConnected) return;

  accountCardEl = el('section', { className: 'ldmax-dock-card' });
  hotListEl = el('ul', { className: 'ldmax-dock-list' });
  recentListEl = el('ul', { className: 'ldmax-dock-list' });

  hotCardEl = el('section', { className: 'ldmax-dock-card' }, [
    el('div', { className: 'ldmax-dock-head' }, [
      el('div', { className: 'ldmax-dock-title', textContent: '今日热门' }),
      el('button', {
        type: 'button',
        className: 'ldmax-icon-mini',
        title: '刷新今日热门',
        innerHTML: ICONS.refresh,
        onClick: () => loadHot(true),
      }),
    ]),
    hotListEl,
  ]);

  recentCardEl = el('section', { className: 'ldmax-dock-card' }, [
    el('div', { className: 'ldmax-dock-head' }, [
      el('div', { className: 'ldmax-dock-title', textContent: '最近浏览' }),
      el('button', {
        type: 'button',
        className: 'ldmax-dock-text-btn',
        textContent: '清空',
        onClick: () => {
          clearRecentVisits();
          renderRecentList();
        },
      }),
    ]),
    recentListEl,
  ]);

  dockEl = el('aside', { id: 'ldmax-dock', className: 'ldmax-dock ldmax-ignore-mutation' }, [
    accountCardEl,
    hotCardEl,
    recentCardEl,
  ]);

  backdropEl = el('div', {
    className: 'ldmax-dock-backdrop ldmax-ignore-mutation',
    onClick: () => toggleDockDrawer(false),
  });

  document.body.appendChild(backdropEl);
  document.body.appendChild(dockEl);
}

function syncDockLayout() {
  ensureDockDom();
  const cfg = getConfig().sidebar;
  const anyEnabled = cfg.accountCardEnabled || cfg.hotEnabled || cfg.recentEnabled;

  accountCardEl.style.display = cfg.accountCardEnabled ? '' : 'none';
  hotCardEl.style.display = cfg.hotEnabled ? '' : 'none';
  recentCardEl.style.display = cfg.recentEnabled ? '' : 'none';

  if (!anyEnabled) {
    dockEl.style.display = 'none';
    backdropEl.classList.remove('is-open');
    document.documentElement.dataset.ldmaxDockPinned = '0';
    return;
  }

  dockEl.style.display = 'flex';
  const pinned = shouldPinDock();
  document.documentElement.dataset.ldmaxDockPinned = pinned ? '1' : '0';

  if (pinned) {
    dockEl.classList.remove('is-drawer', 'is-open');
    backdropEl.classList.remove('is-open');
  } else {
    dockEl.classList.add('is-drawer');
    dockEl.classList.toggle('is-open', drawerOpen);
    backdropEl.classList.toggle('is-open', drawerOpen);
  }
}

export function toggleDockDrawer(force) {
  drawerOpen = typeof force === 'boolean' ? force : !drawerOpen;
  syncDockLayout();
  if (drawerOpen) {
    renderAccountCard();
    renderRecentList();
    if (getConfig().sidebar.hotEnabled && lastHotTopics.length === 0) {
      loadHot(false);
    }
  }
}

export function initSidebarDock() {
  ensureDockDom();
  recordRecentTopic();
  renderAccountCard();
  renderRecentList();
  syncDockLayout();

  onAccountUpdate(() => renderAccountCard());

  if (getConfig().sidebar.hotEnabled && document.visibilityState === 'visible') {
    loadHot(false);
  }

  window.addEventListener('resize', syncDockLayout);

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
    },
  };
}
