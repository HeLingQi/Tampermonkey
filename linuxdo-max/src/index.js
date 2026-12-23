import { onDomUpdate, onReady, onRouteChange, startLifecycle } from './core/lifecycle.js';
import { getConfig, subscribeConfig } from './core/storage.js';
import { initAccountHub } from './features/account-hub.js';
import { initActivityTags } from './features/activity-tags.js';
import { initAutoScroll } from './features/auto-scroll.js';
import { initCollapseReplies } from './features/collapse-replies.js';
import { initContentFilter } from './features/content-filter.js';
import { initExportMarkdown } from './features/export-markdown.js';
import { initLeftCategories } from './features/left-categories.js';
import { initListEnhance } from './features/list-enhance.js';
import { initMyReplies } from './features/my-replies.js';
import { initPostPreview } from './features/post-preview.js';
import { initReadBoost } from './features/read-boost.js';
import { initReadPosts } from './features/read-posts.js';
import { initReadingEnhance } from './features/reading-enhance.js';
import { initSidebarDock } from './features/sidebar-dock.js';
import { runSubsiteSync } from './features/subsite-sync.js';
import { applyEarlyTheme, initTheme } from './features/theme.js';
import { initTopbarNav } from './features/topbar-nav.js';
import { initUserNotes } from './features/user-notes.js';
import { initSettingsUI } from './ui/settings.js';

const HOST = typeof location !== 'undefined' ? location.hostname : '';
if (HOST === 'credit.linux.do' || HOST === 'cdk.linux.do') {
  // 子站仅做合规同源数据同步，不注入主题或 UI
  runSubsiteSync(HOST);
} else {
  // document-start 阶段立即注入主题令牌与样式，避免首屏闪烁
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
    initSettingsUI(),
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
