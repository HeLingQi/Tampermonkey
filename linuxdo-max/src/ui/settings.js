import { ICONS, el, showToast } from '../core/dom.js';
import { scheduler } from '../core/request.js';
import {
  clearAllCaches,
  clearReadPosts,
  clearRecentVisits,
  exportAllData,
  getConfig,
  getReadPosts,
  getRecentVisits,
  getUserNotes,
  importAllData,
  resetConfig,
  setUserNote,
  updateConfig,
} from '../core/storage.js';
import { startReadBoost } from '../features/read-boost.js';
import { toggleDockDrawer } from '../features/sidebar-dock.js';
import { META } from '../meta.js';
import { openQuickBlock, toggleQuickBlock } from './quick-block.js';
import { SETTINGS_CSS } from './settings-css.js';

const TABS = [
  ['appearance', '外观'],
  ['reading', '浏览'],
  ['people', '用户'],
  ['tools', '工具'],
  ['about', '关于'],
];

let hostEl = null;
let shadowRoot = null;
let isOpen = false;
let activeTab = 'appearance';

function ensureHost() {
  if (hostEl && hostEl.isConnected) return;
  hostEl = document.createElement('div');
  hostEl.id = 'ldmax-settings';
  hostEl.className = 'ldmax-ignore-mutation';
  shadowRoot = hostEl.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = SETTINGS_CSS;
  shadowRoot.appendChild(style);
  document.body.appendChild(hostEl);
}

function syncDarkAttr() {
  if (!hostEl) return;
  hostEl.dataset.dark = document.documentElement.dataset.ldmaxDark || '0';
}

function makeSwitch(checked, onChange) {
  const input = el('input', { type: 'checkbox' });
  input.checked = Boolean(checked);
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { className: 'switch' }, [input, el('span', { className: 'slider' })]);
}

function makeSegmented(options, value, onChange) {
  return el(
    'div',
    { className: 'segmented' },
    options.map(([optVal, label]) =>
      el('button', {
        type: 'button',
        className: `seg-btn${value === optVal ? ' is-active' : ''}`,
        textContent: label,
        onClick: () => {
          onChange(optVal);
          renderModal();
        },
      }),
    ),
  );
}

function makeCard(title, desc, rightControl = null, fields = null) {
  return el('section', { className: 'card' }, [
    el('div', { className: 'card-head' }, [
      el('div', { className: 'card-info' }, [
        el('h3', { className: 'card-title', textContent: title }),
        desc ? el('p', { className: 'card-desc', textContent: desc }) : null,
      ]),
      rightControl,
    ]),
    fields && fields.length > 0 ? el('div', { className: 'fields' }, fields) : null,
  ]);
}

