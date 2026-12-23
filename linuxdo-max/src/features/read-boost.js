import { ICONS, el, showToast } from '../core/dom.js';
import { isTopicPage, parseTopicUrl } from '../core/lifecycle.js';
import { fetchDiscourseJson } from '../core/request.js';
import { getConfig, updateConfig } from '../core/storage.js';
import { ensureTopicToolsBar } from './reading-enhance.js';

let isRunning = false;
let shouldStop = false;
let statusText = 'ReadBoost';
let initTimer = 0;

function randInt(min, max) {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

/**
 * 构造 Discourse /topics/timings 表单载荷（纯函数，方便单元测试）。
 */
export function buildTimingsPayload(
  topicId,
  startId,
  endId,
  minReadTime = 800,
  maxReadTime = 3000,
  rng = randInt,
) {
  const params = new URLSearchParams();
  let total = 0;
  const s = Number(startId);
  const e = Number(endId);
  for (let i = s; i <= e; i += 1) {
    const t = rng(minReadTime, maxReadTime);
    params.append(`timings[${i}]`, String(t));
    total += t;
  }
  const minTotal = minReadTime * (e - s + 1);
  const maxTotal = maxReadTime * (e - s + 1);
  const topicTime = Math.max(total, rng(Math.max(total, minTotal), Math.max(total, maxTotal)));
  params.append('topic_time', String(topicTime));
  params.append('topic_id', String(topicId));
  return params;
}

function updateTopicButton() {
  const btn = document.querySelector('.ldmax-readboost-btn');
  if (!btn) return;
  btn.classList.toggle('is-running', isRunning);
  btn.innerHTML = `${ICONS.rocket}<span>${statusText}</span>`;
}

async function resolveTopicInfo() {
  const parsed = parseTopicUrl(location.pathname);
  if (!parsed) throw new Error('不在帖子页面');

  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
  if (!csrfToken) throw new Error('未获取到 CSRF Token，请刷新页面重试');

  let currentPosition = 1;
  let totalReplies = 0;
  const repliesEl = document.querySelector('div.timeline-replies, .timeline-replies');
  if (repliesEl && repliesEl.textContent.includes('/')) {
    const parts = repliesEl.textContent.trim().split('/').map((p) => parseInt(p.trim(), 10));
    if (Number.isFinite(parts[0])) currentPosition = parts[0];
    if (Number.isFinite(parts[1])) totalReplies = parts[1];
  }

  if (!totalReplies) {
    const data = await fetchDiscourseJson(`/t/${parsed.topicId}.json`, { priority: 'high' });
    totalReplies = Number(data?.highest_post_number || data?.posts_count || 0);
  }
  if (!totalReplies) throw new Error('无法获取帖子总楼层数');

  return { topicId: parsed.topicId, currentPosition, totalReplies, csrfToken };
}

function ensureAgreed() {
  const cfg = getConfig().readBoost;
  if (cfg.agreed) return true;
  const ok = window.confirm(
    '【ReadBoost 风险提示】\n' +
      '启用已读加速会向 linux.do 发送 /topics/timings 阅读时长记录，过度使用可能触发风控或限制。\n' +
      '是否知晓风险并继续使用？',
  );
  if (ok) {
    updateConfig({ readBoost: { agreed: true } });
    return true;
  }
  return false;
}

async function interruptibleSleep(ms) {
  let left = Math.max(0, ms);
  while (left > 0) {
    if (shouldStop) throw new Error('STOPPED');
    const step = Math.min(100, left);
    await new Promise((r) => setTimeout(r, step));
    left -= step;
  }
}

export function stopReadBoost(toastMsg = '') {
  if (!isRunning) return;
  shouldStop = true;
  statusText = '正在停止…';
  updateTopicButton();
  if (toastMsg) showToast(toastMsg, 'info');
}

export async function startReadBoost() {
  if (!isTopicPage()) {
    showToast('请在帖子详情页运行 ReadBoost', 'info');
    return;
  }
  if (isRunning) {
    stopReadBoost('已停止 ReadBoost');
    return;
  }
  if (!ensureAgreed()) return;

  let info;
  try {
    info = await resolveTopicInfo();
  } catch (err) {
    showToast(err.message || '初始化 ReadBoost 失败', 'error');
    return;
  }

  const cfg = getConfig().readBoost;
  const startPosition = cfg.startFromCurrent ? Math.max(1, info.currentPosition) : 1;
  isRunning = true;
  shouldStop = false;
  statusText = 'ReadBoost 0%';
  updateTopicButton();

  try {
    for (let i = startPosition; i <= info.totalReplies; ) {
      if (shouldStop) break;
      const batchSize = randInt(cfg.minReqSize, cfg.maxReqSize);
      const startId = i;
      const endId = Math.min(i + batchSize - 1, info.totalReplies);

      const params = buildTimingsPayload(
        info.topicId,
        startId,
        endId,
        cfg.minReadTime,
        cfg.maxReadTime,
      );

      let attempt = 0;
      while (true) {
        if (shouldStop) throw new Error('STOPPED');
        const res = await fetch(`${location.origin}/topics/timings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'X-CSRF-Token': info.csrfToken,
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: params,
          credentials: 'include',
        });
        if (res.status === 429) {
          throw new Error('触发 429 限流，已自动中止 ReadBoost');
        }
        if (res.ok) break;
        attempt += 1;
        if (attempt >= 3) throw new Error(`请求失败 HTTP ${res.status}`);
        statusText = `重试 ${attempt}/3`;
        updateTopicButton();
        await interruptibleSleep(2000);
      }

      const pct = Math.min(100, Math.round((endId / info.totalReplies) * 100));
      statusText = `ReadBoost ${pct}%`;
      updateTopicButton();

      i = endId + 1;
      if (i <= info.totalReplies) {
        await interruptibleSleep(cfg.baseDelay + randInt(0, cfg.randomDelayRange));
      }
    }

    if (!shouldStop) {
      statusText = 'ReadBoost 完成';
      showToast(`已完成 #${info.topicId}（共 ${info.totalReplies} 楼）`, 'success');
    } else {
      statusText = 'ReadBoost';
    }
  } catch (err) {
    if (err.message === 'STOPPED') {
      statusText = 'ReadBoost';
    } else {
      statusText = 'ReadBoost';
      showToast(err.message || 'ReadBoost 执行出错', 'error');
    }
  } finally {
    isRunning = false;
    shouldStop = false;
    updateTopicButton();
  }
}

function mountTopicButton() {
  if (!isTopicPage()) return;
  const bar = ensureTopicToolsBar();
  if (!bar || bar.querySelector('.ldmax-readboost-btn')) return;
  bar.appendChild(
    el('button', {
      type: 'button',
      className: `ldmax-tool-btn ldmax-readboost-btn${isRunning ? ' is-running' : ''}`,
      title: '点击开始 / 停止 ReadBoost 已读加速（可在设置 → 工具中调整参数）',
      innerHTML: `${ICONS.rocket}<span>${statusText}</span>`,
      onClick: startReadBoost,
    }),
  );
}

function scheduleAutoStart() {
  if (initTimer) {
    clearTimeout(initTimer);
    initTimer = 0;
  }
  if (!isTopicPage()) return;
  const cfg = getConfig().readBoost;
  if (cfg.autoStart && cfg.agreed && !isRunning) {
    initTimer = setTimeout(() => {
      initTimer = 0;
      startReadBoost();
    }, 1200);
  }
}

export function initReadBoost() {
  mountTopicButton();
  scheduleAutoStart();

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('🚀 ReadBoost 开始 / 停止', () => startReadBoost());
  }

  return {
    refresh: mountTopicButton,
    onRoute() {
      stopReadBoost();
      statusText = 'ReadBoost';
      mountTopicButton();
      scheduleAutoStart();
    },
    onDom: mountTopicButton,
  };
}
