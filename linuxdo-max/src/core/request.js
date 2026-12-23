import { getCache, getConfig, setCache } from './storage.js';

export const PACE_PRESETS = {
  standard: { concurrency: 2, minIntervalMs: 350, label: '标准' },
  gentle: { concurrency: 1, minIntervalMs: 800, label: '稳妥' },
  slow: { concurrency: 1, minIntervalMs: 1500, label: '最慢' },
};

const COOLDOWN_STEPS_MS = [30_000, 60_000, 120_000];

function parseRetryAfter(headerValue) {
  if (!headerValue) return 0;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.round(seconds * 1000);
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return 0;
}

export function createRequestScheduler({
  getPace = () => getConfig().tools.requestPace,
  fetchImpl = (...args) => fetch(...args),
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const queue = [];
  let active = 0;
  let lastStartAt = 0;
  let cooldownUntil = 0;
  let cooldownStrike = 0;
  let pumping = false;

  function currentPreset() {
    const key = getPace();
    return PACE_PRESETS[key] || PACE_PRESETS.gentle;
  }

  function triggerCooldown(retryAfterHeader) {
    const parsed = parseRetryAfter(retryAfterHeader);
    const fallback = COOLDOWN_STEPS_MS[Math.min(cooldownStrike, COOLDOWN_STEPS_MS.length - 1)];
    cooldownStrike = Math.min(cooldownStrike + 1, COOLDOWN_STEPS_MS.length - 1);
    const waitMs = parsed > 0 ? Math.max(parsed, 5_000) : fallback;
    cooldownUntil = Math.max(cooldownUntil, now() + waitMs);
  }

  function resetCooldownStrike() {
    if (now() >= cooldownUntil) {
      cooldownStrike = 0;
    }
  }

  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      while (queue.length > 0) {
        const preset = currentPreset();
        if (active >= preset.concurrency) break;

        const item = queue.shift();
        if (now() < cooldownUntil && !item.ignoreCooldown) {
          item.reject(new Error('COOLDOWN'));
          continue;
        }

        const gap = preset.minIntervalMs - (now() - lastStartAt);
        if (gap > 0) {
          await sleep(gap);
        }

        // 等待期间可能进入了冷却
        if (now() < cooldownUntil && !item.ignoreCooldown) {
          item.reject(new Error('COOLDOWN'));
          continue;
        }

        active += 1;
        lastStartAt = now();
        Promise.resolve()
          .then(() => item.task())
          .then(item.resolve, item.reject)
          .finally(() => {
            active -= 1;
            pump();
          });
      }
    } finally {
      pumping = false;
    }
  }

  function enqueue(task, { priority = 'normal', ignoreCooldown = false } = {}) {
    if (now() < cooldownUntil && !ignoreCooldown) {
      return Promise.reject(new Error('COOLDOWN'));
    }
    return new Promise((resolve, reject) => {
      const entry = { task, resolve, reject, ignoreCooldown };
      if (priority === 'high') {
        queue.unshift(entry);
      } else {
        queue.push(entry);
      }
      pump();
    });
  }

  async function requestJson(
    path,
    { cacheKey, ttlMs = 0, priority = 'normal', ignoreCooldown = false, signal } = {},
  ) {
    if (cacheKey) {
      const cached = getCache(cacheKey);
      if (cached !== null && cached !== undefined) return cached;
    }

    return enqueue(
      async () => {
        const res = await fetchImpl(path, {
          credentials: 'same-origin',
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          signal,
        });

        const cfMitigated = res.headers?.get?.('cf-mitigated');
        if (res.status === 429 || res.status === 503 || cfMitigated === 'challenge') {
          triggerCooldown(res.headers?.get?.('retry-after'));
          throw new Error(`RATE_LIMITED_${res.status}`);
        }
        if (!res.ok) {
          throw new Error(`HTTP_${res.status}`);
        }
        resetCooldownStrike();
        const data = await res.json();
        if (cacheKey && ttlMs > 0) {
          setCache(cacheKey, data, ttlMs);
        }
        return data;
      },
      { priority, ignoreCooldown },
    );
  }

  async function requestText(path, { priority = 'high', ignoreCooldown = true } = {}) {
    return enqueue(
      async () => {
        const res = await fetchImpl(path, {
          credentials: 'same-origin',
          headers: {
            'X-Requested-With': 'XMLHttpRequest',
          },
        });
        if (res.status === 429 || res.status === 503) {
          triggerCooldown(res.headers?.get?.('retry-after'));
          throw new Error(`RATE_LIMITED_${res.status}`);
        }
        if (!res.ok) throw new Error(`HTTP_${res.status}`);
        resetCooldownStrike();
        return res.text();
      },
      { priority, ignoreCooldown },
    );
  }

  return {
    enqueue,
    requestJson,
    requestText,
    getCooldownUntil: () => cooldownUntil,
    getQueueLength: () => queue.length,
    getActiveCount: () => active,
    clearCooldown: () => {
      cooldownUntil = 0;
      cooldownStrike = 0;
    },
  };
}

