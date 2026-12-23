import { describe, expect, test } from 'bun:test';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_CONFIG,
  READ_POSTS_LIMIT,
  addReadPostToList,
  exportAllData,
  getConfig,
  importAllData,
  resetConfig,
  updateConfig,
} from '../src/core/storage.js';
import { extractPreloadedCurrentUser, parseTopicUrl, isListPage, isTopicPage } from '../src/core/lifecycle.js';
import { createRequestScheduler, gmFetch } from '../src/core/request.js';
import { matchContentFilter, parseKeywordRule } from '../src/features/content-filter.js';
import { computeActivityBadge } from '../src/features/activity-tags.js';
import { computeLikeQuota, parseConnectProgressHtml } from '../src/features/account-hub.js';
import { buildTimingsPayload } from '../src/features/read-boost.js';
import { normalizeCategories } from '../src/features/left-categories.js';
import { formatListMetaText } from '../src/features/list-enhance.js';
import { normalizeCdkPayload, normalizeCreditPayload } from '../src/features/subsite-sync.js';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));

describe('storage', () => {
  test('默认配置、深层更新与重置', () => {
    resetConfig();
    const def = getConfig();
    expect(def.theme.enabled).toBe(true);
    expect(def.tools.requestPace).toBe('gentle');

    const updated = updateConfig({
      theme: { colorMode: 'dark', fontSize: 'large' },
      people: { keywords: ['  广告 ', '广告', ''] },
    });
    expect(updated.theme.colorMode).toBe('dark');
    expect(updated.theme.fontSize).toBe('large');
    expect(updated.theme.rounded).toBe(true);
    expect(updated.people.keywords).toEqual(['广告']);

    const reset = resetConfig();
    expect(reset.theme.colorMode).toBe(DEFAULT_CONFIG.theme.colorMode);
  });

  test('导入导出 round-trip 与损坏 JSON 容错', () => {
    resetConfig();
    updateConfig({ theme: { font: 'inter' }, people: { blockedUsers: ['spammer'] } });
    const exported = exportAllData();

    resetConfig();
    expect(getConfig().theme.font).toBe('sbsb');

    const bad = importAllData('{not-valid-json');
    expect(bad.ok).toBe(false);
    expect(importAllData('').ok).toBe(false);

    const good = importAllData(exported);
    expect(good.ok).toBe(true);
    expect(getConfig().theme.font).toBe('inter');
    expect(getConfig().people.blockedUsers).toEqual(['spammer']);
    resetConfig();
  });

  test('已读记录去重与 5000 条 FIFO 淘汰', () => {
    let list = [];
    for (let i = 1; i <= READ_POSTS_LIMIT + 5; i += 1) {
      list = addReadPostToList(list, i, READ_POSTS_LIMIT);
    }
    expect(list.length).toBe(READ_POSTS_LIMIT);
    expect(list[0]).toBe('6');
    expect(list[list.length - 1]).toBe(String(READ_POSTS_LIMIT + 5));

    // 重复访问移动到末尾且不增加长度
    list = addReadPostToList(list, '10', READ_POSTS_LIMIT);
    expect(list.length).toBe(READ_POSTS_LIMIT);
    expect(list[list.length - 1]).toBe('10');
  });
});

describe('lifecycle URL parsing', () => {
  test('parseTopicUrl 覆盖常见 Linux.do URL 变体', () => {
    expect(parseTopicUrl('/t/topic/12345')).toEqual({ topicId: '12345', postNumber: null });
    expect(parseTopicUrl('/t/some-slug-title/67890/15')).toEqual({
      topicId: '67890',
      postNumber: 15,
    });
    expect(parseTopicUrl('https://linux.do/t/999/3?u=foo#bar')).toEqual({
      topicId: '999',
      postNumber: 3,
    });
    expect(parseTopicUrl('/latest')).toBeNull();
    expect(parseTopicUrl('/u/alice/summary')).toBeNull();
  });

  test('页面类型判断', () => {
    expect(isTopicPage('/t/hello/123')).toBe(true);
    expect(isListPage('/t/hello/123')).toBe(false);
    expect(isListPage('/')).toBe(true);
    expect(isListPage('/latest')).toBe(true);
    expect(isListPage('/c/develop/4')).toBe(true);
  });
});

