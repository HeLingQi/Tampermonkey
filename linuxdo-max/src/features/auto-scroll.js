import { ICONS, el, showToast } from '../core/dom.js';
import { isTopicPage } from '../core/lifecycle.js';
import { getConfig } from '../core/storage.js';
import { ensureTopicToolsBar } from './reading-enhance.js';

let rafId = 0;
let running = false;
let lastFrame = 0;
let indicatorEl = null;

function removeIndicator() {
  if (indicatorEl) {
    indicatorEl.remove();
    indicatorEl = null;
  }
}

function updateTopicButton() {
  const btn = document.querySelector('.ldmax-autoscroll-btn');
  if (!btn) return;
  btn.classList.toggle('is-running', running);
  btn.innerHTML = running
    ? `${ICONS.stop}<span>停止滚屏</span>`
    : `${ICONS.play}<span>自动滚屏</span>`;
}

export function stopAutoScroll(reason = '') {
  if (!running) return;
  running = false;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  removeIndicator();
  updateTopicButton();
  if (reason) showToast(reason, 'info');
}

function step(ts) {
  if (!running) return;
  if (!lastFrame) lastFrame = ts;
  const dt = Math.min(0.1, (ts - lastFrame) / 1000);
  lastFrame = ts;

  const speed = getConfig().reading.autoScrollSpeed || 40;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (window.scrollY >= maxScroll - 2) {
    stopAutoScroll('已滚动至页面底部');
    return;
  }
  window.scrollBy(0, speed * dt);
  rafId = requestAnimationFrame(step);
}

export function startAutoScroll() {
  if (!isTopicPage()) {
    showToast('请在帖子详情页使用自动滚屏阅读', 'info');
    return;
  }
  if (running) return;
  running = true;
  lastFrame = 0;
  updateTopicButton();

  indicatorEl = el('button', {
    type: 'button',
    className: 'ldmax-autoscroll-pill ldmax-ignore-mutation',
    innerHTML: `${ICONS.stop}<span>自动滚屏中 · 点击停止</span>`,
    onClick: () => stopAutoScroll('已停止自动滚屏'),
  });
  document.body.appendChild(indicatorEl);
  rafId = requestAnimationFrame(step);
}

export function toggleAutoScroll() {
  if (running) stopAutoScroll('已停止自动滚屏');
  else startAutoScroll();
}

export function isAutoScrollRunning() {
  return running;
}

function mountTopicButton() {
  if (!isTopicPage()) return;
  const bar = ensureTopicToolsBar();
  if (!bar || bar.querySelector('.ldmax-autoscroll-btn')) return;
  bar.appendChild(
    el('button', {
      type: 'button',
      className: `ldmax-tool-btn ldmax-autoscroll-btn${running ? ' is-running' : ''}`,
      innerHTML: running ? `${ICONS.stop}<span>停止滚屏</span>` : `${ICONS.play}<span>自动滚屏</span>`,
      onClick: toggleAutoScroll,
    }),
  );
}

export function initAutoScroll() {
  mountTopicButton();
  window.addEventListener(
    'wheel',
    (e) => {
      // 用户主动上滚时礼貌暂停
      if (running && e.deltaY < -20) {
        stopAutoScroll('已检测到手动上滚，暂停自动阅读');
      }
    },
    { passive: true },
  );

  return {
    refresh: mountTopicButton,
    onRoute() {
      stopAutoScroll();
      mountTopicButton();
    },
    onDom: mountTopicButton,
  };
}