export const scheduler = createRequestScheduler();

export function fetchDiscourseJson(path, opts) {
  return scheduler.requestJson(path, opts);
}

export function fetchDiscourseText(path, opts) {
  return scheduler.requestText(path, opts);
}

function looksLikeCfChallenge(status, headersText, bodyText) {
  if (/cf-mitigated:\s*challenge/i.test(headersText || '')) return true;
  if (typeof bodyText === 'string' && /<title>\s*Just a moment\.\.\.\s*<\/title>|_cf_chl_opt/i.test(bodyText)) {
    return true;
  }
  return status === 503 && /cloudflare/i.test(bodyText || '');
}

/**
 * 跨子域请求（connect / credit / cdk），绝不绕过登录或 Cloudflare 挑战。
 */
export function gmFetch(
  url,
  { headers = {}, timeout = 15000, responseType = 'text', method = 'GET', gmXhrImpl } = {},
) {
  const xhrFn =
    gmXhrImpl || (typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null);

  if (!xhrFn) {
    return Promise.resolve({
      ok: false,
      status: 0,
      authRequired: true,
      error: 'GM_xmlhttpRequest unavailable',
      data: null,
      text: '',
    });
  }

  return new Promise((resolve) => {
    try {
      xhrFn({
        method,
        url,
        anonymous: false,
        timeout,
        headers,
        onload(res) {
          const status = res?.status ?? 0;
          const text = typeof res?.responseText === 'string' ? res.responseText : '';
          const rawHeaders = typeof res?.responseHeaders === 'string' ? res.responseHeaders : '';
          if (status === 401 || status === 403 || looksLikeCfChallenge(status, rawHeaders, text)) {
            resolve({ ok: false, status, authRequired: true, error: 'AUTH_OR_CHALLENGE', data: null, text: '' });
            return;
          }
          if (status < 200 || status >= 300) {
            resolve({ ok: false, status, authRequired: false, error: `HTTP_${status}`, data: null, text });
            return;
          }
          if (responseType === 'json') {
            try {
              const data = JSON.parse(text);
              resolve({ ok: true, status, authRequired: false, data, text });
            } catch (err) {
              resolve({ ok: false, status, authRequired: false, error: `JSON_PARSE: ${err.message}`, data: null, text });
            }
            return;
          }
          resolve({ ok: true, status, authRequired: false, data: text, text });
        },
        onerror() {
          resolve({ ok: false, status: 0, authRequired: false, error: 'NETWORK_ERROR', data: null, text: '' });
        },
        ontimeout() {
          resolve({ ok: false, status: 0, authRequired: false, error: 'TIMEOUT', data: null, text: '' });
        },
      });
    } catch (err) {
      resolve({ ok: false, status: 0, authRequired: false, error: err?.message || 'XHR_ERROR', data: null, text: '' });
    }
  });
}

