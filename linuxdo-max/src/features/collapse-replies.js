import { el } from '../core/dom.js';
import { getConfig } from '../core/storage.js';

function applyCollapse() {
  const cfg = getConfig().reading;
  const enabled = cfg.collapseReplies;
  const maxHeight = cfg.collapseHeight || 520;
  const posts = document.querySelectorAll('.topic-post');

  for (const post of posts) {
    const article = post.querySelector('article');
    const pn = Number(post.getAttribute('data-post-number') || article?.getAttribute('data-post-number'));
    const cooked = post.querySelector('.cooked');
    const oldBar = post.querySelector('.ldmax-collapse-bar');

    // 主帖（#1）不折叠
    if (!cooked || pn === 1 || !enabled) {
      if (cooked) {
        cooked.classList.remove('ldmax-collapsed');
        cooked.style.maxHeight = '';
      }
      if (oldBar) oldBar.remove();
      continue;
    }

    if (cooked.dataset.ldmaxExpanded === '1') {
      cooked.classList.remove('ldmax-collapsed');
      cooked.style.maxHeight = '';
      if (oldBar) {
        const btn = oldBar.querySelector('button');
        if (btn) btn.textContent = '收起回复';
      }
      continue;
    }

    const naturalHeight = cooked.scrollHeight;

    if (naturalHeight <= maxHeight + 80) {
      cooked.classList.remove('ldmax-collapsed');
      cooked.style.maxHeight = '';
      if (oldBar) oldBar.remove();
      continue;
    }

    cooked.classList.add('ldmax-collapsed');
    cooked.style.maxHeight = `${maxHeight}px`;

    if (!oldBar) {
      const btn = el('button', {
        type: 'button',
        className: 'ldmax-collapse-toggle',
        textContent: '展开全文',
        onClick: () => {
          const isExpanded = cooked.dataset.ldmaxExpanded === '1';
          if (isExpanded) {
            delete cooked.dataset.ldmaxExpanded;
            cooked.classList.add('ldmax-collapsed');
            cooked.style.maxHeight = `${maxHeight}px`;
            btn.textContent = '展开全文';
          } else {
            cooked.dataset.ldmaxExpanded = '1';
            cooked.classList.remove('ldmax-collapsed');
            cooked.style.maxHeight = '';
            btn.textContent = '收起回复';
          }
        },
      });
      const bar = el('div', { className: 'ldmax-collapse-bar ldmax-ignore-mutation' }, btn);
      cooked.insertAdjacentElement('afterend', bar);
    }
  }
}

export function initCollapseReplies() {
  applyCollapse();
  return {
    refresh: applyCollapse,
    onRoute: applyCollapse,
    onDom: applyCollapse,
  };
}