describe('content-filter', () => {
  test('普通关键词大小写不敏感匹配与正则解析容错', () => {
    const cfg = {
      people: {
        filterEnabled: true,
        keywords: ['FreeVPS', '/\\bspam\\d+\\b/i', '/[unclosed/'],
        blockedUsers: ['BadUser'],
      },
    };

    expect(parseKeywordRule('/[unclosed/').type).toBe('invalid');
    expect(matchContentFilter('送 freevps 一台', 'alice', cfg).matched).toBe(true);
    expect(matchContentFilter('hello spam42 world', 'alice', cfg).matched).toBe(true);
    expect(matchContentFilter('正常讨论', 'baduser', cfg).matched).toBe(true);
    expect(matchContentFilter('正常技术帖', 'gooduser', cfg).matched).toBe(false);
    expect(
      matchContentFilter('freevps', 'baduser', {
        people: { ...cfg.people, filterEnabled: false },
      }).matched,
    ).toBe(false);
  });
});

describe('activity-tags', () => {
  const now = Date.parse('2026-12-21T00:00:00Z');
  const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString();

  test('新号 / 潜水 / 正常 / 话痨 / 肝帝边界', () => {
    expect(computeActivityBadge({ created_at: daysAgo(10), topic_count: 100, post_count: 100 }, now).key).toBe('new');
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 1, post_count: 4 }, now).key).toBe('quiet');
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 10, post_count: 200 }, now)).toBeNull();
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 50, post_count: 1000 }, now).key).toBe('chatty');
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 100, post_count: 2500 }, now).key).toBe('grinder');
  });
});

describe('request scheduler', () => {
  test('按节奏间隔执行并处理 429 冷却跳过', async () => {
    let clock = 1000;
    const sleeps = [];
    const calls = [];
    let shouldRateLimit = false;

    const sched = createRequestScheduler({
      getPace: () => 'gentle', // minIntervalMs = 800
      now: () => clock,
      sleep: async (ms) => {
        sleeps.push(ms);
        clock += ms;
      },
      fetchImpl: async (url) => {
        calls.push({ url, at: clock });
        if (shouldRateLimit) {
          return {
            ok: false,
            status: 429,
            headers: { get: (k) => (k === 'retry-after' ? '10' : null) },
          };
        }
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => ({ ok: true, url }),
        };
      },
    });

    const [r1, r2] = await Promise.all([sched.requestJson('/a.json'), sched.requestJson('/b.json')]);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(800);

    shouldRateLimit = true;
    await expect(sched.requestJson('/c.json')).rejects.toThrow('RATE_LIMITED_429');
    expect(sched.getCooldownUntil()).toBeGreaterThan(clock);

    // 冷却期内直接拒绝不发起请求
    const countBefore = calls.length;
    await expect(sched.requestJson('/d.json')).rejects.toThrow('COOLDOWN');
    expect(calls.length).toBe(countBefore);
  });
});

