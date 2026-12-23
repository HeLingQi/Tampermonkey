import { setCache } from '../core/storage.js';

export const SUBSITE_CACHE_TTL = 2 * 60 * 60 * 1000;

export function normalizeCreditPayload(raw) {
  const d = raw?.data ?? raw;
  if (!d || typeof d !== 'object') return null;
  if (
    d.available_balance === undefined &&
    d.community_balance === undefined &&
    d.remain_quota === undefined
  ) {
    return null;
  }
  return {
    balance: d.available_balance ?? '0',
    communityBalance: d.community_balance ?? '0',
    remainQuota: d.remain_quota ?? '0',
    totalReceive: d.total_receive ?? '0',
    totalPayment: d.total_payment ?? '0',
    authRequired: false,
  };
}

export function normalizeCdkPayload(raw) {
  const d = raw?.data ?? raw;
  if (!d || typeof d !== 'object') return null;
  if (d.score === undefined && d.points === undefined) return null;
  return {
    score: d.score ?? d.points ?? 0,
    trustLevel: Number.isInteger(d.trust_level ?? d.trustLevel)
      ? (d.trust_level ?? d.trustLevel)
      : null,
    authRequired: false,
  };
}

async function syncCurrentSubsite(hostname) {
  try {
    if (hostname === 'credit.linux.do') {
      const res = await fetch('/api/v1/oauth/user-info', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return false;
      const json = await res.json();
      const payload = normalizeCreditPayload(json);
      if (!payload) return false;
      setCache('acct_credit', payload, SUBSITE_CACHE_TTL);
      return true;
    }

    if (hostname === 'cdk.linux.do') {
      const res = await fetch('/api/v1/oauth/user-info', {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return false;
      const json = await res.json();
      const payload = normalizeCdkPayload(json);
      if (!payload) return false;
      setCache('acct_cdk', payload, SUBSITE_CACHE_TTL);
      return true;
    }
  } catch {}
  return false;
}

/**
 * 仅在用户自己打开的 credit.linux.do / cdk.linux.do 顶层标签页运行。
 * 不注入任何 UI 或样式，不绕过登录或挑战，仅同步已登录会话数据到本地缓存。
 */
export function runSubsiteSync(hostname = location.hostname) {
  const run = async () => {
    const ok = await syncCurrentSubsite(hostname);
    if (!ok) {
      // OAuth 回调可能刚完成，3 秒后补查一次
      setTimeout(() => {
        syncCurrentSubsite(hostname);
      }, 3000);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
}
