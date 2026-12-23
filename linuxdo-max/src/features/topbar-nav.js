import { el } from '../core/dom.js';
import { getConfig } from '../core/storage.js';
import { openConnectDetailModal } from './account-hub.js';

const NAV_ITEMS = [
  { label: '最新', href: '/latest', match: (p) => p === '/' || p.startsWith('/latest') },
  { label: '热门', href: '/top', match: (p) => p.startsWith('/top') || p.startsWith('/hot') },
  { label: '开发调优', href: '/c/develop/4', match: (p) => p.startsWith('/c/develop') },
  { label: '搞七捻三', href: '/c/gossip/11', match: (p) => p.startsWith('/c/gossip') },
  { label: '福利羊毛', href: '/c/welfare/36', match: (p) => p.startsWith('/c/welfare') },
  { label: '资源荟萃', href: '/c/resource/14', match: (p) => p.startsWith('/c/resource') },
  { label: '前沿快讯', href: '/c/news/34', match: (p) => p.startsWith('/c/news') },
  { label: '运营反馈', href: '/c/feedback/2', match: (p) => p.startsWith('/c/feedback') },
];

let navEl = null;

function syncActiveState() {
  if (!navEl) return;
  const path = location.pathname;
  for (const a of navEl.querySelectorAll('.ldmax-topbar-link')) {
    const idx = Number(a.dataset.navIdx);
    const item = NAV_ITEMS[idx];
    a.classList.toggle('is-active', Boolean(item && item.match(path)));
  }
}

function navigateSpa(href, event) {
  try {
    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const urlMod = win.require?.('discourse/lib/url');
    const routeTo = urlMod?.default?.routeTo || urlMod?.routeTo;
    if (typeof routeTo === 'function') {
      event.preventDefault();
      routeTo(href);
    }
  } catch {}
}

function mountTopbarNav() {
  const cfg = getConfig().theme;
  if (!cfg.enabled || !cfg.topbarNav) {
    if (navEl) navEl.remove();
    navEl = null;
    return;
  }

  // Discourse 3.x 顶栏结构为 .contents > .home-logo-wrapper-outlet > .title，必须插在 outlet 外成为横向 flex 子项
  const anchor =
    document.querySelector('.d-header .home-logo-wrapper-outlet') ||
    document.querySelector('.d-header .title');
  if (!anchor || !anchor.parentElement) return;

  if (!navEl || !navEl.isConnected) {
    navEl = el(
      'nav',
      { className: 'ldmax-topbar-nav ldmax-ignore-mutation', 'aria-label': '版块导航' },
      [
        ...NAV_ITEMS.map((item, idx) =>
          el('a', {
            className: 'ldmax-topbar-link',
            href: item.href,
            dataset: { navIdx: idx },
            textContent: item.label,
            onClick: (e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              navigateSpa(item.href, e);
            },
          }),
        ),
        // 复刻 NodeSeek Max 顶栏明黄点睛徽章
        el('button', {
          type: 'button',
          className: 'ldmax-topbar-accent',
          title: '查看 Connect 升级进度',
          textContent: 'Connect',
          onClick: () => openConnectDetailModal(),
        }),
      ],
    );
    anchor.insertAdjacentElement('afterend', navEl);
  } else if (navEl.previousElementSibling !== anchor) {
    anchor.insertAdjacentElement('afterend', navEl);
  }
  syncActiveState();
}

export function initTopbarNav() {
  mountTopbarNav();
  return {
    refresh: mountTopbarNav,
    onRoute: syncActiveState,
    onDom: mountTopbarNav,
  };
}