describe('v2.0.0 integration modules', () => {
  test('storage v2.0 默认字段与旧版配置升级合法化', () => {
    resetConfig();
    const def = getConfig();
    expect(def.theme.listLayout).toBe('nodeseek');
    expect(def.theme.gridBg).toBe(false);
    expect(def.theme.hideWelcomeBanner).toBe(true);
    expect(def.theme.topbarNav).toBe(true);
    expect(def.sidebar.leftCategoryRail).toBe(false);
    expect(def.sidebar.accountCardEnabled).toBe(true);
    expect(def.readBoost.baseDelay).toBe(2500);

    // 模拟旧版配置导入 + 非法值夹紧
    const res = importAllData(
      JSON.stringify({
        config: {
          theme: { enabled: true, colorMode: 'dark', listLayout: 'invalid-mode' },
          readBoost: { baseDelay: 50, minReqSize: 15, maxReqSize: 5 },
          reading: { autoScrollSpeed: 999 },
        },
      }),
    );
    expect(res.ok).toBe(true);
    const cur = getConfig();
    expect(cur.theme.listLayout).toBe('nodeseek');
    expect(cur.theme.gridBg).toBe(false);
    expect(cur.readBoost.baseDelay).toBe(500);
    expect(cur.readBoost.minReqSize).toBe(15);
    expect(cur.readBoost.maxReqSize).toBe(15);
    expect(cur.reading.autoScrollSpeed).toBe(240);
    resetConfig();
  });

  test('parseConnectProgressHtml 支持新版视觉组件与旧版表格回退', () => {
    const newHtml = `
      <h2>信任级别 3 的要求</h2>
      <div class="tl3-ring">
        <div class="tl3-ring-circle met"></div>
        <span class="tl3-ring-label">访问天数</span>
        <span class="tl3-ring-current">62</span>
        <span class="tl3-ring-target">/ 50</span>
      </div>
      <div class="tl3-bar-item">
        <span class="tl3-bar-label">浏览帖子</span>
        <span class="tl3-bar-nums">120 / 500</span>
      </div>
      <div class="tl3-quota-card met">
        <span class="tl3-quota-label">被举报</span>
        <span class="tl3-quota-nums">0 / 5</span>
      </div>
    `;
    const pNew = parseConnectProgressHtml(newHtml);
    expect(pNew).not.toBeNull();
    expect(pNew.levelText).toContain('信任级别 3');
    expect(pNew.totalCount).toBe(3);
    expect(pNew.metCount).toBe(2);
    expect(pNew.requirements[0]).toEqual({ name: '访问天数', current: '62', required: '50', isMet: true });
    expect(pNew.requirements[1]).toEqual({ name: '浏览帖子', current: '120', required: '500', isMet: false });

    const oldHtml = `
      <h3>信任级别 2 要求</h3>
      <table>
        <tr class="status-met"><td>回复主题</td><td>10</td><td>3</td><td>达标</td></tr>
        <tr class="status-unmet"><td>获赞</td><td>2</td><td>10</td><td>未达标</td></tr>
      </table>
    `;
    const pOld = parseConnectProgressHtml(oldHtml);
    expect(pOld.totalCount).toBe(2);
    expect(pOld.metCount).toBe(1);
    expect(pOld.requirements[0].name).toBe('回复主题');
  });

  test('computeLikeQuota 按 24h 窗口与 TL 等级计算限额', () => {
    const now = Date.parse('2026-12-22T00:00:00Z');
    const stamps = [now - 1000, now - 3600_000, now - 25 * 3600_000];
    expect(computeLikeQuota(stamps, 2, now)).toEqual({ used: 2, limit: 75, remaining: 73 });
    expect(computeLikeQuota(stamps, 4, now)).toEqual({ used: 2, limit: 150, remaining: 148 });
    expect(computeLikeQuota(stamps, 0, now)).toEqual({ used: 2, limit: 50, remaining: 48 });
  });

  test('buildTimingsPayload 构造正确的表单字段', () => {
    const params = buildTimingsPayload('42100', 5, 7, 1000, 1000, () => 1000);
    expect(params.get('topic_id')).toBe('42100');
    expect(params.get('timings[5]')).toBe('1000');
    expect(params.get('timings[6]')).toBe('1000');
    expect(params.get('timings[7]')).toBe('1000');
    expect(params.get('topic_time')).toBe('3000');
  });

  test('gmFetch 识别 CF 挑战并标记 authRequired 而不尝试绕过', async () => {
    const res = await gmFetch('https://connect.linux.do/', {
      gmXhrImpl: ({ onload }) =>
        onload({
          status: 403,
          responseText: '<html><title>Just a moment...</title></html>',
          responseHeaders: 'cf-mitigated: challenge',
        }),
    });
    expect(res.ok).toBe(false);
    expect(res.authRequired).toBe(true);
  });
});

