import { describe, expect, test } from 'bun:test';
import { createRequestScheduler, gmFetch } from '../src/core/request.js';

describe('request', () => {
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
