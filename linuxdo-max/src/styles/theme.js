export const THEME_CSS = `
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

/* ===== 居中双栏布局（>=1080px 对齐 D:\Downloads\image.jpg，紧贴主白卡右缘） ===== */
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
