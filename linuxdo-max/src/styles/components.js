export const COMPONENTS_CSS = `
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

/* ===== 右侧三卡 Dock（1:1 对齐 D:\Downloads\image.jpg） ===== */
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
