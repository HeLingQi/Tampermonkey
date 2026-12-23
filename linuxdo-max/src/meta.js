const ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect width="64" height="64" rx="14" fill="#18181b"/>' +
  '<circle cx="32" cy="32" r="18" fill="none" stroke="#ffd02f" stroke-width="4"/>' +
  '<path d="M23 33h18M23 26h12M23 40h10" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>' +
  '</svg>';

const ICON_DATA_URL = `data:image/svg+xml;base64,${btoa(ICON_SVG)}`;

export const META = {
  name: 'Linux.do Max',
  namespace: 'https://linux.do/linuxdo-max',
  version: '2.2.2',
  description:
    'Linux.do 一体化增强：整合 sb.sb/NodeSeek 极简双栏视觉主题、顶栏版块导航、Connect/Credit/CDK/排名账号卡、今日热门与最近浏览、看过变灰、悬停预览、折叠长回复、楼层号与只看楼主、屏蔽与备注、活跃度标签、自动滚屏阅读、Markdown 导出及 ReadBoost 已读加速。',
  author: 'linuxdo-max',
  license: 'GPL-3.0-only',
  match: [
    'https://linux.do/*',
    'https://credit.linux.do/*',
    'https://cdk.linux.do/*',
  ],
  connect: [
    'connect.linux.do',
    'credit.linux.do',
    'cdk.linux.do',
    'linux.do',
  ],
  grant: [
    'GM_getValue',
    'GM_setValue',
    'GM_deleteValue',
    'GM_registerMenuCommand',
    'GM_addStyle',
    'GM_xmlhttpRequest',
    'unsafeWindow',
  ],
  runAt: 'document-start',
  icon: ICON_DATA_URL,
  updateUrl:
    'https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.meta.js',
  downloadUrl:
    'https://raw.githubusercontent.com/HeLingQi/Tampermonkey/main/linuxdo-max/dist/linuxdo-max.user.js',
};

export function renderBanner(meta = META) {
  const lines = [
    '// ==UserScript==',
    `// @name         ${meta.name}`,
    `// @namespace    ${meta.namespace}`,
    `// @version      ${meta.version}`,
    `// @description  ${meta.description}`,
    `// @author       ${meta.author}`,
    `// @license      ${meta.license}`,
    `// @icon         ${meta.icon}`,
    `// @updateURL    ${meta.updateUrl}`,
    `// @downloadURL  ${meta.downloadUrl}`,
    ...meta.match.map((m) => `// @match        ${m}`),
    ...meta.connect.map((c) => `// @connect      ${c}`),
    ...meta.grant.map((g) => `// @grant        ${g}`),
    `// @run-at       ${meta.runAt}`,
    '// @noframes',
    '// @compatible   chrome Latest',
    '// @compatible   firefox Latest',
    '// @compatible   edge Latest',
    '// ==/UserScript==',
  ];
  return `${lines.join('\n')}\n`;
}
