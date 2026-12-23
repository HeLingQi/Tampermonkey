import { ICONS, el, showToast } from '../core/dom.js';
import { getConfig, updateConfig } from '../core/storage.js';
import { SETTINGS_CSS } from './settings-css.js';

let hostEl = null;
let shadowRoot = null;
let isOpen = false;
let activeKind = 'keywords'; // keywords | blockedUsers

function ensureHost() {
  if (hostEl && hostEl.isConnected) return;
  hostEl = document.createElement('div');
  hostEl.id = 'ldmax-quick-block';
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

function render() {
  ensureHost();
  syncDarkAttr();
  const prev = shadowRoot.querySelector('.qb-backdrop');
  if (prev) prev.remove();
  if (!isOpen) return;

  const cfg = getConfig().people;
  const list = activeKind === 'keywords' ? cfg.keywords : cfg.blockedUsers;

  const input = el('input', {
    type: 'text',
    className: 'input',
    placeholder:
      activeKind === 'keywords'
        ? '输入关键词或 /正则/（忽略大小写）'
        : '输入要屏蔽的精确用户名（不含 @）',
  });

  const addItem = () => {
    const val = input.value.trim().replace(/^@/, '');
    if (!val) return;
    const next = [...new Set([...list, val])];
    updateConfig({ people: { filterEnabled: true, [activeKind]: next } });
    showToast(`已添加屏蔽${activeKind === 'keywords' ? '词' : '用户'}：${val}`, 'success');
    render();
  };

  const removeItem = (target) => {
    const next = list.filter((x) => x !== target);
    updateConfig({ people: { [activeKind]: next } });
    render();
  };

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addItem();
    if (e.key === 'Escape') closeQuickBlock();
  });

  const tabBtn = (kind, label) =>
    el('button', {
      type: 'button',
      className: `seg-btn${activeKind === kind ? ' is-active' : ''}`,
      textContent: `${label} (${cfg[kind].length})`,
      onClick: () => {
        activeKind = kind;
        render();
      },
    });

  const backdrop = el(
    'div',
    {
      className: 'qb-backdrop',
      onClick: (e) => {
        if (e.target === backdrop) closeQuickBlock();
      },
    },
    el('div', { className: 'qb-dialog' }, [
      el('div', { className: 'card-head' }, [
        el('div', { className: 'brand-title', textContent: '快捷屏蔽管理' }),
        el('button', {
          type: 'button',
          className: 'close-btn',
          innerHTML: ICONS.close,
          onClick: closeQuickBlock,
        }),
      ]),
      el('div', { className: 'field-row', style: { marginTop: '12px' } }, [
        el('div', { className: 'segmented' }, [
          tabBtn('keywords', '关键词'),
          tabBtn('blockedUsers', '用户名'),
        ]),
        el('span', { className: 'field-label', textContent: cfg.filterEnabled ? '过滤已开启' : '过滤已暂停' }),
      ]),
      el('div', { className: 'qb-add-row' }, [
        input,
        el('button', { type: 'button', className: 'btn btn-primary', textContent: '添加', onClick: addItem }),
      ]),
      list.length > 0
        ? el(
            'div',
            { className: 'chip-list' },
            list.map((item) =>
              el('span', { className: 'chip' }, [
                el('span', { textContent: activeKind === 'blockedUsers' ? `@${item}` : item }),
                el('button', {
                  type: 'button',
                  className: 'chip-del',
                  textContent: '×',
                  title: '移除',
                  onClick: () => removeItem(item),
                }),
              ]),
            ),
          )
        : el('div', {
            className: 'card-desc',
            style: { marginTop: '12px' },
            textContent: `暂无${activeKind === 'keywords' ? '屏蔽关键词' : '屏蔽用户'}`,
          }),
    ]),
  );

  shadowRoot.appendChild(backdrop);
  requestAnimationFrame(() => input.focus());
}

export function openQuickBlock() {
  isOpen = true;
  render();
}

export function closeQuickBlock() {
  isOpen = false;
  if (shadowRoot) {
    const prev = shadowRoot.querySelector('.qb-backdrop');
    if (prev) prev.remove();
  }
}

export function toggleQuickBlock() {
  if (isOpen) closeQuickBlock();
  else openQuickBlock();
}
