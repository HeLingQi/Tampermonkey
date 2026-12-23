import { el } from '../core/dom.js';
import { isListPage } from '../core/lifecycle.js';
import { fetchDiscourseJson } from '../core/request.js';
import { getCache, getConfig, setCache } from '../core/storage.js';

const CAT_CACHE_KEY = 'site_categories';
const CAT_CACHE_TTL = 6 * 60 * 60 * 1000;
const RAIL_BREAKPOINT = 1180;

// 首屏零延迟兜底（与 Linux.do 截图顺序一致），加载 /site.json 后会被真实可见类别覆盖
const FALLBACK_CATEGORIES = [
  { id: 4, name: '开发调优', slug: 'develop', color: '3AB54A', readRestricted: false, topicCount: 0 },
  { id: 98, name: '国产替代', slug: 'domestic', color: 'D9534F', readRestricted: false, topicCount: 0 },
  { id: 14, name: '资源荟萃', slug: 'resource', color: '25A18E', readRestricted: false, topicCount: 0 },
  { id: 42, name: '文档共建', slug: 'wiki', color: '708090', readRestricted: false, topicCount: 0 },
  { id: 10, name: '积分乐园', slug: 'credit', color: 'E6B422', readRestricted: true, topicCount: 0 },
  { id: 27, name: '非我莫属', slug: 'job', color: '5C85D6', readRestricted: false, topicCount: 0 },
  { id: 32, name: '读书成诗', slug: 'reading', color: '9ACD32', readRestricted: false, topicCount: 0 },
  { id: 46, name: '扬帆起航', slug: 'startup', color: 'F28500', readRestricted: true, topicCount: 0 },
  { id: 34, name: '前沿快讯', slug: 'news', color: '8E6CC0', readRestricted: false, topicCount: 0 },
  { id: 92, name: '网络记忆', slug: 'feeds', color: 'E67E22', readRestricted: false, topicCount: 0 },
  { id: 36, name: '福利羊毛', slug: 'welfare', color: 'E86A4A', readRestricted: false, topicCount: 0 },
  { id: 11, name: '搞七捻三', slug: 'gossip', color: '4CAF50', readRestricted: false, topicCount: 0 },
  { id: 2, name: '运营反馈', slug: 'feedback', color: '7A869A', readRestricted: false, topicCount: 0 },
].map((c) => ({ ...c, href: `/c/${c.slug}/${c.id}` }));

const CAT_ICONS = {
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
  lock: '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
};

function pickIconSvg(cat) {
  const key = `${cat.name || ''} ${cat.slug || ''}`.toLowerCase();
  if (/开发|dev|code/.test(key)) return CAT_ICONS.code;
  if (/国产|替代|domestic/.test(key)) return CAT_ICONS.sprout;
  if (/资源|荟萃|resource/.test(key)) return CAT_ICONS.share;
  if (/文档|共建|wiki|doc/.test(key)) return CAT_ICONS.doc;
  if (/积分|乐园|credit/.test(key)) return CAT_ICONS.card;
  if (/非我|招聘|job/.test(key)) return CAT_ICONS.bag;
  if (/读书|成诗|reading|book/.test(key)) return CAT_ICONS.book;
  if (/扬帆|起航|startup/.test(key)) return CAT_ICONS.rocket;
  if (/前沿|快讯|news/.test(key)) return CAT_ICONS.news;
  if (/网络|记忆|feeds|rss/.test(key)) return CAT_ICONS.rss;
  if (/福利|羊毛|welfare/.test(key)) return CAT_ICONS.gift;
  if (/搞七|捻三|gossip|水/.test(key)) return CAT_ICONS.chat;
  if (/运营|反馈|feedback/.test(key)) return CAT_ICONS.shield;
  return CAT_ICONS.tag;
}

function sanitizeHexColor(raw) {
  const s = String(raw || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s) || /^[0-9a-f]{6}$/i.test(s)) {
    return `#${s}`;
  }
  return '';
}

/**
 * 归一化 Discourse 类别列表（纯函数，供单元测试）。
 * 仅保留顶级类别，按 position 升序排列，并清洗非法颜色。
 */
export function normalizeCategories(rawCategories) {
  if (!Array.isArray(rawCategories) || rawCategories.length === 0) return [];
  return rawCategories
    .filter((c) => c && c.id && c.name && !c.parent_category_id)
    .slice()
    .sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0))
    .map((c) => {
      const slug = String(c.slug || 'category').trim() || 'category';
      const id = Number(c.id);
      return {
        id,
        name: String(c.name).trim(),
        slug,
        color: sanitizeHexColor(c.color),
        href: `/c/${encodeURIComponent(slug)}/${id}`,
        readRestricted: Boolean(c.read_restricted),
        topicCount: Number(c.topic_count) || 0,
      };
    });
}

let railEl = null;
let categories = FALLBACK_CATEGORIES;
let bodyClassObserver = null;
let fetching = false;

function navigateSpa(href, event) {
  try {
    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const urlMod = win.require?.('discourse/lib/url');
    const routeTo = urlMod?.default?.routeTo || urlMod?.routeTo;
    if (typeof routeTo === 'function') {
      event.preventDefault();
      routeTo(href);
      return;
    }
  } catch {}
  // 回退为原生 <a> 跳转
}

