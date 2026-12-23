import { injectStyle } from '../core/dom.js';
import { getConfig } from '../core/storage.js';
import { THEME_CSS } from '../styles/theme.js';
import { COMPONENTS_CSS } from '../styles/components.js';

let mediaQuery = null;

function parseRgbLuminance(colorStr) {
  if (!colorStr) return null;
  const m = colorStr.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return null;
  return (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
}

function detectSiteDark() {
  try {
    const html = document.documentElement;
    if (html.classList.contains('dark-theme') || html.dataset.colorScheme === 'dark') return true;
    const csMeta = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') || '';
    if (/\bdark\b/i.test(csMeta) && !/\blight\b/i.test(csMeta)) return true;

    // 检查站点加载的 color-definition link 名称
    for (const link of document.querySelectorAll('link[rel="stylesheet"][data-theme-id], link.light-scheme, link.dark-scheme')) {
      if (link.classList.contains('dark-scheme') && link.media && window.matchMedia?.(link.media).matches) {
        return true;
      }
    }

    const themeColor = document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
    if (themeColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(themeColor.trim())) {
      const hex = themeColor.trim().slice(1);
      const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
      const r = parseInt(full.slice(0, 2), 16);
      const g = parseInt(full.slice(2, 4), 16);
      const b = parseInt(full.slice(4, 6), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
    }

    // 临时关闭自身主题覆盖，读取站点真实 body 背景色亮度
    if (document.body) {
      const prev = html.dataset.ldmaxTheme;
      html.dataset.ldmaxTheme = 'off';
      const lum = parseRgbLuminance(getComputedStyle(document.body).backgroundColor);
      html.dataset.ldmaxTheme = prev;
      if (lum !== null) return lum < 0.45;
    }
  } catch {}
  return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
}

export function resolveIsDark(colorMode) {
  if (colorMode === 'dark') return true;
  if (colorMode === 'light') return false;
  if (colorMode === 'system') {
    return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  }
  return detectSiteDark();
}

export function applyEarlyTheme(config = getConfig()) {
  const html = document.documentElement;
  const t = config.theme;
  const dark = resolveIsDark(t.colorMode);

  html.dataset.ldmaxDark = dark ? '1' : '0';
  html.dataset.ldmaxTheme = t.enabled ? 'on' : 'off';
  html.dataset.ldmaxSize = t.fontSize || 'site';
  html.dataset.ldmaxFont = t.font || 'sbsb';
  html.dataset.ldmaxRounded = t.rounded ? '1' : '0';
  html.dataset.ldmaxListLayout = t.listLayout || 'nodeseek';
  html.dataset.ldmaxGridBg = t.gridBg ? '1' : '0';
  html.dataset.ldmaxHideBanner = t.hideWelcomeBanner ? '1' : '0';
  html.dataset.ldmaxGrayscale = t.grayscale ? '1' : '0';
  html.dataset.ldmaxCompactNav = config.sidebar?.compactNav ? '1' : '0';

  injectStyle('ldmax-theme-style', THEME_CSS);
  injectStyle('ldmax-components-style', COMPONENTS_CSS);
}

export function initTheme() {
  applyEarlyTheme(getConfig());

  // Discourse 样式表与 meta 加载完成后，若为跟随站点模式重新探测一次真实明暗色
  const recheckSiteScheme = () => {
    const cfg = getConfig();
    if (cfg.theme.colorMode === 'site') {
      applyEarlyTheme(cfg);
    }
  };
  window.addEventListener('load', recheckSiteScheme, { once: true });

  if (!mediaQuery && window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => {
      const cfg = getConfig();
      if (cfg.theme.colorMode === 'system' || cfg.theme.colorMode === 'site') {
        applyEarlyTheme(cfg);
      }
    };
    mediaQuery.addEventListener?.('change', onSchemeChange);
  }
  return {
    refresh: () => applyEarlyTheme(getConfig()),
  };
}
