import { describe, expect, test } from 'bun:test';
import { matchContentFilter, parseKeywordRule } from '../src/features/content-filter.js';
import { computeActivityBadge } from '../src/features/activity-tags.js';
import { computeLikeQuota, parseConnectProgressHtml } from '../src/features/account-hub.js';
import { buildTimingsPayload } from '../src/features/read-boost.js';
import { normalizeCategories } from '../src/features/left-categories.js';
import { formatListMetaText } from '../src/features/list-enhance.js';
import { normalizeCdkPayload, normalizeCreditPayload } from '../src/features/subsite-sync.js';

describe('features', () => {
  const now = Date.parse('2026-12-21T00:00:00Z');
  const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString();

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

  test('新号 / 潜水 / 正常 / 话痨 / 肝帝边界', () => {
    expect(computeActivityBadge({ created_at: daysAgo(10), topic_count: 100, post_count: 100 }, now).key).toBe('new');
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 1, post_count: 4 }, now).key).toBe('quiet');
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 10, post_count: 200 }, now)).toBeNull();
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 50, post_count: 1000 }, now).key).toBe('chatty');
    expect(computeActivityBadge({ created_at: daysAgo(100), topic_count: 100, post_count: 2500 }, now).key).toBe('grinder');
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
});
