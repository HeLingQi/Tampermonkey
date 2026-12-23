import { describe, expect, test } from 'bun:test';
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
});