function renderAppearance(cfg) {
  return [
    makeCard(
      '主题样式',
      '参照 NodeSeek Max / sb.sb 极简圆角体系重新映射 Discourse 变量，关闭即刻还原原站。',
      makeSwitch(cfg.theme.enabled, (v) => updateConfig({ theme: { enabled: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '深浅色模式' }),
          makeSegmented(
            [
              ['site', '跟随站点'],
              ['light', '浅色'],
              ['dark', '深色'],
              ['system', '跟随系统'],
            ],
            cfg.theme.colorMode,
            (v) => updateConfig({ theme: { colorMode: v } }),
          ),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '列表标题字号' }),
          makeSegmented(
            [
              ['site', '标准'],
              ['large', '大'],
              ['xlarge', '特大'],
            ],
            cfg.theme.fontSize,
            (v) => updateConfig({ theme: { fontSize: v } }),
          ),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '字体栈' }),
          makeSegmented(
            [
              ['sbsb', 'sb.sb'],
              ['inter', 'Inter'],
              ['system', '系统字体'],
            ],
            cfg.theme.font,
            (v) => updateConfig({ theme: { font: v } }),
          ),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '列表布局' }),
          makeSegmented(
            [
              ['nodeseek', 'NodeSeek 卡片'],
              ['native', 'Discourse 原生'],
            ],
            cfg.theme.listLayout,
            (v) => updateConfig({ theme: { listLayout: v } }),
          ),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '淡方格画布背景（NodeSeek 质感）' }),
          makeSwitch(cfg.theme.gridBg, (v) => updateConfig({ theme: { gridBg: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '精简首页大横幅与紧凑公告条' }),
          makeSwitch(cfg.theme.hideWelcomeBanner, (v) => updateConfig({ theme: { hideWelcomeBanner: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '顶栏横排版块导航' }),
          makeSwitch(cfg.theme.topbarNav, (v) => updateConfig({ theme: { topbarNav: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '左侧类别导航栏（NodeSeek 风格）' }),
          makeSwitch(cfg.sidebar.leftCategoryRail, (v) => updateConfig({ sidebar: { leftCategoryRail: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '圆角卡片模式' }),
          makeSwitch(cfg.theme.rounded, (v) => updateConfig({ theme: { rounded: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '黑白灰护眼模式' }),
          makeSwitch(cfg.theme.grayscale, (v) => updateConfig({ theme: { grayscale: v } })),
        ]),
      ],
    ),
    makeCard(
      '右侧账号卡与快捷功能区',
      '复刻 NodeSeek 右上个人卡片，汇总等级、Connect 升级进度、Credit、CDK、24h 点赞与排名。',
      makeSwitch(cfg.sidebar.accountCardEnabled, (v) => updateConfig({ sidebar: { accountCardEnabled: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '显示快捷功能区卡片' }),
          makeSwitch(cfg.sidebar.quickLinksEnabled, (v) => updateConfig({ sidebar: { quickLinksEnabled: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '显示 Connect / Credit / CDK / 排名' }),
          el('div', { className: 'btn-row' }, [
            makeSegmented(
              [
                [true, 'Connect 开'],
                [false, '关'],
              ],
              cfg.sidebar.showConnect,
              (v) => updateConfig({ sidebar: { showConnect: v } }),
            ),
            makeSegmented(
              [
                [true, 'Credit 开'],
                [false, '关'],
              ],
              cfg.sidebar.showCredit,
              (v) => updateConfig({ sidebar: { showCredit: v } }),
            ),
          ]),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: 'CDK 与排行榜显示' }),
          el('div', { className: 'btn-row' }, [
            makeSegmented(
              [
                [true, 'CDK 开'],
                [false, '关'],
              ],
              cfg.sidebar.showCdk,
              (v) => updateConfig({ sidebar: { showCdk: v } }),
            ),
            makeSegmented(
              [
                [true, '排名 开'],
                [false, '关'],
              ],
              cfg.sidebar.showRanking,
              (v) => updateConfig({ sidebar: { showRanking: v } }),
            ),
          ]),
        ]),
      ],
    ),
    makeCard(
      '今日热门',
      '列表页宽屏固定在右侧栏，窄屏与帖子详情页收进抽屉防止遮挡原生时间轴。',
      makeSwitch(cfg.sidebar.hotEnabled, (v) => updateConfig({ sidebar: { hotEnabled: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '显示条数' }),
          makeSegmented(
            [
              [5, '5'],
              [10, '10'],
              [15, '15'],
              [20, '20'],
            ],
            cfg.sidebar.hotCount,
            (v) => updateConfig({ sidebar: { hotCount: v } }),
          ),
        ]),
      ],
    ),
    makeCard(
      '最近浏览',
      `记录最近打开过的 10 篇帖子（仅保存在本机，当前 ${getRecentVisits().length} 篇）。`,
      makeSwitch(cfg.sidebar.recentEnabled, (v) => updateConfig({ sidebar: { recentEnabled: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '清空本机浏览记录' }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '立即清空',
            onClick: () => {
              clearRecentVisits();
              showToast('已清空最近浏览记录', 'success');
              renderModal();
            },
          }),
        ]),
      ],
    ),
    makeCard(
      '紧凑侧栏导航',
      '收紧左侧 Discourse 侧栏分类与链接的纵向间距。',
      makeSwitch(cfg.sidebar.compactNav, (v) => updateConfig({ sidebar: { compactNav: v } })),
    ),
  ];
}