describe('build artifact', () => {
  test('normalizeCategories 过滤子分类、排序、生成链接并清洗非法颜色', () => {
    expect(normalizeCategories(null)).toEqual([]);
    const list = normalizeCategories([
      { id: 11, name: '搞七捻三', slug: 'gossip', color: '4CAF50', position: 10, topic_count: 300 },
      { id: 99, name: '子分类', slug: 'sub', color: 'fff', position: 1, parent_category_id: 4 },
      { id: 4, name: '开发调优', slug: 'develop', color: 'not-hex', position: 2, read_restricted: true, topic_count: 136767 },
    ]);
    expect(list.length).toBe(2);
    expect(list[0]).toEqual({
      id: 4,
      name: '开发调优',
      slug: 'develop',
      color: '',
      href: '/c/develop/4',
      readRestricted: true,
      topicCount: 136767,
    });
    expect(list[1]).toEqual({
      id: 11,
      name: '搞七捻三',
      slug: 'gossip',
      color: '#4CAF50',
      href: '/c/gossip/11',
      readRestricted: false,
      topicCount: 300,
    });
  });

  test('extractPreloadedCurrentUser 解析双重 JSON、对象形式及空/损坏输入', () => {
    const doubleJson = JSON.stringify({
      currentUser: JSON.stringify({
        username: 'NingLee',
        avatar_template: '/user_avatar/linux.do/ninglee/{size}/1_2.png',
        trust_level: 3,
      }),
    });
    expect(extractPreloadedCurrentUser(doubleJson)).toEqual({
      username: 'NingLee',
      avatarTemplate: '/user_avatar/linux.do/ninglee/{size}/1_2.png',
      trustLevel: 3,
    });

    const objJson = JSON.stringify({
      currentUser: { username: 'Alice', trust_level: 2 },
    });
    expect(extractPreloadedCurrentUser(objJson)).toEqual({
      username: 'Alice',
      avatarTemplate: '',
      trustLevel: 2,
    });

    expect(extractPreloadedCurrentUser(JSON.stringify({ site: {} }))).toBeNull();
    expect(extractPreloadedCurrentUser('{bad-json')).toBeNull();
    expect(extractPreloadedCurrentUser('')).toBeNull();
  });

  test('formatListMetaText 过滤空字段并正确拼接', () => {
    expect(
      formatListMetaText({ author: 'alice', time: '2 分钟前', category: '开发调优', views: 120, replies: 5 }),
    ).toBe('alice · 2 分钟前 · 开发调优 · 120 · 5');
    expect(formatListMetaText({ author: 'bob', time: '', category: '日常', views: '', replies: 0 })).toBe(
      'bob · 日常 · 0',
    );
  });

  test('normalizeCreditPayload 与 normalizeCdkPayload 归一化与空输入容错', () => {
    expect(
      normalizeCreditPayload({
        data: { available_balance: '123.4', community_balance: '50', remain_quota: '100', total_receive: '200', total_payment: '76.6' },
      }),
    ).toEqual({
      balance: '123.4',
      communityBalance: '50',
      remainQuota: '100',
      totalReceive: '200',
      totalPayment: '76.6',
      authRequired: false,
    });
    expect(normalizeCreditPayload({ message: 'unauthorized' })).toBeNull();

    expect(normalizeCdkPayload({ data: { score: 88, trust_level: 2 } })).toEqual({
      score: 88,
      trustLevel: 2,
      authRequired: false,
    });
    expect(normalizeCdkPayload({ data: {} })).toBeNull();
  });

  test('dist/linuxdo-max.user.js 存在且包含 v2.2.2 UserScript 头', () => {
    const outPath = join(rootDir, 'dist', 'linuxdo-max.user.js');
    expect(existsSync(outPath)).toBe(true);
    const content = readFileSync(outPath, 'utf8');
    expect(content.startsWith('// ==UserScript==')).toBe(true);
    expect(content.includes('// @version      2.2.2')).toBe(true);
    expect(content.includes('// @match        https://credit.linux.do/*')).toBe(true);
    expect(content.includes('// @match        https://cdk.linux.do/*')).toBe(true);
    expect(content.includes('// @grant        unsafeWindow')).toBe(true);
    expect(content.includes('// @match        https://linux.do/*')).toBe(true);
    expect(content.includes('// @grant        GM_xmlhttpRequest')).toBe(true);
    expect(content.includes('// @connect      connect.linux.do')).toBe(true);
    expect(content.includes('// @connect      credit.linux.do')).toBe(true);
    expect(content.includes('// @connect      cdk.linux.do')).toBe(true);
    expect(content.includes('// ==/UserScript==')).toBe(true);
  });
});