function isItemActive(cat, pathname) {
  if (!cat) {
    return pathname === '/' || pathname === '' || pathname.startsWith('/latest');
  }
  const idMatch = pathname.match(/^\/c\/(?:[^/]+\/)?(\d+)(?:\/|$)/);
  if (idMatch && Number(idMatch[1]) === cat.id) return true;
  if (cat.slug && pathname.startsWith(`/c/${cat.slug}/`)) return true;
  return false;
}

function syncActiveState() {
  if (!railEl) return;
  const path = location.pathname;
  for (const a of railEl.querySelectorAll('.ldmax-left-rail-item')) {
    const idAttr = a.dataset.catId;
    if (idAttr === 'all') {
      a.classList.toggle('is-active', isItemActive(null, path));
    } else {
      const cat = categories.find((c) => String(c.id) === idAttr);
      a.classList.toggle('is-active', isItemActive(cat, path));
    }
  }
}

function shouldShowRail() {
  if (!getConfig().sidebar.leftCategoryRail) return false;
  if (!isListPage(location.pathname)) return false;
  if (window.innerWidth < RAIL_BREAKPOINT) return false;
  // 用户手动展开 Discourse 原生左侧栏时自动隐藏避免重叠
  if (document.body?.classList.contains('has-sidebar-page')) return false;
  return true;
}

function renderRailItems() {
  if (!railEl) return;
  railEl.innerHTML = '';

  const allLink = el(
    'a',
    {
      className: 'ldmax-left-rail-item',
      href: '/latest',
      dataset: { catId: 'all' },
      title: '全部最新话题',
      onClick: (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        navigateSpa('/latest', e);
      },
    },
    [
      el('span', { className: 'ldmax-left-rail-icon', innerHTML: CAT_ICONS.all }),
      el('span', { className: 'ldmax-left-rail-label', textContent: '全部' }),
    ],
  );
  railEl.appendChild(allLink);

  for (const cat of categories) {
    const iconWrap = el('span', {
      className: 'ldmax-left-rail-icon',
      innerHTML: pickIconSvg(cat),
    });
    if (cat.color) iconWrap.style.color = cat.color;

    const children = [
      iconWrap,
      el('span', { className: 'ldmax-left-rail-label', textContent: cat.name }),
    ];
    if (cat.readRestricted) {
      children.push(
        el('span', {
          className: 'ldmax-left-rail-lock',
          title: '需权限访问',
          innerHTML: CAT_ICONS.lock,
        }),
      );
    }

    railEl.appendChild(
      el(
        'a',
        {
          className: 'ldmax-left-rail-item',
          href: cat.href,
          dataset: { catId: String(cat.id) },
          title: cat.topicCount > 0 ? `${cat.name}（${cat.topicCount}）` : cat.name,
          onClick: (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            navigateSpa(cat.href, e);
          },
        },
        children,
      ),
    );
  }

  syncActiveState();
}

function ensureRailDom() {
  if (railEl && railEl.isConnected) return;
  if (!document.body) return;
  railEl = el('nav', {
    id: 'ldmax-left-rail',
    className: 'ldmax-left-rail ldmax-ignore-mutation',
    'aria-label': '类别导航',
  });
  document.body.appendChild(railEl);
  renderRailItems();
}

function syncRailVisibility() {
  ensureRailDom();
  const visible = shouldShowRail();
  document.documentElement.dataset.ldmaxLeftRail = visible ? '1' : '0';
  if (railEl) {
    railEl.style.display = visible ? 'flex' : 'none';
  }
  if (visible) syncActiveState();
}

function loadCategoriesFromSite() {
  const cached = getCache(CAT_CACHE_KEY);
  if (Array.isArray(cached) && cached.length > 0) {
    categories = cached;
    renderRailItems();
    return;
  }
  if (fetching) return;
  fetching = true;

  fetchDiscourseJson('/site.json', {
    priority: 'low',
  })
    .then((data) => {
      const list = normalizeCategories(data?.categories);
      if (list.length > 0) return list;
      return fetchDiscourseJson('/categories.json?include_subcategories=false', {
        priority: 'low',
      }).then((cData) => normalizeCategories(cData?.category_list?.categories));
    })
    .then((list) => {
      if (Array.isArray(list) && list.length > 0) {
        categories = list;
        setCache(CAT_CACHE_KEY, list, CAT_CACHE_TTL);
        renderRailItems();
      }
    })
    .catch(() => {})
    .finally(() => {
      fetching = false;
    });
}

function watchBodySidebarClass() {
  if (bodyClassObserver || !document.body || typeof MutationObserver === 'undefined') return;
  bodyClassObserver = new MutationObserver(() => syncRailVisibility());
  bodyClassObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ['class'],
  });
}

export function initLeftCategories() {
  const cached = getCache(CAT_CACHE_KEY);
  if (Array.isArray(cached) && cached.length > 0) {
    categories = cached;
  }

  ensureRailDom();
  syncRailVisibility();
  watchBodySidebarClass();
  window.addEventListener('resize', syncRailVisibility);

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
    },
  };
}