function renderReading(cfg) {
  const heightInput = el('input', {
    type: 'number',
    className: 'input input-sm',
    min: 240,
    max: 2000,
    step: 40,
    value: cfg.reading.collapseHeight,
  });
  heightInput.addEventListener('change', () => {
    updateConfig({ reading: { collapseHeight: Number(heightInput.value) || 520 } });
  });

  return [
    makeCard(
      '看过的帖子变灰',
      `列表中已打开过的帖子标题降级为次级文字色（仅本机记录，上限 5000 篇，当前 ${getReadPosts().length} 篇）。`,
      makeSwitch(cfg.reading.readPosts, (v) => updateConfig({ reading: { readPosts: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '清理已读记录' }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '清空已读',
            onClick: () => {
              clearReadPosts();
              showToast('已清空已读记录', 'success');
              renderModal();
            },
          }),
        ]),
      ],
    ),
    makeCard(
      '我的回复标记',
      '在列表标题后显示「已回复 #N」胶囊，点击直达对应楼层。',
      makeSwitch(cfg.reading.myReplies, (v) => updateConfig({ reading: { myReplies: v } })),
    ),
    makeCard(
      '悬停帖子预览',
      '桌面端悬停标题 380ms 弹出摘要卡片与缩略图，不触发已读上报。',
      makeSwitch(cfg.reading.postPreview, (v) => updateConfig({ reading: { postPreview: v } })),
    ),
    makeCard(
      '折叠超长回复',
      '超过设定高度的回复先收起并渐隐，主帖（#1）不折叠。',
      makeSwitch(cfg.reading.collapseReplies, (v) => updateConfig({ reading: { collapseReplies: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '折叠阈值高度（px）' }),
          heightInput,
        ]),
      ],
    ),
    makeCard(
      '楼层号与楼主筛选',
      '显示可点击复制链接的 #N 楼层号、楼主徽章及原生跨页「只看楼主」按钮。',
      null,
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '显示楼层号（#N）' }),
          makeSwitch(cfg.reading.floorNumbers, (v) => updateConfig({ reading: { floorNumbers: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '显示楼主徽章与「只看楼主」' }),
          makeSwitch(cfg.reading.opFilter, (v) => updateConfig({ reading: { opFilter: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '相对时间悬停显示中文完整时间' }),
          makeSwitch(cfg.reading.fullTimeTooltip, (v) => updateConfig({ reading: { fullTimeTooltip: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '列表帖子在新标签页打开' }),
          makeSwitch(cfg.reading.openInNewTab, (v) => updateConfig({ reading: { openInNewTab: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '自动滚屏阅读速度（px/s）' }),
          (() => {
            const sp = el('input', {
              type: 'number',
              className: 'input input-sm',
              min: 10,
              max: 240,
              step: 10,
              value: cfg.reading.autoScrollSpeed,
            });
            sp.addEventListener('change', () => {
              updateConfig({ reading: { autoScrollSpeed: Number(sp.value) || 40 } });
            });
            return sp;
          })(),
        ]),
      ],
    ),
  ];
}

function renderPeople(cfg) {
  const kwArea = el('textarea', {
    className: 'textarea',
    placeholder: '每行一个关键词，忽略大小写；写成 /正则/ 按正则匹配',
    value: cfg.people.keywords.join('\n'),
  });
  const userArea = el('textarea', {
    className: 'textarea',
    placeholder: '每行一个精确用户名（不含 @）',
    value: cfg.people.blockedUsers.join('\n'),
  });
  const saveFilterLists = () => {
    const keywords = kwArea.value.split('\n').map((s) => s.trim()).filter(Boolean);
    const blockedUsers = userArea.value
      .split('\n')
      .map((s) => s.trim().replace(/^@/, ''))
      .filter(Boolean);
    updateConfig({ people: { keywords, blockedUsers } });
    showToast('屏蔽规则已保存并生效', 'success');
  };

  const notes = Object.entries(getUserNotes());

  return [
    makeCard(
      '关键词与用户屏蔽',
      '作用于列表、今日热门与回复楼层；仅通过样式隐藏/折叠，绝不破坏 Discourse 页面结构。',
      makeSwitch(cfg.people.filterEnabled, (v) => updateConfig({ people: { filterEnabled: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '处理方式' }),
          makeSegmented(
            [
              ['hide', '隐藏'],
              ['collapse', '折叠'],
            ],
            cfg.people.filterMode,
            (v) => updateConfig({ people: { filterMode: v } }),
          ),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '同时过滤回复楼层' }),
          makeSwitch(cfg.people.filterReplies, (v) => updateConfig({ people: { filterReplies: v } })),
        ]),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, [
          el('span', { className: 'field-label', textContent: '屏蔽关键词（每行一条）' }),
          kwArea,
        ]),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, [
          el('span', { className: 'field-label', textContent: '屏蔽用户（每行一个）' }),
          userArea,
        ]),
        el('div', { className: 'btn-row' }, [
          el('button', { type: 'button', className: 'btn btn-primary', textContent: '保存规则', onClick: saveFilterLists }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '打开快捷屏蔽',
            onClick: () => {
              closeSettings();
              openQuickBlock();
            },
          }),
        ]),
      ],
    ),
    makeCard(
      '活跃度与信任等级标签',
      '仅在用户名进入视口时低频按需拉取（缓存 7 天）。标记：新号 / 潜水 / 话痨 / 肝帝。',
      makeSwitch(cfg.people.activityTagsEnabled, (v) => updateConfig({ people: { activityTagsEnabled: v } })),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '同时显示信任等级（TL0–TL4）' }),
          makeSwitch(cfg.people.showTrustLevel, (v) => updateConfig({ people: { showTrustLevel: v } })),
        ]),
      ],
    ),
    makeCard(
      '用户备注',
      '仅保存在本机，帖子楼层用户名旁显示备注胶囊，悬停可快速添加或修改。',
      makeSwitch(cfg.people.userNotesEnabled, (v) => updateConfig({ people: { userNotesEnabled: v } })),
      notes.length > 0
        ? [
            el(
              'div',
              { className: 'notes-list' },
              notes.map(([u, n]) =>
                el('div', { className: 'note-item' }, [
                  el('span', { className: 'note-user', textContent: `@${u}` }),
                  el('span', { className: 'note-val', textContent: n }),
                  el('button', {
                    type: 'button',
                    className: 'chip-del',
                    textContent: '删除',
                    onClick: () => {
                      setUserNote(u, '');
                      renderModal();
                    },
                  }),
                ]),
              ),
            ),
          ]
        : [el('div', { className: 'card-desc', textContent: '暂无本地备注记录' })],
    ),
  ];
}

function renderTools(cfg) {
  const cooldownUntil = scheduler.getCooldownUntil();
  const inCooldown = cooldownUntil > Date.now();
  const cooldownSec = inCooldown ? Math.ceil((cooldownUntil - Date.now()) / 1000) : 0;

  const jsonBox = el('textarea', {
    className: 'textarea',
    placeholder: '粘贴导出的配置 JSON 后点击「导入配置」',
  });

  const makeRbInput = (key, min, max, step = 100) => {
    const inp = el('input', {
      type: 'number',
      className: 'input input-sm',
      min,
      max,
      step,
      value: cfg.readBoost[key],
    });
    inp.addEventListener('change', () => {
      updateConfig({ readBoost: { [key]: Number(inp.value) } });
    });
    return inp;
  };

  return [
    makeCard(
      'ReadBoost 已读加速（整合自 LINUXDO ReadBoost v2.2）',
      '向 /topics/timings 分批提交阅读时长。请适度使用，遇 429 自动中止；切换页面自动停止。',
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        textContent: '开始 / 停止',
        onClick: () => {
          closeSettings();
          startReadBoost();
        },
      }),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '进入帖子页自动开始' }),
          makeSwitch(cfg.readBoost.autoStart, (v) => updateConfig({ readBoost: { autoStart: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '从当前浏览楼层开始' }),
          makeSwitch(cfg.readBoost.startFromCurrent, (v) => updateConfig({ readBoost: { startFromCurrent: v } })),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '基础延迟 / 随机延迟（ms）' }),
          el('div', { className: 'btn-row' }, [
            makeRbInput('baseDelay', 500, 30000, 100),
            makeRbInput('randomDelayRange', 0, 15000, 100),
          ]),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '单批楼层 最小 / 最大' }),
          el('div', { className: 'btn-row' }, [
            makeRbInput('minReqSize', 1, 50, 1),
            makeRbInput('maxReqSize', 1, 80, 1),
          ]),
        ]),
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '单楼时长 最小 / 最大（ms）' }),
          el('div', { className: 'btn-row' }, [
            makeRbInput('minReadTime', 200, 30000, 100),
            makeRbInput('maxReadTime', 200, 60000, 100),
          ]),
        ]),
      ],
    ),
    makeCard(
      '网络请求调度',
      '控制后台补全（热榜、用户资料、我的回复、悬停预览）的并发与最小间隔。遇到 429 自动指数退避冷却。',
      el('span', {
        className: `status-pill${inCooldown ? ' is-warn' : ''}`,
        textContent: inCooldown ? `冷却中 (${cooldownSec}s)` : '运行正常',
      }),
      [
        el('div', { className: 'field-row' }, [
          el('span', { className: 'field-label', textContent: '请求节奏' }),
          makeSegmented(
            [
              ['standard', '标准'],
              ['gentle', '稳妥'],
              ['slow', '最慢'],
            ],
            cfg.tools.requestPace,
            (v) => updateConfig({ tools: { requestPace: v } }),
          ),
        ]),
        inCooldown
          ? el('div', { className: 'field-row' }, [
              el('span', { className: 'field-label', textContent: '手动解除冷却（仅在确认站点恢复后）' }),
              el('button', {
                type: 'button',
                className: 'btn',
                textContent: '解除冷却',
                onClick: () => {
                  scheduler.clearCooldown();
                  renderModal();
                },
              }),
            ])
          : null,
      ],
    ),
    makeCard(
      '配置导入 / 导出与缓存管理',
      '导出包含主题偏好、屏蔽规则、已读记录、最近浏览与用户备注。',
      null,
      [
        el('div', { className: 'btn-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            textContent: '导出配置到文本框',
            onClick: () => {
              jsonBox.value = exportAllData();
              jsonBox.select();
              showToast('已生成导出 JSON，可复制保存', 'success');
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '下载备份 JSON',
            onClick: () => {
              const blob = new Blob([exportAllData()], { type: 'application/json;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = el('a', { href: url, download: 'linuxdo-max-backup.json' });
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '导入文本框 JSON',
            onClick: () => {
              const res = importAllData(jsonBox.value);
              if (res.ok) {
                showToast('导入成功，设置已即时生效', 'success');
                renderModal();
              } else {
                showToast(res.error, 'error');
              }
            },
          }),
        ]),
        jsonBox,
        el('div', { className: 'btn-row' }, [
          el('button', {
            type: 'button',
            className: 'btn',
            textContent: '清空热榜与资料缓存',
            onClick: () => {
              clearAllCaches();
              showToast('已清空全部缓存', 'success');
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-danger',
            textContent: '重置全部设置',
            onClick: () => {
              resetConfig();
              showToast('已恢复默认设置', 'success');
              renderModal();
            },
          }),
        ]),
      ],
    ),
  ];
}

function renderAbout() {
  return [
    makeCard(
      '关于 Linux.do Max',
      '一体化整合 NodeSeek Max（sb.sb 极简双栏主题）+ linux.do 小助手（Connect / Credit / CDK / 排名 / 滚屏 / 灰度）+ LINUXDO ReadBoost，安装本脚本后可关闭上述重复旧脚本。',
      null,
      [
      el('div', { className: 'about-kv' }, [
        el('span', { className: 'field-label', textContent: '当前版本' }),
        el('span', { textContent: `v${META.version}` }),
      ]),
      el('div', { className: 'about-kv' }, [
        el('span', { className: 'field-label', textContent: '兼容性' }),
        el('span', { textContent: '不劫持全局 fetch / XHR，与 ReadBoost 等脚本共存' }),
      ]),
      el('div', { className: 'about-kv' }, [
        el('span', { className: 'field-label', textContent: '打开设置面板' }),
        el('span', { className: 'shortcut', textContent: 'Alt + ,' }),
      ]),
      el('div', { className: 'about-kv' }, [
        el('span', { className: 'field-label', textContent: '快捷屏蔽管理' }),
        el('span', { className: 'shortcut', textContent: 'Alt + B' }),
      ]),
      el('div', { className: 'about-kv' }, [
        el('span', { className: 'field-label', textContent: '已读帖子数量' }),
        el('span', { textContent: `${getReadPosts().length} / 5000` }),
      ]),
    ]),
  ];
}

function renderModal() {
  ensureHost();
  syncDarkAttr();
  const prev = shadowRoot.querySelector('.backdrop');
  if (prev) prev.remove();
  if (!isOpen) return;

  const cfg = getConfig();
  let content = [];
  if (activeTab === 'appearance') content = renderAppearance(cfg);
  else if (activeTab === 'reading') content = renderReading(cfg);
  else if (activeTab === 'people') content = renderPeople(cfg);
  else if (activeTab === 'tools') content = renderTools(cfg);
  else content = renderAbout();

  const backdrop = el(
    'div',
    {
      className: 'backdrop',
      onClick: (e) => {
        if (e.target === backdrop) closeSettings();
      },
    },
    el('div', { className: 'dialog', role: 'dialog', 'aria-label': 'Linux.do Max 设置' }, [
      el('div', { className: 'header' }, [
        el('div', { className: 'brand' }, [
          el('div', { className: 'brand-mark' }, [
            el('img', { src: META.icon, width: 26, height: 26, alt: 'Linux.do Max' }),
          ]),
          el('span', { className: 'brand-title', textContent: 'Linux.do Max' }),
          el('span', { className: 'brand-ver', textContent: `v${META.version}` }),
        ]),
        el('button', {
          type: 'button',
          className: 'close-btn',
          title: '关闭 (Esc)',
          innerHTML: ICONS.close,
          onClick: closeSettings,
        }),
      ]),
      el(
        'div',
        { className: 'tabs' },
        TABS.map(([id, label]) =>
          el('button', {
            type: 'button',
            className: `tab-btn${activeTab === id ? ' is-active' : ''}`,
            textContent: label,
            onClick: () => {
              activeTab = id;
              renderModal();
            },
          }),
        ),
      ),
      el('div', { className: 'body' }, content),
      el('div', { className: 'footer' }, [
        el('span', { textContent: '所有更改实时生效并保存在本机' }),
        el('span', null, [
          el('span', { className: 'shortcut', textContent: 'Alt + ,' }),
          ' 设置 · ',
          el('span', { className: 'shortcut', textContent: 'Alt + B' }),
          ' 屏蔽',
        ]),
      ]),
    ]),
  );

  shadowRoot.appendChild(backdrop);
}

export function openSettings(tab) {
  if (tab && TABS.some(([id]) => id === tab)) activeTab = tab;
  isOpen = true;
  renderModal();
}

export function closeSettings() {
  isOpen = false;
  if (shadowRoot) {
    const prev = shadowRoot.querySelector('.backdrop');
    if (prev) prev.remove();
  }
}

function syncThemeToggleIcon() {
  const btn = document.querySelector('.ldmax-theme-toggle-btn');
  if (!btn) return;
  const isDark = document.documentElement.dataset.ldmaxDark === '1';
  btn.innerHTML = isDark ? ICONS.sun : ICONS.moon;
  btn.title = isDark ? '切换为浅色模式' : '切换为深色模式';
}

export function mountHeaderButtons() {
  const iconsList = document.querySelector('.d-header .icons');
  if (!iconsList || iconsList.querySelector('.ldmax-header-wrap')) return;

  const makeLi = (cls, btnCls, title, icon, onClick) =>
    el('li', { className: `header-dropdown-toggle ${cls}` }, [
      el('button', {
        type: 'button',
        className: `ldmax-header-btn icon btn-flat ${btnCls}`,
        title,
        innerHTML: icon,
        onClick,
      }),
    ]);

  const isDark = document.documentElement.dataset.ldmaxDark === '1';
  const dockLi = makeLi('ldmax-dock-trigger', '', '今日热门与最近浏览', ICONS.panelRight, () => toggleDockDrawer());
  const blockLi = makeLi('ldmax-block-trigger', '', '快捷屏蔽 (Alt+B)', ICONS.filter, toggleQuickBlock);
  const themeLi = makeLi(
    'ldmax-theme-trigger',
    'ldmax-theme-toggle-btn',
    isDark ? '切换为浅色模式' : '切换为深色模式',
    isDark ? ICONS.sun : ICONS.moon,
    () => {
      const nextDark = document.documentElement.dataset.ldmaxDark !== '1';
      updateConfig({ theme: { colorMode: nextDark ? 'dark' : 'light' } });
      syncThemeToggleIcon();
    },
  );
  const settingsLi = makeLi('ldmax-header-wrap', '', 'Linux.do Max 设置 (Alt+,)', ICONS.settings, () => openSettings());

  iconsList.prepend(settingsLi);
  iconsList.prepend(themeLi);
  iconsList.prepend(blockLi);
  iconsList.prepend(dockLi);
}

export function initSettingsUI() {
  mountHeaderButtons();

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('打开 Linux.do Max 设置', () => openSettings());
    GM_registerMenuCommand('快捷屏蔽管理', () => openQuickBlock());
    GM_registerMenuCommand('切换热榜 / 最近浏览抽屉', () => toggleDockDrawer());
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      closeSettings();
      return;
    }
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === ',' || e.code === 'Comma') {
      e.preventDefault();
      if (isOpen) closeSettings();
      else openSettings();
    } else if (e.key.toLowerCase() === 'b' || e.code === 'KeyB') {
      e.preventDefault();
      toggleQuickBlock();
    }
  });

  return {
    refresh() {
      mountHeaderButtons();
      syncThemeToggleIcon();
      syncDarkAttr();
      if (isOpen) renderModal();
    },
    onDom: mountHeaderButtons,
  };
}
